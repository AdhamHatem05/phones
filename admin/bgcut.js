/* شيل خلفية صورة الموبايل أوتوماتيك، في المتصفح، من غير أي سيرفر.
   الفكرة: ناخد لون الخلفية من إطارات الصورة، نعمل flood fill من الحدود على أي بكسل
   قريب من لون الخلفية أو ظل منها (نفس اللون بدرجة أغمق)، وبعدين نضبط حدود الشكل
   ونشيل الهالة بلون الخلفية المحلي، وفي الآخر نقص على الشكل ونصدّر webp شفاف. */
(function () {
  'use strict';

  var MAX_SIDE = 900;   /* أقصى حجم بنشتغل عليه: كفاية لجودة 420 وسريع على موبايل */
  var OUT_SIDE = 420;   /* نفس مقاس صور الكتالوج */

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  function loadImage(src) {
    return new Promise(function (res, rej) {
      var img = new Image();
      img.onload = function () { res(img); };
      img.onerror = function () { rej(new Error('تعذر قراءة الصورة')); };
      img.src = src;
    });
  }

  function toCanvas(img, maxSide) {
    var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
    var s = Math.min(1, maxSide / Math.max(w, h));
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * s));
    c.height = Math.max(1, Math.round(h * s));
    var ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return c;
  }

  /* هل الصورة شفافة أصلاً؟ (PNG/WebP متقطع من برة) */
  function transparencyRatio(d, n) {
    var t = 0;
    for (var i = 3; i < n; i += 4) if (d[i] < 250) t++;
    return t / (n / 4);
  }

  /* ألوان الخلفية: من الأركان + إطار الصورة، متجمعة في عناقيد */
  function bgColors(d, w, h) {
    var buckets = {}, list = [];
    function add(r, g, b, wgt) {
      var key = (r >> 4) + ',' + (g >> 4) + ',' + (b >> 4);
      var o = buckets[key];
      if (!o) { o = buckets[key] = { r: 0, g: 0, b: 0, n: 0, k: key }; list.push(o); }
      o.r += r * wgt; o.g += g * wgt; o.b += b * wgt; o.n += wgt;
    }
    var ring = Math.max(2, Math.round(Math.min(w, h) * 0.012));
    var x, y, i;
    for (y = 0; y < h; y++) {
      for (x = 0; x < w; x++) {
        if (x >= ring && y >= ring && x < w - ring && y < h - ring) continue;
        i = (y * w + x) * 4;
        add(d[i], d[i + 1], d[i + 2], 1);
      }
    }
    /* الأركان بتوزن أكتر: الخلفية دايماً موجودة هناك */
    var cs = Math.max(6, Math.round(Math.min(w, h) * 0.06));
    var corners = [[0, 0], [w - cs, 0], [0, h - cs], [w - cs, h - cs]];
    for (var c = 0; c < corners.length; c++) {
      for (y = corners[c][1]; y < corners[c][1] + cs; y++) {
        for (x = corners[c][0]; x < corners[c][0] + cs; x++) {
          if (x < 0 || y < 0 || x >= w || y >= h) continue;
          i = (y * w + x) * 4;
          add(d[i], d[i + 1], d[i + 2], 3);
        }
      }
    }
    list.sort(function (a, b) { return b.n - a.n; });
    var total = 0, k;
    for (k = 0; k < list.length; k++) total += list[k].n;
    var refs = [], acc = 0;
    for (k = 0; k < list.length && refs.length < 8; k++) {
      if (list[k].n / total < 0.02) break;
      refs.push({ r: list[k].r / list[k].n, g: list[k].g / list[k].n, b: list[k].b / list[k].n, share: list[k].n / total });
      acc += list[k].n / total;
      if (acc > 0.94) break;
    }
    return refs;
  }

  /* قرب البكسل من الخلفية: إما لون قريب، أو نفس اللون بدرجة أغمق (ظل) */
  function isBg(r, g, b, refs, tol) {
    for (var i = 0; i < refs.length; i++) {
      var R = refs[i].r, G = refs[i].g, B = refs[i].b;
      var dr = r - R, dg = g - G, db = b - B;
      /* مسافة م وزنة للعين: الأخضر أهم، الأزرق أقل */
      if (Math.sqrt((2 * dr * dr + 4 * dg * dg + 3 * db * db) / 9) < tol) return true;
      /* الظل: البكسل = الخلفية × معامل أغمق، والباقي صغير */
      var len2 = R * R + G * G + B * B;
      if (len2 > 900) {
        var t = (r * R + g * G + b * B) / len2;
        if (t > 0.50 && t < 0.93) {
          var er = r - t * R, eg = g - t * G, eb = b - t * B;
          if (Math.sqrt(er * er + eg * eg + eb * eb) < tol * 0.4) return true;
        }
      }
    }
    return false;
  }

  /* الشغل الأساسي على ImageData */
  function cut(imgData, opts) {
    var w = imgData.width, h = imgData.height, d = imgData.data, n = d.length;
    var refs = bgColors(d, w, h);
    if (!refs.length) return null;
    /* خلفية بيضا/فاتحة جدًا: تسامح أقل، عشان الأجسام البيضا متتاكلش مع الخلفية */
    var lum = 0, tw = 0;
    for (var r0 = 0; r0 < refs.length; r0++) {
      lum += (0.2126 * refs[r0].r + 0.7152 * refs[r0].g + 0.0722 * refs[r0].b) * refs[r0].share;
      tw += refs[r0].share;
    }
    lum = tw ? lum / tw : 128;
    var tol = opts.tolerance || (lum > 235 ? 16 : lum > 205 ? 22 : 28);

    var cand = new Uint8Array(w * h);
    var x, y, i, p;
    for (y = 0; y < h; y++) {
      for (x = 0; x < w; x++) {
        p = y * w + x; i = p * 4;
        if (d[i + 3] < 8) { cand[p] = 1; continue; }
        if (isBg(d[i], d[i + 1], d[i + 2], refs, tol)) cand[p] = 1;
      }
    }

    /* حواجز الحدود: فلود مش بيعدي خط فيه تغير لون حاد (حد الموبايل)، عشان الأجسام
       الفاتحة على خلفية فاتحة متتاكلش مع الخلفية */
    var lum2 = new Float32Array(w * h);
    for (p = 0; p < w * h; p++) {
      i = p * 4;
      lum2[p] = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
    }
    var BARRIER = 26;
    var bar = new Uint8Array(w * h);
    for (y = 1; y < h - 1; y++) {
      for (x = 1; x < w - 1; x++) {
        p = y * w + x;
        var gx = lum2[p + 1] - lum2[p - 1];
        var gy = lum2[p + w] - lum2[p - w];
        if (Math.abs(gx) + Math.abs(gy) > BARRIER) bar[p] = 1;
      }
    }

    /* flood fill من الحدود: بنشيل بس اللي متوصل بالبرة */
    var bg = new Uint8Array(w * h);
    var stack = new Int32Array(w * h);
    var sp = 0;
    for (x = 0; x < w; x++) {
      if (cand[x]) { bg[x] = 1; stack[sp++] = x; }
      var b = (h - 1) * w + x;
      if (cand[b] && !bg[b]) { bg[b] = 1; stack[sp++] = b; }
    }
    for (y = 0; y < h; y++) {
      var l = y * w, r = y * w + w - 1;
      if (cand[l] && !bg[l]) { bg[l] = 1; stack[sp++] = l; }
      if (cand[r] && !bg[r]) { bg[r] = 1; stack[sp++] = r; }
    }
    var TOL_LOCAL = 10;
    while (sp > 0) {
      var q = stack[--sp], qx = q % w, qy = (q - qx) / w;
      var qi = q * 4, qr = d[qi], qg = d[qi + 1], qb = d[qi + 2];
      for (var dir = 0; dir < 4; dir++) {
        var nn = dir === 0 ? (qx > 0 ? q - 1 : -1) : dir === 1 ? (qx < w - 1 ? q + 1 : -1) : dir === 2 ? (qy > 0 ? q - w : -1) : (qy < h - 1 ? q + w : -1);
        if (nn < 0 || bg[nn] || bar[nn]) continue;
        if (!cand[nn]) {
          var ni = nn * 4;
          var ddr = d[ni] - qr, ddg = d[ni + 1] - qg, ddb = d[ni + 2] - qb;
          if (Math.sqrt(ddr * ddr + ddg * ddg + ddb * ddb) > TOL_LOCAL) continue;
        }
        bg[nn] = 1; stack[sp++] = nn;
      }
    }

    var fgCount = 0;
    for (p = 0; p < w * h; p++) if (!bg[p]) fgCount++;
    if (fgCount < w * h * 0.04) return null; /* شال الصورة كلها: فشل */

    /* نشيل البقع الصغيرة المعزولة (بقايا ظل أو ضوضاء) */
    var minArea = Math.max(120, Math.round(w * h * 0.0025));
    var seen = new Uint8Array(w * h), comp = new Int32Array(w * h);
    for (p = 0; p < w * h; p++) {
      if (bg[p] || seen[p]) continue;
      var cn = 0, csp = 0;
      seen[p] = 1; comp[csp++] = p;
      while (csp > 0) {
        var cq = comp[--csp]; cn++;
        var cx = cq % w, cy = (cq - cx) / w;
        if (cx > 0 && !bg[cq - 1] && !seen[cq - 1]) { seen[cq - 1] = 1; comp[csp++] = cq - 1; }
        if (cx < w - 1 && !bg[cq + 1] && !seen[cq + 1]) { seen[cq + 1] = 1; comp[csp++] = cq + 1; }
        if (cy > 0 && !bg[cq - w] && !seen[cq - w]) { seen[cq - w] = 1; comp[csp++] = cq - w; }
        if (cy < h - 1 && !bg[cq + w] && !seen[cq + w]) { seen[cq + w] = 1; comp[csp++] = cq + w; }
      }
      if (cn < minArea) {
        for (var z2 = 0; z2 < csp; z2++) bg[comp[z2]] = 1; /* بقعة صغيرة: نرجعها خلفية */
      }
    }

    /* تنعيم الماسك: أغلبية 3×3 عشان الحد يبقى ناعم من غير خشونة */
    var copy = bg.slice();
    for (y = 1; y < h - 1; y++) {
      for (x = 1; x < w - 1; x++) {
        p = y * w + x;
        var cbg = 0;
        for (var my = -1; my <= 1; my++) {
          for (var mx = -1; mx <= 1; mx++) cbg += copy[p + my * w + mx];
        }
        if (cbg >= 6) bg[p] = 1;
        else if (cbg <= 3) bg[p] = 0;
      }
    }

    var alpha = new Float32Array(w * h);
    for (p = 0; p < w * h; p++) alpha[p] = bg[p] ? 0 : 1;

    /* حدود ناعمة: كل بكسل أمامي جوه الخلفية بيتحسب شفافيته من لون الخلفية المحلي
       ولون الجسم اللي جوه، عشان مفيش هالة بلون الخلفية على الحد */
    var edge = [];
    var EDGE_R = 2;
    for (y = 0; y < h; y++) {
      for (x = 0; x < w; x++) {
        p = y * w + x;
        if (bg[p]) continue;
        var near = 0;
        for (var ddy = -EDGE_R; ddy <= EDGE_R && !near; ddy++) {
          for (var ddx = -EDGE_R; ddx <= EDGE_R; ddx++) {
            var nx = x + ddx, ny = y + ddy;
            if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
            if (bg[ny * w + nx]) { near = 1; break; }
          }
        }
        if (near) edge.push(p);
      }
    }
    for (var e = 0; e < edge.length; e++) {
      p = edge[e]; var ex = p % w, ey = (p - ex) / w;
      var br = 0, bgc = 0, bb = 0, bn = 0;
      var fr = 0, fgc = 0, fb = 0, fn = 0;
      for (var dy = -3; dy <= 3; dy++) {
        for (var dx = -3; dx <= 3; dx++) {
          var xx = ex + dx, yy = ey + dy;
          if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
          var pp = yy * w + xx, ii = pp * 4;
          if (bg[pp]) { if (Math.abs(dx) <= 2 && Math.abs(dy) <= 2) { br += d[ii]; bgc += d[ii + 1]; bb += d[ii + 2]; bn++; } }
          else if (alpha[pp] === 1 && Math.abs(dx) + Math.abs(dy) > 2) { fr += d[ii]; fgc += d[ii + 1]; fb += d[ii + 2]; fn++; }
        }
      }
      i = p * 4;
      if (!bn || !fn) { alpha[p] = 0; continue; }
      br /= bn; bgc /= bn; bb /= bn;
      fr /= fn; fgc /= fn; fb /= fn;
      var vr = fr - br, vg = fgc - bgc, vb = fb - bb;
      var len2 = vr * vr + vg * vg + vb * vb;
      if (len2 < 30) { alpha[p] = 1; continue; }
      var t = ((d[i] - br) * vr + (d[i + 1] - bgc) * vg + (d[i + 2] - bb) * vb) / len2;
      var a = clamp(t, 0, 1);
      if (a < 0.12) a = 0;   /* نشيل أي أثر باهت من الخلفية على الحد */
      alpha[p] = a;
      if (a > 0) {
        /* لون الحد بياخد لون الجسم نفسه: مفيش أي هالة بلون الخلفية */
        d[i] = clamp(fr, 0, 255);
        d[i + 1] = clamp(fgc, 0, 255);
        d[i + 2] = clamp(fb, 0, 255);
      }
    }

    /* تنعيم الشفافية 3×3 (بيدي anti-aliasing للحد) */
    var sm = new Float32Array(w * h);
    for (y = 0; y < h; y++) {
      for (x = 0; x < w; x++) {
        var s = 0, cnt = 0;
        for (var yy2 = y - 1; yy2 <= y + 1; yy2++) {
          if (yy2 < 0 || yy2 >= h) continue;
          for (var xx2 = x - 1; xx2 <= x + 1; xx2++) {
            if (xx2 < 0 || xx2 >= w) continue;
            s += alpha[yy2 * w + xx2]; cnt++;
          }
        }
        sm[y * w + x] = s / cnt;
      }
    }

    /* صندوق الشكل */
    var minX = w, minY = h, maxX = -1, maxY = -1;
    for (y = 0; y < h; y++) {
      for (x = 0; x < w; x++) {
        if (sm[y * w + x] > 0.35) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < minX || maxY < minY) return null;

    for (p = 0; p < w * h; p++) d[p * 4 + 3] = Math.round(clamp(sm[p], 0, 1) * 255);
    return { data: imgData, box: { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 } };
  }

  /* قص على الشكل + تحطيط جوه مربع بهامش زي باقي الكتالوج + تصدير */
  function render(src, res, side) {
    var b = res.box;
    var cutCanvas = document.createElement('canvas');
    cutCanvas.width = src.width; cutCanvas.height = src.height;
    cutCanvas.getContext('2d').putImageData(res.data, 0, 0);

    /* الهامش: 7.5% من كل ناحية، والصورة بتتحط كاملة جوه المربع (مش بتتقص) */
    var MARGIN = 0.075;
    var inner = side * (1 - 2 * MARGIN);
    var k = Math.min(inner / b.w, inner / b.h);
    var dw = Math.max(1, Math.round(b.w * k));
    var dh = Math.max(1, Math.round(b.h * k));
    if (dw > side) dw = side;
    if (dh > side) dh = side;

    var out = document.createElement('canvas');
    out.width = side; out.height = side;
    var octx = out.getContext('2d');
    octx.imageSmoothingQuality = 'high';
    octx.drawImage(cutCanvas, b.x, b.y, b.w, b.h,
      Math.round((side - dw) / 2), Math.round((side - dh) / 2), dw, dh);
    return out;
  }

  function toBlob(canvas, type, q) {
    return new Promise(function (res) {
      if (canvas.toBlob) canvas.toBlob(function (b) { res(b); }, type, q);
      else {
        var u = canvas.toDataURL(type, q), bin = atob(u.slice(u.indexOf(',') + 1)), arr = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        res(new Blob([arr], { type: type }));
      }
    });
  }

  function blobToDataUrl(b) {
    return new Promise(function (res) {
      var fr = new FileReader();
      fr.onload = function () { res(String(fr.result)); };
      fr.readAsDataURL(b);
    });
  }

  /* الواجهة: بتاخد ملف أو dataURL وترجّع نتيجة جاهزة للرفع */
  function process(src, opts) {
    opts = opts || {};
    var t0 = (window.performance && performance.now) ? performance.now() : Date.now();
    return loadImage(src).then(function (img) {
      var canvas = toCanvas(img, opts.maxSide || MAX_SIDE);
      var ctx = canvas.getContext('2d');
      var imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      var trans = transparencyRatio(imgData.data, imgData.data.length);
      if (trans > 0.05) {
        /* شفافة أصلاً: نسيبها زي ما هي، بس نطبعها مربع ونصغّرها */
        var out0 = render(canvas, { data: imgData, box: { x: 0, y: 0, w: canvas.width, h: canvas.height } }, opts.side || OUT_SIDE);
        return toBlob(out0, 'image/webp', 0.92).then(function (blob) {
          return finish(blob, t0, { already: true, ok: true, w: canvas.width, h: canvas.height });
        });
      }
      var res = cut(imgData, { tolerance: opts.tolerance });
      if (!res) return { ok: false, ms: nowMs(t0), already: false };
      var out = render(canvas, res, opts.side || OUT_SIDE);
      return toBlob(out, 'image/webp', 0.92).then(function (blob) {
        return finish(blob, t0, { already: false, ok: true, w: canvas.width, h: canvas.height });
      });
    });
  }

  function nowMs(t0) { return Math.round(((window.performance && performance.now) ? performance.now() : Date.now()) - t0); }

  function finish(blob, t0, info) {
    return blobToDataUrl(blob).then(function (dataUrl) {
      info.blob = blob;
      info.dataUrl = dataUrl;
      info.size = blob.size;
      info.ms = nowMs(t0);
      return info;
    });
  }

  window.BGCut = { process: process, version: 1 };
})();

/* أدوات بيانات لوحة الإدارة: كتابة JSON بنفس تنسيق ملفات الموقع، وتحديث الفهرس.
   الملف ده مش بيعمل أي طلبات على الشبكة، عشان ينفع يتجرّب لوحده. */
(function (root) {
  'use strict';

  /* ---------- تنسيق JSON زي ما build/*.py بيكتبه ----------
     ملفات data/phones/*.json مكتوبة بـ json.dump الافتراضي: {"a": 1, "b": [1, 2]}
     و data/index.json مكتوب من غير مسافات: {"a":1,"b":[1,2]}
     و data/photos.json مكتوب بـ indent=2 وزايد سطر فاضي في الآخر.
     عشان التعديل ميعملش ديف على كل الملف، بنحتفظ بنص كل رقم زي ما هو في الأصل. */

  function numTokens(raw) {
    var out = [], i = 0, n = raw.length, inStr = false, c, j;
    while (i < n) {
      c = raw.charAt(i);
      if (inStr) {
        if (c === '\\') { i += 2; continue; }
        if (c === '"') { inStr = false; i++; continue; }
        i++; continue;
      }
      if (c === '"') { inStr = true; i++; continue; }
      if (c === '-' || (c >= '0' && c <= '9')) {
        j = i;
        if (raw.charAt(j) === '-') j++;
        while (j < n && raw.charAt(j) >= '0' && raw.charAt(j) <= '9') j++;
        if (raw.charAt(j) === '.') { j++; while (j < n && raw.charAt(j) >= '0' && raw.charAt(j) <= '9') j++; }
        if (raw.charAt(j) === 'e' || raw.charAt(j) === 'E') {
          j++; if (raw.charAt(j) === '+' || raw.charAt(j) === '-') j++;
          while (j < n && raw.charAt(j) >= '0' && raw.charAt(j) <= '9') j++;
        }
        out.push(raw.slice(i, j)); i = j; continue;
      }
      i++;
    }
    return out;
  }

  function countNums(v) {
    if (typeof v === 'number') return 1;
    if (Array.isArray(v)) { var a = 0; for (var i = 0; i < v.length; i++) a += countNums(v[i]); return a; }
    if (v && typeof v === 'object') {
      var b = 0, ks = Object.keys(v);
      for (var k = 0; k < ks.length; k++) b += countNums(v[ks[k]]);
      return b;
    }
    return 0;
  }

  function dumpVal(v, toks, st, compact) {
    if (v === null || v === undefined) return 'null';
    var t = typeof v, s;
    if (t === 'number') {
      s = (toks && st.i < toks.length && Number(toks[st.i]) === v) ? toks[st.i] : JSON.stringify(v);
      st.i++;
      return s;
    }
    if (t === 'boolean') return v ? 'true' : 'false';
    if (t === 'string') return JSON.stringify(v);
    var sep = compact ? ',' : ', ', kv = compact ? ':' : ': ';
    var i;
    if (Array.isArray(v)) {
      var parts = [];
      for (i = 0; i < v.length; i++) parts.push(dumpVal(v[i], toks, st, compact));
      return '[' + parts.join(sep) + ']';
    }
    var ks = Object.keys(v), rows = [];
    for (i = 0; i < ks.length; i++) {
      if (v[ks[i]] === undefined) continue;
      rows.push(JSON.stringify(ks[i]) + kv + dumpVal(v[ks[i]], toks, st, compact));
    }
    return '{' + rows.join(sep) + '}';
  }

  /* value: القيمة بعد التعديل. raw: نص الملف الأصلي (لو موجود) عشان نحافظ على تنسيق الأرقام. */
  function dumpJson(value, raw, compact) {
    var toks = raw ? numTokens(raw) : null;
    if (toks && countNums(value) !== toks.length) toks = null;
    return dumpVal(value, toks, { i: 0 }, !!compact);
  }

  /* ---------- تقسيم مصفوفة الفهرس لأجزاء نصية من غير ما نلمس باقي الأجزاء ---------- */
  function splitTopArray(raw) {
    var s = String(raw).trim();
    if (s.charAt(0) !== '[') return null;
    var items = [], depth = 0, inStr = false, start = -1, i, c;
    for (i = 1; i < s.length; i++) {
      c = s.charAt(i);
      if (inStr) {
        if (c === '\\') { i++; continue; }
        if (c === '"') inStr = false;
        continue;
      }
      if (c === '"') { inStr = true; continue; }
      if (c === '{' || c === '[') { if (depth === 0) start = i; depth++; continue; }
      if (c === '}' || c === ']') {
        depth--;
        if (depth === 0 && c === '}' && start >= 0) { items.push(s.slice(start, i + 1)); start = -1; }
        if (depth < 0) break;
        continue;
      }
    }
    return items;
  }

  /* ---------- سطر الفهرس لموبايل (نفس اللي build/index.py بيعمله) ---------- */
  var EGP = ['جنية', 'جنيه'];

  function egpPrices(p) {
    var seen = {}, out = [], vs = (p && p.variants) || [];
    for (var i = 0; i < vs.length; i++) {
      var v = vs[i];
      if (!v || v.price == null) continue;
      if ((v.currency == null || v.currency === '' || EGP.indexOf(v.currency) >= 0) && !seen[v.price]) { seen[v.price] = 1; out.push(v.price); }
    }
    return out.sort(function (a, b) { return a - b; });
  }

  function indexEntry(p) {
    var vs = p.variants || [], prices = egpPrices(p), min = prices.length ? prices[0] : null;
    return {
      slug: p.slug, name: p.name, brand: p.brand,
      announced: p.announced || '', on_sale: p.on_sale || '', status: p.status,
      /* سكشن «قادم»: البادج والسعر غير المعروف ومصادر التسريبات */
      coming: !!p.coming, badge: p.badge || null, price_note: p.price_note || null,
      price_unknown: !!p.price_unknown, rumor_updated: p.rumor_updated || null,
      rumor_line: p.rumor_line || null, img: p.img || null, sources: p.sources || [],
      price_usd: p.price_usd || null,
      announcement_url: p.announcement_url || null, announcement_source: p.announcement_source || null,
      screen_type: p.screen_type, screen_inch: p.screen_inch,
      chipset_short: p.chipset_short, ram_gb: p.ram_gb,
      storage_gb: p.storage_gb, main_cam_mp: p.main_cam_mp,
      battery_mah: p.battery_mah, charge_w: p.charge_w,
      fiveg: !!p.fiveg,
      price_egp_min: min, summary: p.summary,
      price: min, cur: min == null ? null : 'جنية',
      nvariants: vs.length,
      variants: vs.map(function (v) {
        return { ram: v.ram == null ? null : v.ram, storage: v.storage == null ? null : v.storage, price: v.price == null ? null : v.price, currency: v.currency == null ? null : v.currency };
      })
    };
  }

  function orderKey(o) { return [o.announced || '', o.name || '']; }

  function before(a, b) {           /* a قبل b؟ (نفس ترتيب build/index.py: التاريخ ثم الاسم) */
    var ka = orderKey(a), kb = orderKey(b);
    if (ka[0] !== kb[0]) return ka[0] < kb[0];
    return ka[1] < kb[1];
  }

  /* بترجّع نص الفهرس الجديد: بتستبدل سطر الموبايل أو تضيفه في مكانه، والباقي زي ما هو. */
  function patchIndex(raw, entry) {
    var items = splitTopArray(raw);
    if (!items) return null;
    var texts = [], found = false, inserted = false, i, o;
    for (i = 0; i < items.length; i++) {
      try { o = JSON.parse(items[i]); } catch (e) { return null; }
      if (o.slug === entry.slug) {
        var keep = Object.assign({}, entry);
        if (keep.fam === undefined && o.fam !== undefined) keep.fam = o.fam;   /* العيلة بتتحسب تاني في الوركفلو، بنحافظ عليها لحد ما */
        texts.push(dumpJson(keep, null, true)); found = true; continue;
      }
      if (!found && !inserted && before(entry, o)) { texts.push(dumpJson(entry, null, true)); inserted = true; }
      texts.push(items[i]);
    }
    if (!found && !inserted) texts.push(dumpJson(entry, null, true));
    return '[' + texts.join(',') + ']';
  }

  function slugify(s) {
    return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }

  var M = {
    numTokens: numTokens, dumpJson: dumpJson, splitTopArray: splitTopArray,
    indexEntry: indexEntry, patchIndex: patchIndex, egpPrices: egpPrices, slugify: slugify
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = M;
  else root.ADM_DATA = M;
})(typeof window !== 'undefined' ? window : this);

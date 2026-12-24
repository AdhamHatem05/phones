/* استفتاء الأسبوع — العرض والتصويت والنتايج والأرشيف.
   الموقع ثابت (GitHub Pages) ومفيش سيرفر، فالسؤال والخيارات في data/poll.json
   (بتتكتب من لوحة الإدارة)، والأصوات على عدّاد خارجي مجاني: مفتاح لكل خيار،
   قراءة بـ /get وتصويت بـ /hit. مفيش أي حساب ولا مفتاح API.
   التصويت الواحد لكل متصفح بيتحفظ في localStorage — ده أقوى حماية ممكنة من غير سيرفر. */
(function () {
  'use strict';

  var API = 'https://abacus.jasoncameron.dev';
  var NSP = 'mbk-';                  /* بادئة مساحة الأسماء على العدّاد */
  var LSV = 'phones-poll-vote-';     /* متصوّت ولا لأ، لكل استفتاء */
  var LSR = 'phones-poll-reason-';   /* سبب الاختيار: مفتاح السبب أو 'skip' */
  var WHY_MIN = 5;                   /* أقل عدد أجوبة قبل ما نعرض «أكتر سبب» */
  var DEFAULT_REASONS = [
    { key: 'price', label: 'السعر' },
    { key: 'camera', label: 'الكاميرا' },
    { key: 'battery', label: 'البطارية' },
    { key: 'design', label: 'الشكل' },
    { key: 'brand', label: 'الماركة' },
    { key: 'perf', label: 'الأداء' }
  ];
  var MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function num(v) {
    if (v == null || v === '' || isNaN(v)) return '';
    return String(Math.round(+v)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function dateStr(s) {
    if (!s) return '';
    var p = String(s).split('-');
    if (p.length < 3) return '';
    return (+p[2]) + ' ' + MONTHS[(+p[1]) - 1];
  }
  function today() {
    var d = new Date(), m = d.getMonth() + 1, day = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
  }
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  function isClosed(p) { return !!(p && p.ends && today() > p.ends); }
  function ns(p) { return NSP + p.id; }
  function cUrl(kind, p, key) {
    return API + '/' + kind + '/' + encodeURIComponent(ns(p)) + '/' + encodeURIComponent(key);
  }

  /* 404 = مفتاح لسه محدش استخدمه (صفر). أي فشل تاني (429/5xx/شبكة) مايتحسبش صفر:
     بيرجع miss عشان الصفحة تقول «مش قادرين نقرا» بدل ما تعرض أرقام غلط. */
  function okJson(r) {
    if (r.status === 404) return { value: 0 };
    if (!r.ok) throw new Error('http ' + r.status);
    return r.json();
  }

  /* قراءة أصوات كل الخيارات: مفتاح لسه محدش صوّت له بيرجع 404 ومعناها صفر */
  function readCounts(p) {
    var opts = p.options || [];
    return Promise.all(opts.map(function (o) {
      return fetch(cUrl('get', p, o.key), { cache: 'no-store' })
        .then(okJson)
        .then(function (j) { return [o.key, Math.max(0, (j && j.value) || 0)]; })
        .catch(function () { return [o.key, null]; });
    })).then(function (rows) {
      var m = {}, miss = 0;
      rows.forEach(function (r) { if (r[1] == null) miss++; else m[r[0]] = r[1]; });
      return { m: m, miss: miss };
    });
  }

  /* كل سبب ليه عدّاد خاص جوه نفس مساحة الاستفتاء: reason-<key>.
     عشان كده الأرقام بتفضل موجودة لو الاستفتاء اتعدّل، والاستفتاء الجديد بيبدأ من صفر. */
  function readReasons(p, list) {
    return Promise.all(list.map(function (r) {
      return fetch(cUrl('get', p, 'reason-' + r.key), { cache: 'no-store' })
        .then(okJson)
        .then(function (j) { return [r.key, Math.max(0, (j && j.value) || 0)]; })
        .catch(function () { return [r.key, null]; });
    })).then(function (rows) {
      var m = {}, miss = 0;
      rows.forEach(function (row) { if (row[1] == null) miss++; else m[row[0]] = row[1]; });
      return { m: m, miss: miss };
    });
  }

  function hit(p, key) {
    return fetch(cUrl('hit', p, key), { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('http ' + r.status);
      return r.json();
    }).then(function (j) { return Math.max(1, (j && j.value) || 1); });
  }

  function shareUrl() {
    try { return new URL('poll.html', location.href).href; } catch (e) { return location.href; }
  }

  /* ---------------------------------------------------------------- العرض */
  function paint(host, poll, opt) {
    opt = opt || {};
    var st = host._pst;
    if (!st || st.id !== poll.id) { st = host._pst = { id: poll.id, counts: null, miss: 0, busy: false, err: '', pending: '', rbusy: false, rcounts: null }; }

    var mine = get(LSV + poll.id);
    var shut = isClosed(poll) || !!opt.forcedResults;
    var results = shut || !!mine;
    var counts = st.counts || (opt.snapshot || null);
    var total = 0, lead = '', max = 0, anyCount = false;
    if (counts) {
      Object.keys(counts).forEach(function (k) {
        anyCount = true;
        total += counts[k] || 0;
        if ((counts[k] || 0) > max) { max = counts[k] || 0; lead = k; }
      });
    }

    var cards = (poll.options || []).map(function (o) {
      var c = counts && counts[o.key] != null ? counts[o.key] : null;
      var pct = (results && anyCount && total) ? Math.round((c || 0) * 100 / total) : 0;
      var isMine = mine === o.key;
      var flag = isMine ? '<span class="pflag">اختيارك</span>'
        : (results && total > 0 && lead === o.key ? '<span class="pflag lead">الأعلى</span>' : '');
      var res = results
        ? '<span class="pres"><b>' + (anyCount ? pct + '%' : '…') + '</b><i>' + (c == null ? '—' : num(c) + ' صوت') + '</i></span>'
          + '<span class="ptrack"><i style="width:' + pct + '%"></i></span>'
        : '<span class="pgo">صوّت للموبايل ده</span>';
      return '<button type="button" class="popt' + (isMine ? ' mine' : '') + '" data-k="' + esc(o.key) + '"'
        + (results ? ' disabled' : '') + ' aria-pressed="' + (isMine ? 'true' : 'false') + '">'
        + flag
        + '<span class="pimg"><img src="' + esc(o.img) + '" alt="" loading="lazy"></span>'
        + '<span class="pname">' + esc(o.name) + '</span>'
        + (o.price != null ? '<span class="pprice">' + num(o.price) + ' ' + esc(o.cur || 'جنية') + '</span>' : '')
        + (o.line ? '<span class="pline">' + esc(o.line) + '</span>' : '')
        + res
        + '</button>';
    }).join('');

    var sub = [];
    if (poll.created) sub.push('اتعمل ' + dateStr(poll.created));
    if (poll.ends) sub.push(shut ? 'اتقفل ' + dateStr(poll.ends) : 'بيقفل ' + dateStr(poll.ends));

    var note = '';
    if (st.err) {
      note = '<p class="pnote" role="status"><b>مقدرناش نسجل صوتك دلوقتي.</b> يمكن النت فصل أو العدّاد واقع. '
        + '<a href="#" data-retry="1">جرّب تاني</a></p>';
    } else if (results && !anyCount) {
      note = '<p class="pnote" role="status">بنقرا الأصوات…</p>';
    } else if (results && st.miss) {
      note = '<p class="pnote" role="status">جزء من النتايج مش راضي يتحمل. <a href="#" data-retry="1">حدّث الأرقام</a></p>';
    } else if (shut) {
      note = '<p class="pnote">الاستفتاء ده اتقفل، ودي النتيجة النهائية.</p>';
    } else if (mine) {
      note = '<p class="pnote">صوتك اتسجل. النتيجة بتتحدث مع كل صوت جديد.</p>';
    } else {
      note = '<p class="pnote">دوس على الموبايل اللي تختاره. <b>صوت واحد من كل متصفح.</b></p>';
    }

    /* سؤال «ليه اخترت؟»: بيظهر مرة واحدة بعد التصويت، دوسة واحدة، وله تخطّي */
    var reasons = (opt.reasons && opt.reasons.length) ? opt.reasons : DEFAULT_REASONS;
    var myReason = get(LSR + poll.id);
    var chosen = (poll.options || []).filter(function (o) { return o.key === mine; })[0];
    var ask = !shut && !!mine && !myReason && reasons.length > 0;
    var reasonLabel = '';
    if (myReason && myReason !== 'skip') {
      var rr = reasons.filter(function (r) { return r.key === myReason; })[0];
      reasonLabel = rr ? rr.label : '';
    }
    if (ask) {
      note = '<div class="pask">'
        + '<div class="pask-h">ليه اخترت <b>' + esc(chosen ? chosen.name : 'الموبايل ده') + '</b>؟'
        + '<span>سبب واحد، دوسة واحدة</span></div>'
        + '<div class="pchips">' + reasons.map(function (r) {
          return '<button type="button" class="pchip" data-r="' + esc(r.key) + '">' + esc(r.label) + '</button>';
        }).join('')
        + '<button type="button" class="pchip skip" data-rskip="1">تخطّى</button>'
        + '</div></div>';
    } else if (reasonLabel) {
      note = '<p class="pnote">صوتك اتسجل، وسببك: <b>' + esc(reasonLabel) + '</b>. النتيجة بتتحدث مع كل صوت جديد.</p>';
    }

    var q = esc(poll.question || '');
    var share = 'https://wa.me/?text=' + encodeURIComponent((poll.question || '') + ' — ' + shareUrl());
    var foot = '<div class="pfoot">'
      + '<span>إجمالي <b class="pnum">' + (anyCount ? num(total) : '—') + '</b> صوت</span>'
      + '<span class="sp">'
      + (opt.wide ? '' : '<a href="poll.html">كل الاستفتاءات ←</a>')
      + '<a href="' + esc(share) + '" target="_blank" rel="noopener">شارك على واتساب</a>'
      + '</span></div>';

    host.innerHTML = '<div class="pollwrap">'
      + '<h3>' + q + '</h3>'
      + (sub.length ? '<p class="pq-sub">' + esc(sub.join(' · ')) + '</p>' : '')
      + '<div class="polls' + (opt.wide ? ' wide' : '') + '">' + cards + '</div>'
      + note + foot
      + (opt.wide ? '<div class="pwhy" id="pwhy" hidden></div>' : '')
      + '</div>';

    var subEl = document.getElementById('pollSub');
    if (subEl) subEl.textContent = sub.join(' · ');

    host.onclick = function (ev) {
      var t = ev.target;
      while (t && t !== host && !(t.getAttribute && (t.getAttribute('data-k') || t.getAttribute('data-retry')
        || t.getAttribute('data-r') || t.getAttribute('data-rskip')))) t = t.parentNode;
      if (!t || t === host || !t.getAttribute) return;
      if (t.getAttribute('data-retry')) { ev.preventDefault(); retry(); return; }
      if (t.getAttribute('data-rskip')) { ev.preventDefault(); set(LSR + poll.id, 'skip'); paint(host, poll, opt); return; }
      var rk = t.getAttribute('data-r');
      if (rk) { ev.preventDefault(); if (!st.rbusy) sendReason(rk); return; }
      var key = t.getAttribute('data-k');
      if (!key || st.busy || results) return;
      vote(key);
    };

    /* سبب واحد لكل متصفح: أول سبب بيتسجل، والباقي بيتقفل */
    function sendReason(rk) {
      st.rbusy = true;
      hit(poll, 'reason-' + rk).then(function (v) {
        set(LSR + poll.id, rk);
        st.rbusy = false;
        st.rcounts = st.rcounts || {};
        st.rcounts[rk] = v;
        paint(host, poll, opt);
        return readReasons(poll, reasons).then(function (r) {
          if (Object.keys(r.m).length) { st.rcounts = r.m; paint(host, poll, opt); }
        });
      }).catch(function () {
        st.rbusy = false;
        paint(host, poll, opt);
      });
    }

    if (opt.wide && !shut) paintWhy(host, poll, reasons, st);

    function retry() {
      st.err = '';
      if (st.pending && !get(LSV + poll.id)) return vote(st.pending);
      st.counts = null; st.miss = 0;
      paint(host, poll, opt);
      readCounts(poll).then(function (r) {
        if (!r.miss || Object.keys(r.m).length) { st.counts = r.m; st.miss = r.miss; }
        paint(host, poll, opt);
      });
    }

    function vote(key) {
      st.busy = true; st.pending = key; st.err = '';
      host.setAttribute('aria-busy', 'true');
      hit(poll, key).then(function (v) {
        set(LSV + poll.id, key);
        st.busy = false; st.pending = '';
        st.counts = st.counts || {};
        st.counts[key] = v;
        host.removeAttribute('aria-busy');
        paint(host, poll, opt);
        return readCounts(poll).then(function (r) {
          if (Object.keys(r.m).length) { st.counts = r.m; st.miss = r.miss; paint(host, poll, opt); }
        });
      }).catch(function () {
        st.busy = false;
        host.removeAttribute('aria-busy');
        st.err = '1';
        paint(host, poll, opt);
      });
    }

    /* النتايج بتتحمل أول ما نعرضها (الاستفتاء المقفول أو اللي صوّت فيه قبل كده) */
    if (results && !anyCount && !st.miss && !st.err && !opt.snapshot) {
      readCounts(poll).then(function (r) {
        if (Object.keys(r.m).length) { st.counts = r.m; st.miss = r.miss; paint(host, poll, opt); }
        else { st.miss = r.miss; paint(host, poll, opt); }
      });
    }
  }

  /* ------------------------------------------------- إجمالي أسباب الاختيار */
  function paintWhy(host, poll, reasons, st) {
    var box = host.querySelector('#pwhy');
    if (!box) return;

    function draw(rc) {
      rc = rc || {};
      var total = 0;
      reasons.forEach(function (r) { total += rc[r.key] || 0; });
      if (total < WHY_MIN) { box.hidden = true; return; }
      var rows = reasons.map(function (r) { return { r: r, n: rc[r.key] || 0 }; })
        .sort(function (a, b) { return b.n - a.n; });
      var top = rows[0], topPct = Math.round(top.n * 100 / total);
      box.innerHTML = '<div class="pwhy-h">أكتر سبب بيخلي الناس تختار</div>'
        + '<div class="pwhy-top"><b>' + esc(top.r.label) + '</b>'
        + '<i>' + topPct + '% · ' + num(top.n) + ' من ' + num(total) + '</i></div>'
        + '<div class="pwhy-list">' + rows.map(function (x) {
          var pct = Math.round(x.n * 100 / total);
          return '<div class="pwr"><span>' + esc(x.r.label) + '</span>'
            + '<span class="pwt"><i style="width:' + pct + '%"></i></span>'
            + '<b>' + pct + '%</b></div>';
        }).join('') + '</div>';
      box.hidden = false;
    }

    if (st.rcounts) return draw(st.rcounts);
    readReasons(poll, reasons).then(function (r) {
      if (Object.keys(r.m).length) st.rcounts = r.m;
      var b = host.querySelector('#pwhy');
      if (!b) return;
      box = b;
      draw(st.rcounts || {});
    });
  }

  /* ------------------------------------------------------------- الأرشيف */
  function pastCard(p) {
    var res = p.results || {}, total = 0;
    (p.options || []).forEach(function (o) { total += res[o.key] || 0; });
    var sorted = (p.options || []).slice().sort(function (a, b) { return (res[b.key] || 0) - (res[a.key] || 0); });
    var rows = sorted.map(function (o, i) {
      var c = res[o.key] || 0;
      var pct = total ? Math.round(c * 100 / total) : 0;
      return '<li' + (i === 0 && c > 0 ? ' class="top"' : '') + '>'
        + '<span class="pn">' + esc(o.name) + '</span>'
        + '<span class="pv">' + pct + '% · ' + num(c) + '</span></li>';
    }).join('');
    var when = [];
    if (p.created) when.push(dateStr(p.created));
    if (p.closed) when.push('اتقفل ' + dateStr(p.closed));
    when.push(num(total) + ' صوت');
    return '<article class="pcard"><h3>' + esc(p.question) + '</h3>'
      + '<div class="pwhen">' + esc(when.join(' · ')) + '</div>'
      + '<ol>' + rows + '</ol></article>';
  }

  var EMPTY = '<div class="pempty"><b>مفيش استفتاء شغال دلوقتي.</b><br>'
    + 'الاستفتاء بينزل هنا كل أسبوع: سؤال واحد عن موبايلات في نفس الفئة السعرية، والزوار هما اللي بيصوتوا.</div>';

  function boot() {
    var home = document.getElementById('pollBox');
    var page = document.getElementById('pollPage');
    if (!home && !page) return;
    var sec = document.getElementById('poll');

    fetch('data/poll.json', { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('poll ' + r.status); return r.json(); })
      .then(function (d) {
        d = d || {};
        var cur = d.current || null;
        var past = (d.past || []).slice().sort(function (a, b) { return String(b.created || '').localeCompare(String(a.created || '')); });

        var reasons = (d.reasons && d.reasons.length) ? d.reasons : DEFAULT_REASONS;
        if (home) {
          if (cur && (cur.options || []).length) { sec.hidden = false; paint(home, cur, { reasons: reasons }); }
          else if (sec) sec.hidden = true;
        }
        if (page) {
          if (cur && (cur.options || []).length) paint(page, cur, { wide: true, reasons: reasons });
          else page.innerHTML = EMPTY;
          var box = document.getElementById('pollPast');
          var secPast = document.getElementById('pollPastSec');
          if (box && past.length) {
            box.innerHTML = past.map(pastCard).join('');
            if (secPast) secPast.hidden = false;
            var ps = document.getElementById('pollPastSub');
            if (ps) ps.textContent = past.length + ' استفتاء';
          }
        }
      })
      .catch(function () {
        if (home && sec) sec.hidden = true;
        if (page) page.innerHTML = '<div class="pempty">مقدرناش نحمّل الاستفتاء دلوقتي. جرّب تحديث الصفحة.</div>';
      });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.POLL = { paint: paint, readCounts: readCounts, readReasons: readReasons, isClosed: isClosed, reasons: DEFAULT_REASONS };
})();

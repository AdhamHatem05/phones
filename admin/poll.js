/* لوحة الإدارة — استفتاء الأسبوع.
   سؤال + خيارات من الكتالوج بأسعارها، والنشر على GitHub في data/poll.json.
   التصويت نفسه بيتم على الموقع الثابت من غير سيرفر (poll.js)، والأصوات على عدّاد خارجي.
   الملف ده بيستخدم نفس توكن اللوحة ونفس دالة الكوميت اللي في admin.js (S.api / S.commit). */
(function () {
  'use strict';

  var D = window.ADM_DATA;
  var API = 'https://abacus.jasoncameron.dev';
  var NSP = 'mbk-';
  var PATH = 'data/poll.json';
  var MAXP = 12;              /* أقصى عدد استفتاءات في الأرشيف */
  /* نفس القائمة الافتراضية اللي في poll.js — بتتقرا من data/poll.json، ودي احتياطي لو الملف ملهاش */
  var DEFAULT_REASONS = [
    { key: 'price', label: 'السعر' },
    { key: 'camera', label: 'الكاميرا' },
    { key: 'battery', label: 'البطارية' },
    { key: 'design', label: 'الشكل' },
    { key: 'brand', label: 'الماركة' },
    { key: 'perf', label: 'الأداء' }
  ];
  var MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

  var AS = null;              /* حالة لوحة الإدارة (S) من admin.js */
  var S = {
    ready: false, loading: false, busy: false, err: '', ok: '',
    raw: '', file: null, draft: null, idx: [], photos: {}, q: '', qshown: false, counts: null, total: 0,
    reasons: null, rcounts: null, rtotal: 0
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function num(v) {
    if (v == null || v === '' || isNaN(v)) return '';
    return String(Math.round(+v)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function today() {
    var d = new Date(), m = d.getMonth() + 1, day = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
  }
  function dmy(s) {
    if (!s) return '';
    var p = String(s).split('-');
    return p.length === 3 ? ((+p[2]) + ' ' + MONTHS[(+p[1]) - 1] + ' ' + p[0]) : s;
  }
  function newId() {
    var d = today().replace(/-/g, '');
    var r = Math.random().toString(36).slice(2, 6);
    return d + '-' + r;
  }
  function blank() {
    return { id: newId(), question: '', note: '', created: today(), ends: '', options: [] };
  }
  function cUrl(kind, poll, key) {
    return API + '/' + kind + '/' + encodeURIComponent(NSP + poll.id) + '/' + encodeURIComponent(key);
  }

  /* ---------------- قراءة ملف الاستفتاء من الفرع (مش من الموقع، عشان ما نكتبش على نسخة قديمة) ---------------- */
  async function readFile() {
    var url = 'https://api.github.com/repos/' + AS.OWNER + '/' + AS.REPO + '/contents/' + PATH + '?ref=' + AS.BRANCH;
    var r = await fetch(url, {
      headers: { Authorization: 'Bearer ' + AS.token, Accept: 'application/vnd.github.raw' },
      cache: 'no-store'
    });
    if (r.status === 404) return { raw: '', file: { current: null, past: [] } };
    if (!r.ok) throw new Error('قراءة ' + PATH + ' فشلت (' + r.status + ')');
    var raw = await r.text();
    var file;
    try { file = JSON.parse(raw); } catch (e) { throw new Error(PATH + ' مش JSON سليم'); }
    if (!file || typeof file !== 'object') file = { current: null, past: [] };
    file.past = file.past || [];
    return { raw: raw, file: file };
  }

  async function load() {
    S.loading = true; S.err = '';
    try {
      var a = await Promise.all([
        fetch('../data/index.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }),
        fetch('../data/photos.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).catch(function () { return {}; })
      ]);
      S.idx = (a[0] || []).filter(function (p) { return !p.coming; });
      S.photos = a[1] || {};
      var f = await readFile();
      S.raw = f.raw; S.file = f.file;
      S.draft = f.file.current ? JSON.parse(JSON.stringify(f.file.current)) : blank();
      S.draft.options = S.draft.options || [];
      S.ready = true; S.loading = false;
      S.reasons = (f.file.reasons && f.file.reasons.length) ? f.file.reasons : DEFAULT_REASONS;
      /* أصوات الاستفتاء الشغال — عشان يشوف الأرقام وهو بيقرر يغيّره ولا لأ */
      if (f.file.current && (f.file.current.options || []).length) {
        try {
          var snap0 = await snapshot(f.file.current);
          S.counts = snap0.results; S.total = snap0.total;
          var rc0 = await readReasonCounts(f.file.current, S.reasons);
          S.rcounts = rc0.m; S.rtotal = rc0.total;
        } catch (e) { /* العدّاد مش راضي يرد: نكمل من غير أرقام */ }
      }
    } catch (e) {
      S.loading = false; S.err = e.message;
    }
  }

  /* ---------------- خيارات ---------------- */
  function specLine(e) {
    var mem = [];
    if (e.ram_gb) mem.push(e.ram_gb + ' جيجا رام');
    if (e.storage_gb) mem.push(e.storage_gb >= 1024 ? (e.storage_gb / 1024) + ' تيرا' : e.storage_gb + ' جيجا');
    if (mem.length) return mem.join(' · ');
    var out = [];
    if (e.screen_inch) out.push(e.screen_inch + '″');
    if (e.chipset_short) out.push(e.chipset_short);
    if (e.battery_mah) out.push(e.battery_mah + ' مللي');
    return out.join(' · ');
  }
  function optionFrom(e) {
    var prices = D.egpPrices(e);
    return {
      key: e.slug, slug: e.slug, name: e.name, brand: e.brand,
      img: S.photos[e.slug] || e.img || ('data/img/dark/' + e.slug + '.svg'),
      price: prices.length ? prices[0] : (e.price_egp_min == null ? null : e.price_egp_min),
      cur: 'جنية',
      line: specLine(e)
    };
  }
  function has(k) { return (S.draft.options || []).some(function (o) { return o.key === k; }); }

  /* ---------------- نتايج الاستفتاء اللي بيتأرشف ---------------- */
  async function snapshot(p) {
    var res = {}, total = 0;
    await Promise.all((p.options || []).map(function (o) {
      return fetch(cUrl('get', p, o.key), { cache: 'no-store' })
        .then(function (r) { if (r.status === 404) return { value: 0 }; if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
        .then(function (j) { res[o.key] = Math.max(0, (j && j.value) || 0); })
        .catch(function () { res[o.key] = 0; });
    }));
    Object.keys(res).forEach(function (k) { total += res[k]; });
    return { results: res, total: total };
  }

  function optionRow(o) {
    var votes = S.counts && S.counts[o.key] != null
      ? '<i>' + num(S.counts[o.key]) + ' صوت</i>' : '';
    return '<div class="vrow">'
      + '<div class="vrowh"><b>' + esc(o.name) + votes + '</b>'
      + '<button type="button" class="del" data-rm="' + esc(o.key) + '">امسح</button></div>'
      + '<div class="imgrow"><div class="thumb"><img src="../' + esc(o.img) + '" alt=""></div>'
      + '<div class="imgctl"><div class="fgrid">'
      + '<label class="fl"><span>السعر في الاستفتاء</span>'
      + '<input type="number" inputmode="numeric" step="any" dir="ltr" data-price="' + esc(o.key) + '" value="' + (o.price == null ? '' : o.price) + '"></label>'
      + '<label class="fl"><span>سطر تحت الاسم</span>'
      + '<input data-line="' + esc(o.key) + '" value="' + esc(o.line || '') + '"></label>'
      + '</div></div></div></div>';
  }

  /* عدّاد لكل سبب جوه نفس مساحة الاستفتاء (reason-<key>) */
  async function readReasonCounts(poll, reasons) {
    var m = {}, total = 0;
    await Promise.all(reasons.map(function (r) {
      return fetch(cUrl('get', poll, 'reason-' + r.key), { cache: 'no-store' })
        .then(function (x) { if (x.status === 404) return { value: 0 }; if (!x.ok) throw new Error('http ' + x.status); return x.json(); })
        .then(function (j) { m[r.key] = Math.max(0, (j && j.value) || 0); })
        .catch(function () { m[r.key] = 0; });
    }));
    Object.keys(m).forEach(function (k) { total += m[k]; });
    return { m: m, total: total };
  }

  /* ---------------- الشاشة ---------------- */
  function render(app, S0, rerender) {
    AS = S0;
    if (!S.ready && !S.loading) {
      app.innerHTML = '<div class="ahead"><a class="back" href="#/">← كل الموبايلات</a><h1>الاستفتاء</h1></div>'
        + '<div class="aload">بنفتح الاستفتاء…</div>';
      load().then(function () { rerender(); });
      return;
    }
    if (!S.ready) {
      app.innerHTML = '<div class="ahead"><a class="back" href="#/">← كل الموبايلات</a><h1>الاستفتاء</h1></div>'
        + (S.err ? '<div class="anote bad">' + esc(S.err) + '</div><div class="afoot"><button class="btn" id="reload">جرّب تاني</button></div>'
          : '<div class="aload">بنفتح الاستفتاء…</div>');
      var rl = document.getElementById('reload');
      if (rl) rl.onclick = function () { S.err = ''; S.loading = false; rerender(); };
      return;
    }

    var d = S.draft;
    var cur = S.file && S.file.current;
    var editing = !!(cur && cur.id === d.id);
    var note = '';
    if (S.err) note += '<div class="anote bad">' + esc(S.err) + '</div>';
    if (S.ok) note += '<div class="anote good">اتنشر ونزل على GitHub — الكوميت <a href="https://github.com/' + AS.OWNER + '/' + AS.REPO + '/commit/' + esc(S.ok) + '" target="_blank" rel="noopener">' + esc(S.ok.slice(0, 7)) + '</a>. الموقع بيتحدث خلال دقيقة–دقيقتين، وبعدها الاستفتاء بيظهر في <a href="../poll.html" target="_blank" rel="noopener">صفحة الاستفتاء</a>.</div>';

    var live = '';
    if (cur && (cur.options || []).length) {
      live = '<div class="atokbar"><span>فيه استفتاء شغال دلوقتي: <b>' + esc(cur.question) + '</b>'
        + (cur.ends ? ' · بيقفل ' + esc(dmy(cur.ends)) : '')
        + (S.total ? ' · ' + num(S.total) + ' صوت' : '') + '</span>'
        + '<a href="../poll.html" target="_blank" rel="noopener">شوفه على الموقع ↗</a></div>';
    } else if (S.file) {
      live = '<div class="atokbar"><span>مفيش استفتاء شغال. أول ما تنشر، السكشن بيظهر في الرئيسية.</span></div>';
    }

    var opts = (d.options || []).map(optionRow).join('');

    var q = S.q.toLowerCase();
    var found = S.idx.filter(function (p) {
      if (has(p.slug)) return false;
      return !q || (p.name + ' ' + p.brand + ' ' + p.slug).toLowerCase().indexOf(q) >= 0;
    }).slice(0, 6);
    var hits = '<div class="alist" id="hits"' + (S.qshown ? '' : ' hidden') + '>'
      + (found.length ? found.map(function (p) {
        return '<a class="arow" href="#" data-add="' + esc(p.slug) + '"><span class="an">' + esc(p.name) + '<i>' + esc(p.brand) + ' · ' + esc(p.announced || '') + '</i></span>'
          + '<span class="ap num">' + (p.price_egp_min == null ? 'مفيش سعر' : num(p.price_egp_min) + ' جنية') + '</span></a>';
      }).join('') : '<div class="aload">مفيش نتيجة بالاسم ده.</div>') + '</div>';

    app.innerHTML =
      '<div class="ahead"><a class="back" href="#/">← كل الموبايلات</a><h1>الاستفتاء</h1>'
      + '<p class="lead">الاستفتاء بيظهر في الرئيسية وفي صفحة الاستفتاء. الزوار بيصوتوا مرة واحدة من كل متصفح، والنتيجة بتظهر بعد التصويت. دقيقة واحدة: السؤال، ٢–٦ موبايلات بأسعارها، وانشر.</p></div>'
      + note + live

      + '<section class="acard"><h2>السؤال</h2><div class="fgrid">'
        + '<label class="fl full"><span>سؤال الاستفتاء</span>'
        + '<input id="pq" value="' + esc(d.question || '') + '" placeholder="مثال: أحسن موبايل بـ ١٥ ألف؟" autocomplete="off"></label>'
        + '<label class="fl"><span>آخر يوم للتصويت</span>'
        + '<input id="pe" type="date" value="' + esc(d.ends || '') + '"><i class="hh">اختياري. بعد التاريخ ده التصويت بيقف والنتيجة بتثبت.</i></label>'
        + '<label class="fl"><span>سطر توضيحي</span>'
        + '<input id="pn" value="' + esc(d.note || '') + '" placeholder="اختياري — مثال: كلهم نفس الفئة السعرية" autocomplete="off"></label>'
      + '</div></section>'

      + '<section class="acard"><h2>الخيارات</h2>'
        + '<div class="admbar"><input id="aq" type="search" placeholder="ابحث باسم موبايل تضيفه…" value="' + esc(S.q) + '" aria-label="بحث عن موبايل"></div>'
        + hits
        + '<div id="opts">' + (opts || '<p class="hint">لسه مفيش خيارات. ابحث فوق ودوس على الموبايل عشان يتضاف.</p>') + '</div>'
        + '<p class="hint">٢ لـ ٦ خيارات. السعر اللي بتكتبه هنا هو اللي بيظهر في الاستفتاء — مش لازم يساوي سعر الكتالوج، لأن السؤال غالبًا عن فئة سعرية.</p>'
      + '</section>'

      + '<section class="acard"><h2>ليه بيختاروا</h2>'
        + whyCard()
        + '<p class="hint">الزوار بيسألوا السؤال ده بعد التصويت: سبب واحد، دوسة واحدة، ويمكن يتخطوا. الأسباب شرائح ثابتة من غير كتابة حرة، وكل سبب ليه عدّاد لوحده في نفس مساحة الاستفتاء.</p>'
      + '</section>'

      + '<section class="acard"><h2>النشر</h2>'
        + '<p class="hint">' + (editing
          ? 'انت بتعدّل الاستفتاء الشغال — النشر بيحفظ التعديل وبيحتفظ بأصواته.'
          : (cur ? 'الاستفتاء الشغال هيتأرشف بنتيجته الحالية، والجديد ده ياخد مكانه.' : 'مفيش استفتاء شغال — ده هيكون أول واحد.'))
        + '</p>'
        + '<div class="frow">'
          + '<button class="btn" id="pub"' + (S.busy ? ' disabled' : '') + '>' + (S.busy ? 'بننشر…' : (editing ? 'حفظ التعديل' : 'انشر الاستفتاء')) + '</button>'
          + '<button class="btn ghost" id="fresh"' + (S.busy ? ' disabled' : '') + '>استفتاء جديد</button>'
          + (cur ? '<button class="del" id="unpub"' + (S.busy ? ' disabled' : '') + '>امسح الاستفتاء</button>' : '')
        + '</div>'
        + (S.file && (S.file.past || []).length ? '<p class="hint">في الأرشيف ' + S.file.past.length + ' استفتاء قديم، بيظهروا في صفحة الاستفتاء.</p>' : '')
      + '</section>';

    bind();
  }

  function whyCard() {
    var reasons = S.reasons || [];
    if (!reasons.length) return '<p class="hint">مفيش أسباب متعرّفة في <code>data/poll.json</code>.</p>';
    if (!S.rtotal) return '<p class="hint">لسه محدش جاوب على سؤال «ليه اخترت؟». أول ما الزوار يجاوبوا، الأرقام هتظهر هنا.</p>';
    var rows = reasons.map(function (r) { return { r: r, n: (S.rcounts || {})[r.key] || 0 }; })
      .sort(function (a, b) { return b.n - a.n; });
    return '<div class="awhy">' + rows.map(function (x) {
      var pct = Math.round(x.n * 100 / S.rtotal);
      return '<div class="awrow"><span>' + esc(x.r.label) + '</span>'
        + '<span class="awt"><i style="width:' + pct + '%"></i></span>'
        + '<b>' + pct + '%</b><i class="awn">' + num(x.n) + '</i></div>';
    }).join('') + '</div>'
      + '<p class="hint">' + num(S.rtotal) + ' جواب على السؤال ده.</p>';
  }

  function bind() {
    var pq = document.getElementById('pq');
    if (pq) pq.oninput = function (e) { S.draft.question = e.target.value; };
    var pe = document.getElementById('pe');
    if (pe) pe.oninput = function (e) { S.draft.ends = e.target.value; };
    var pn = document.getElementById('pn');
    if (pn) pn.oninput = function (e) { S.draft.note = e.target.value; };

    var aq = document.getElementById('aq');
    if (aq) {
      aq.oninput = function (e) { S.q = e.target.value; S.qshown = true; repaintHits(); };
      aq.onfocus = function () { S.qshown = true; repaintHits(); };
    }

    var opts = document.getElementById('opts');
    if (opts) {
      opts.oninput = function (e) {
        var k = e.target.getAttribute('data-price');
        if (k != null) {
          var v = e.target.value === '' ? null : Number(e.target.value);
          S.draft.options.forEach(function (o) { if (o.key === k) o.price = v; });
          return;
        }
        var l = e.target.getAttribute('data-line');
        if (l != null) S.draft.options.forEach(function (o) { if (o.key === l) o.line = e.target.value; });
      };
      opts.onclick = function (e) {
        var rm = e.target.getAttribute && e.target.getAttribute('data-rm');
        if (!rm) return;
        S.draft.options = S.draft.options.filter(function (o) { return o.key !== rm; });
        repaintOpts(); repaintHits();
      };
    }

    var hits = document.getElementById('hits');
    if (hits) {
      hits.onclick = function (e) {
        var t = e.target;
        while (t && t !== hits && !(t.getAttribute && t.getAttribute('data-add'))) t = t.parentNode;
        if (!t || t === hits) return;
        e.preventDefault();
        var slug = t.getAttribute('data-add');
        var entry = S.idx.filter(function (p) { return p.slug === slug; })[0];
        if (!entry || has(slug)) return;
        if (S.draft.options.length >= 6) { S.err = 'أقصى عدد خيارات ٦.'; repaintNotes(); return; }
        S.draft.options.push(optionFrom(entry));
        S.q = ''; var box = document.getElementById('aq'); if (box) box.value = '';
        S.err = '';
        repaintOpts(); repaintHits(); repaintNotes();
      };
    }

    var pub = document.getElementById('pub');
    if (pub) pub.onclick = publish;
    var fresh = document.getElementById('fresh');
    if (fresh) fresh.onclick = function () {
      S.draft = blank(); S.err = ''; S.ok = '';
      S.q = ''; S.qshown = false;
      render(document.getElementById('app'), AS, function () { location.hash = '#/poll'; });
    };
    var unpub = document.getElementById('unpub');
    if (unpub) unpub.onclick = unpublish;
  }

  function repaintOpts() {
    var box = document.getElementById('opts');
    if (!box) return;
    var rows = (S.draft.options || []).map(optionRow).join('');
    box.innerHTML = rows || '<p class="hint">لسه مفيش خيارات. ابحث فوق ودوس على الموبايل عشان يتضاف.</p>';
  }

  function repaintHits() {
    var box = document.getElementById('hits');
    if (!box) return;
    box.hidden = false;
    var q = S.q.toLowerCase();
    var found = S.idx.filter(function (p) {
      if (has(p.slug)) return false;
      return !q || (p.name + ' ' + p.brand + ' ' + p.slug).toLowerCase().indexOf(q) >= 0;
    }).slice(0, 6);
    box.innerHTML = found.length ? found.map(function (p) {
      return '<a class="arow" href="#" data-add="' + esc(p.slug) + '"><span class="an">' + esc(p.name) + '<i>' + esc(p.brand) + ' · ' + esc(p.announced || '') + '</i></span>'
        + '<span class="ap num">' + (p.price_egp_min == null ? 'مفيش سعر' : num(p.price_egp_min) + ' جنية') + '</span></a>';
    }).join('') : '<div class="aload">مفيش نتيجة بالاسم ده.</div>';
  }

  function repaintNotes() {
    var box = document.querySelector('#app .anote.bad');
    if (S.err) {
      if (box) box.textContent = S.err;
      else {
        var head = document.querySelector('#app .ahead');
        if (head) head.insertAdjacentHTML('afterend', '<div class="anote bad">' + esc(S.err) + '</div>');
      }
    } else if (box) box.remove();
  }

  function validate() {
    var d = S.draft;
    if (!String(d.question || '').trim()) return 'اكتب سؤال الاستفتاء الأول.';
    if ((d.options || []).length < 2) return 'محتاج خيارين على الأقل عشان الاستفتاء يبقى استفتاء.';
    for (var i = 0; i < d.options.length; i++) {
      var o = d.options[i];
      if (o.price != null && (isNaN(o.price) || o.price < 0)) return 'سعر «' + o.name + '» مش رقم سليم.';
    }
    if (d.ends && d.ends < today()) return 'تاريخ آخر يوم للتصويت عدّى. اختار تاريخ جاي أو سيبها فاضية.';
    return '';
  }

  async function publish() {
    if (S.busy) return;
    var err = validate();
    if (err) { S.err = err; S.ok = ''; rerenderNow(); return; }
    S.busy = true; S.err = ''; S.ok = '';
    rerenderNow();
    try {
      var f = await readFile();
      var file = f.file, past = file.past || [];
      var d = S.draft;
      d.question = String(d.question || '').trim();
      d.note = String(d.note || '').trim();
      d.options = (d.options || []).map(function (o) {
        return { key: o.key, slug: o.slug, name: o.name, brand: o.brand, img: o.img, price: o.price == null ? null : Number(o.price), cur: o.cur || 'جنية', line: o.line || '' };
      });
      var cur = file.current;
      if (cur && cur.id !== d.id) {
        /* استفتاء جديد: القديم بيتأرشف بنتيجته الحالية */
        var snap = await snapshot(cur);
        past = [Object.assign({}, cur, { closed: today(), results: snap.results, total: snap.total })].concat(past).slice(0, MAXP);
      }
      d.created = (cur && cur.id === d.id) ? (cur.created || d.created) : today();
      var out = {};
      if (file.reasons && file.reasons.length) out.reasons = file.reasons;   /* قائمة الأسباب بتفضل زي ما هي */
      out.current = d; out.past = past;
      var content = JSON.stringify(out, null, 2) + '\n';
      var msg = (cur && cur.id === d.id ? 'لوحة الإدارة: تعديل استفتاء — ' : 'لوحة الإدارة: استفتاء — ') + d.question;
      var sha = await AS.commit([{ path: PATH, content: content }], msg);
      S.raw = content; S.file = out; S.ok = sha; S.busy = false;
      S.counts = null; S.total = 0;   /* الأصوات بتتقرا من مساحة الاستفتاء الجديد، فبنصفّرها لحد ما يتفتح تاني */
      S.rcounts = null; S.rtotal = 0;
      rerenderNow();
    } catch (e) {
      S.busy = false; S.err = e.message; rerenderNow();
    }
  }

  async function unpublish() {
    if (S.busy) return;
    if (!confirm('تمسح الاستفتاء الشغال؟ بيتأرشف بنتيجته الحالية في صفحة الاستفتاء.')) return;
    S.busy = true; S.err = ''; S.ok = '';
    rerenderNow();
    try {
      var f = await readFile();
      var file = f.file, past = file.past || [];
      if (file.current) {
        var snap = await snapshot(file.current);
        past = [Object.assign({}, file.current, { closed: today(), results: snap.results, total: snap.total })].concat(past).slice(0, MAXP);
      }
      var out = {};
      if (file.reasons && file.reasons.length) out.reasons = file.reasons;
      out.current = null; out.past = past;
      var content = JSON.stringify(out, null, 2) + '\n';
      var sha = await AS.commit([{ path: PATH, content: content }], 'لوحة الإدارة: مسح الاستفتاء');
      S.raw = content; S.file = out; S.draft = blank(); S.ok = sha; S.busy = false;
      S.counts = null; S.total = 0; S.rcounts = null; S.rtotal = 0;
      rerenderNow();
    } catch (e) {
      S.busy = false; S.err = e.message; rerenderNow();
    }
  }

  function rerenderNow() {
    var app = document.getElementById('app');
    if (app && AS) render(app, AS, function () { location.hash = '#/poll'; });
  }

  window.ADM_POLL = { render: render };
})();

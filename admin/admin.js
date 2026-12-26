/* لوحة إدارة موبايلك — تعديل الأسعار والمواصفات وإضافة أجهزة، والحفظ على GitHub.
   التوكن بيتخزن في المتصفح ده بس (localStorage) وبيتبعت لـ api.github.com وبس. */
(function () {
  'use strict';

  var OWNER = 'AdhamHatem05', REPO = 'phones', BRANCH = 'main';
  var API = 'https://api.github.com', TKEY = 'phones.admin.token';
  var D = window.ADM_DATA;
  var app = document.getElementById('app'), who = document.getElementById('who');

  var S = {
    token: '', verified: false, idx: [], rawIdx: '', photos: {},
    draft: null, orig: null, rawPhone: '', isNew: false,
    photoUrl: '', origPhotoUrl: '', file: null,
    fileRaw: null, autoBg: true, cutting: false, cutNote: '', thumbLight: true, stale: null,
    busy: false, loading: false, err: '', ok: null, q: ''
  };

  var EGP = ['جنية', 'جنيه'], CUR = ['جنية', 'دولار', 'ريال', 'درهم', 'يورو'];
  var STATUS = ['متاح للبيع', 'قريبًا', 'مش متاح', 'اتوقف'];

  /* ---------------- أدوات ---------------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function $(id) { return document.getElementById(id); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function today() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function todayDMY() { var t = today().split('-'); return t[2] + '-' + t[1] + '-' + t[0]; }
  function money(v) { return v == null ? 'مفيش' : String(v); }
  function sitePath(u) {
    u = String(u || '');
    if (!u || /^(https?:|data:|blob:|\/)/.test(u)) return u;
    return '../' + u;
  }
  function label(v) {
    var s = '';
    if (v.storage) s += (v.storage >= 1024 ? (v.storage / 1024) + ' تيرا' : v.storage + ' جيجا');
    if (v.ram) s += (s ? ' / ' : '') + v.ram + ' رام';
    return s;
  }
  function b64decode(str) {
    var bin = atob(String(str).replace(/\s/g, ''));
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder('utf-8').decode(bytes);
  }
  function b64encode(str) {
    var bytes = new TextEncoder().encode(str), bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }
  function setPath(obj, path, val) {
    var parts = String(path).split('.'), o = obj;
    for (var i = 0; i < parts.length - 1; i++) {
      var k = parts[i];
      if (o[k] == null) o[k] = /^\d+$/.test(parts[i + 1]) ? [] : {};
      o = o[k];
    }
    o[parts[parts.length - 1]] = val;
  }
  function getPath(obj, path) {
    var parts = String(path).split('.'), o = obj;
    for (var i = 0; i < parts.length; i++) { if (o == null) return null; o = o[parts[i]]; }
    return o;
  }

  /* ---------------- التوكن ---------------- */
  function getToken() { try { return localStorage.getItem(TKEY) || ''; } catch (e) { return ''; } }
  function saveToken(t) { try { localStorage.setItem(TKEY, t); } catch (e) {} }
  function dropToken() { try { localStorage.removeItem(TKEY); } catch (e) {} }

  /* ---------------- GitHub ---------------- */
  function friendly(status, j) {
    if (status === 401) return 'التوكن غلط أو انتهت صلاحيته. اعمل توكن جديد والصقه هنا.';
    if (status === 403) return 'التوكن مش معاه صلاحية الكتابة على الريبو. لازم Contents: Read and write.';
    if (status === 404) return 'مش لاقي الريبو أو الملف. اتأكد إن التوكن متحدد له AdhamHatem05/phones.';
    if (status === 409 || status === 422) return 'حصل تعارض مع تعديل تاني على GitHub. جرب تحفظ تاني بعد شوية.';
    if (status >= 500) return 'GitHub واقع دلوقتي. جرب تاني بعد شوية.';
    return 'GitHub رجّع خطأ: ' + ((j && j.message) || status);
  }

  function api(path, opt) {
    opt = opt || {};
    var headers = { 'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
    if (S.token) headers['Authorization'] = 'Bearer ' + S.token;
    var init = { method: opt.method || 'GET', headers: headers, cache: 'no-store' };
    if (opt.body != null) { headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(opt.body); }
    return fetch(API + path, init).then(function (r) {
      return r.text().then(function (t) {
        var j = null;
        try { j = t ? JSON.parse(t) : null; } catch (e) {}
        if (!r.ok) { var e = new Error(friendly(r.status, j)); e.status = r.status; throw e; }
        return j;
      });
    }, function () {
      var e = new Error('مفيش اتصال بـ GitHub. اتأكد من النت وجرب تاني.');
      e.offline = true;
      throw e;
    });
  }

  function verify() {
    return api('/repos/' + OWNER + '/' + REPO).then(function (j) {
      var p = (j && j.permissions) || {};
      return api('/repos/' + OWNER + '/' + REPO + '/git/ref/heads/' + BRANCH).then(function () {
        S.verified = true;
        S.canPush = p.push !== false;
        return j;
      });
    });
  }

  async function commit(files, message) {
    var ref = await api('/repos/' + OWNER + '/' + REPO + '/git/ref/heads/' + BRANCH);
    var headSha = ref.object.sha;
    var base = await api('/repos/' + OWNER + '/' + REPO + '/git/commits/' + headSha);
    var tree = [];
    for (var i = 0; i < files.length; i++) {
      var f = files[i];
      if (f.del) { tree.push({ path: f.path, mode: '100644', type: 'blob', sha: null }); continue; }
      var blob = await api('/repos/' + OWNER + '/' + REPO + '/git/blobs', {
        method: 'POST', body: { content: f.content, encoding: f.b64 ? 'base64' : 'utf-8' }
      });
      tree.push({ path: f.path, mode: '100644', type: 'blob', sha: blob.sha });
    }
    var t = await api('/repos/' + OWNER + '/' + REPO + '/git/trees', { method: 'POST', body: { base_tree: base.tree.sha, tree: tree } });
    var c = await api('/repos/' + OWNER + '/' + REPO + '/git/commits', { method: 'POST', body: { message: message, tree: t.sha, parents: [headSha] } });
    await api('/repos/' + OWNER + '/' + REPO + '/git/refs/heads/' + BRANCH, { method: 'PATCH', body: { sha: c.sha } });
    return c.sha;
  }

  async function readPhone(slug) {
    var j = await api('/repos/' + OWNER + '/' + REPO + '/contents/data/phones/' + encodeURIComponent(slug) + '.json?ref=' + BRANCH);
    var raw = b64decode(j.content);
    return { raw: raw, obj: JSON.parse(raw) };
  }

  /* ---------------- تحميل بيانات الموقع ---------------- */
  function loadSite() {
    return Promise.all([
      fetch('../data/index.json', { cache: 'no-cache' }).then(function (r) { return r.text(); }),
      fetch('../data/photos.json', { cache: 'no-cache' }).then(function (r) { return r.text(); }).catch(function () { return '{}'; })
    ]).then(function (a) {
      S.rawIdx = a[0];
      S.idx = JSON.parse(a[0]);
      try { S.photos = JSON.parse(a[1]) || {}; } catch (e) { S.photos = {}; }
    });
  }

  /* ---------------- الحالة والشاشات ---------------- */
  function setWho() {
    who.innerHTML = S.verified
      ? '<span class="dot on"></span>متصل' + (S.canPush === false ? ' · الصلاحية ناقصة' : '')
      : (S.token ? '<span class="dot warn"></span>التوكن مش شغال' : '<span class="dot"></span>مش متصل');
  }

  function render() {
    setWho();
    if (!S.token || !S.verified) return renderSetup();
    var h = location.hash.replace(/^#\/?/, '');
    if (h.indexOf('p/') === 0) {
      var slug = decodeURIComponent(h.slice(2));
      if (S.draft && S.draft.slug === slug && !S.isNew) return renderEdit();
      if (S.loading) return;
      return loadPhone(slug);
    }
    if (h === 'poll') {
      S.draft = null; S.isNew = false; S.err = '';
      return window.ADM_POLL ? window.ADM_POLL.render(app, S, render) : renderList();
    }
    if (h === 'stale') {
      S.draft = null; S.isNew = false; S.err = '';
      return renderStale();
    }
    if (h === 'new') {
      if (S.draft && S.isNew) return renderEdit();
      if (S.loading) return;
      return startNew();
    }
    S.draft = null; S.isNew = false; S.err = '';
    return renderList();
  }

  /* ---------------- شاشة الربط ---------------- */
  function renderSetup() {
    var bad = S.err ? '<div class="anote bad">' + esc(S.err) + '</div>' : '';
    app.innerHTML =
      '<div class="ahead"><h1>لوحة الإدارة</h1>' +
      '<p class="lead">من هنا بتعدّل الأسعار والمواصفات وتضيف أجهزة بنفسك. الحفظ بيروح على GitHub بحسابك انت، ومحدش تاني يقدر يحفظ.</p></div>'
      + bad +
      '<section class="acard">' +
        '<h2>١. اعمل توكن من GitHub — مرة واحدة بس</h2>' +
        '<ol class="steps">' +
          '<li>افتح <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">صفحة التوكنات</a> واختار <b>Fine-grained token</b>.</li>' +
          '<li>اسم التوكن <code>phones-admin</code>، ومدة الصلاحية <b>30 يوم</b>.</li>' +
          '<li>اختار الريبو اللي هيشتغل عليه التوكن:' +
            '<span class="path" dir="ltr"><b>Repository access</b> ← Only select repositories ← ' + OWNER + '/' + REPO + '</span></li>' +
          '<li>ادّي التوكن صلاحية الكتابة، وسيب أي صلاحية تانية زي ما هي:' +
            '<span class="path" dir="ltr"><b>Repository permissions</b> ← Contents ← <b>Read and write</b></span></li>' +
          '<li>اضغط <b>Generate token</b>، وانسخ التوكن اللي بيطلع:' +
            '<span class="path" dir="ltr">github_pat_…</span></li>' +
        '</ol>' +
      '</section>' +
      '<section class="acard">' +
        '<h2>٢. الصق التوكن هنا</h2>' +
        '<div class="frow"><input id="tok" type="password" class="wide ltr" autocomplete="off" spellcheck="false" dir="ltr" placeholder="github_pat_…" aria-label="توكن GitHub"></div>' +
        '<div class="frow"><button class="btn" id="connect">احفظ واتأكد</button><button class="btn ghost" id="reveal">شوفه</button></div>' +
        '<p class="hint">التوكن بيتخزن في المتصفح ده بس، ومش بيتبعت لأي حتة غير GitHub. لو مسحت بيانات المتصفح هتحتاج تلصقه تاني.</p>' +
        '<p class="hint">ولو حبيت تلغيه في أي وقت، ده من GitHub:</p>' +
        '<span class="path" dir="ltr">Settings ← Developer settings ← Personal access tokens</span>' +
        '<p class="hint">ولو لغيت التوكن، الحفظ بيقف على طول.</p>' +
      '</section>';
    $('connect').onclick = function () { connect($('tok').value); };
    $('reveal').onclick = function () {
      var t = $('tok');
      t.type = t.type === 'password' ? 'text' : 'password';
      this.textContent = t.type === 'password' ? 'شوفه' : 'خبّيه';
    };
    $('tok').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); connect($('tok').value); } });
  }

  async function connect(value) {
    var t = String(value || '').trim();
    S.err = '';
    if (!t) { S.err = 'الصق التوكن الأول.'; return render(); }
    if (!/^(github_pat_|ghp_)/.test(t)) { S.err = 'الشكل ده مش شكل توكن GitHub (بيبدأ بـ github_pat_ أو ghp_).'; return render(); }
    S.token = t; saveToken(t);
    var btn = $('connect'); if (btn) { btn.disabled = true; btn.textContent = 'بنأكد…'; }
    try {
      await verify();
      S.ok = null;
      location.hash = '#/';
      render();
    } catch (e) {
      S.token = ''; dropToken(); S.verified = false; S.err = e.message; render();
    }
  }

  /* ---------------- قايمة الموبايلات ---------------- */
  function renderList() {
    var q = S.q.toLowerCase();
    var rows = S.idx.filter(function (p) {
      if (!q) return true;
      return (p.name + ' ' + p.brand + ' ' + p.slug).toLowerCase().indexOf(q) >= 0;
    }).sort(function (a, b) { return (b.announced || '').localeCompare(a.announced || ''); });
    var ok = S.ok ? '<div class="anote good">اتحفظ ونزل على GitHub. الكوميت <a href="https://github.com/' + OWNER + '/' + REPO + '/commit/' + esc(S.ok) + '" target="_blank" rel="noopener">' + esc(S.ok.slice(0, 7)) + '</a> — الموقع بيتحدث خلال دقيقة–دقيقتين.</div>' : '';
    app.innerHTML =
      '<div class="ahead"><h1>الموبايلات</h1><p class="lead">' + S.idx.length + ' موبايل. دوس على أي واحد تعدّل سعره أو مواصفاته.</p></div>'
      + '<div class="atokbar"><span><span class="dot on"></span>التوكن محفوظ على المتصفح ده — الحفظ شغال</span>'
      + '<button class="del" id="logoutTop">امسح التوكن من المتصفح</button></div>'
      + ok
      + '<div class="admbar">' +
          '<input id="aq" type="search" placeholder="ابحث باسم الموبايل أو الماركة…" value="' + esc(S.q) + '" aria-label="بحث">' +
          '<a class="btn ghost" id="staleBtn" href="#/stale">أسعار قديمة</a>'
          + '<a class="btn ghost" href="#/poll">الاستفتاء</a><a class="btn" href="#/new">+ جهاز جديد</a>' +
        '</div>'
      + '<div class="acount">' + rows.length + ' نتيجة</div>'
      + '<div class="alist">' + rows.map(function (p) {
          return '<a class="arow" href="#/p/' + encodeURIComponent(p.slug) + '">'
            + '<span class="an">' + esc(p.name) + '<i>' + esc(p.brand) + ' · ' + esc(p.announced || '') + '</i></span>'
            + (p.coming ? '<span class="acom">قادم</span>' : '')
            + '<span class="ap num">' + (p.coming ? 'غير معروف' : (p.price_egp_min == null ? 'مفيش سعر' : p.price_egp_min + ' جنية')) + '</span>'
            + '</a>';
        }).join('') + '</div>'
      + '<div class="afoot"><button class="btn ghost" id="logout">امسح التوكن من المتصفح</button></div>';
    $('aq').addEventListener('input', function (e) {
      S.q = e.target.value;
      var list = document.querySelector('.alist'), c = document.querySelector('.acount');
      var qq = S.q.toLowerCase();
      var rs = S.idx.filter(function (p) { return !qq || (p.name + ' ' + p.brand + ' ' + p.slug).toLowerCase().indexOf(qq) >= 0; })
        .sort(function (a, b) { return (b.announced || '').localeCompare(a.announced || ''); });
      c.textContent = rs.length + ' نتيجة';
      list.innerHTML = rs.map(function (p) {
        return '<a class="arow" href="#/p/' + encodeURIComponent(p.slug) + '"><span class="an">' + esc(p.name) + '<i>' + esc(p.brand) + ' · ' + esc(p.coming ? 'قادم — غير معلن رسميًا' : (p.announced || '')) + '</i></span>' + (p.coming ? '<span class="acom">قادم</span>' : '') + '<span class="ap num">' + (p.coming ? 'غير معروف' : (p.price_egp_min == null ? 'مفيش سعر' : p.price_egp_min + ' جنية')) + '</span></a>';
      }).join('');
    });
    function doLogout() {
      if (!confirm('تمسح التوكن من المتصفح ده؟ هتحتاج تلصقه تاني عشان تحفظ.')) return;
      dropToken(); S.token = ''; S.verified = false; S.ok = null; render();
    }
    $('logout').onclick = doLogout;
    $('logoutTop').onclick = doLogout;
    /* عدد الأسعار القديمة على الزرار — الملف بيتقرا مرة واحدة وبعدها بيفضل في الذاكرة */
    loadStale().then(function () {
      var b = $('staleBtn');
      if (!b) return;
      var n = staleRows().filter(function (r) { return r.days != null && r.days > STALE_DAYS; }).length;
      if (n) b.textContent = 'أسعار قديمة (' + n + ')';
    });
  }

  /* ---------------- أسعار قديمة ----------------
     كل موبايل آخر تحديث لسعره عدّى عليه أكتر من 90 يوم، عشان يتعرف يراجعه.
     التواريخ جاية من data/stale.json (بيتولد من ملفات الموبايلات في البناء)،
     والعداد بيتحسب هنا في المتصفح فبيكبر لوحده من غير ما نعيد بناء. */
  var STALE_DAYS = 90;
  var AR_M = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

  function priceDate(s) {
    var p = String(s || '').split('-');
    if (p.length !== 3) return null;
    var d = new Date(+p[2], +p[1] - 1, +p[0]);
    return isNaN(d.getTime()) ? null : d;
  }
  function daysSince(d) {
    var t = new Date(), x = new Date(d.getTime());
    t.setHours(0, 0, 0, 0); x.setHours(0, 0, 0, 0);
    return Math.round((t - x) / 86400000);
  }
  function fmtDay(d) { return d.getDate() + ' ' + AR_M[d.getMonth()] + ' ' + d.getFullYear(); }
  function fmtNum(v) { return v == null ? '' : String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

  function loadStale() {
    if (S.stale) return Promise.resolve(S.stale);
    return fetch('../data/stale.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (j) {
      S.stale = j || { rows: [] };
      return S.stale;
    }).catch(function () {
      S.stale = { rows: [] };
      return S.stale;
    });
  }
  function staleRows() {
    var out = ((S.stale && S.stale.rows) || []).map(function (r) {
      var d = priceDate(r.price_updated);
      return { slug: r.slug, name: r.name, brand: r.brand, price: r.price, d: d, days: d ? daysSince(d) : null };
    });
    out.sort(function (a, b) {
      if (a.days == null) return 1;
      if (b.days == null) return -1;
      return b.days - a.days;
    });
    return out;
  }

  function renderStale() {
    app.innerHTML = '<div class="aload">بنقرا تواريخ الأسعار…</div>';
    loadStale().then(function () {
      var rows = staleRows();
      var withD = rows.filter(function (r) { return r.days != null; });
      var noD = rows.filter(function (r) { return r.days == null; });
      var old = withD.filter(function (r) { return r.days > STALE_DAYS; });
      var worst = old.length ? old[0].days : 0;

      function row(r) {
        return '<a class="asrow" href="#/p/' + encodeURIComponent(r.slug) + '">'
          + '<span class="an">' + esc(r.name) + '<i>' + esc(r.brand)
          + (r.d ? ' · آخر تحديث ' + esc(fmtDay(r.d)) : ' · مفيش تاريخ سعر عند المصدر') + '</i></span>'
          + '<span class="ap num">' + (r.price == null ? '—' : fmtNum(r.price) + ' جنية') + '</span>'
          + (r.days == null ? '<span class="ax none">—</span>'
                            : '<span class="ax' + (r.days > 180 ? ' hot' : '') + '">' + r.days + ' يوم</span>')
          + '</a>';
      }

      app.innerHTML =
        '<div class="ahead"><a class="back" href="#/">← كل الموبايلات</a>'
        + '<h1>أسعار قديمة</h1>'
        + '<p class="lead">كل موبايل آخر تحديث لسعره عدّى عليه أكتر من ' + STALE_DAYS + ' يوم، والأقدم فوق. '
        + 'دوس على أي واحد تفتح صفحته وتعدّل سعره، عشان الموقع ما يفضلش يعرض رقم مش واثق فيه.</p></div>'
        + '<div class="akpis">'
          + '<div class="akpi"><b>' + old.length + '</b><span>سعر أقدم من ' + STALE_DAYS + ' يوم</span></div>'
          + '<div class="akpi"><b>' + rows.length + '</b><span>موبايل بسعر مصري</span></div>'
          + '<div class="akpi"><b>' + worst + '</b><span>أقدم تحديث (يوم)</span></div>'
        + '</div>'
        + (old.length
            ? '<div class="acard"><h2>الأقدم الأول</h2><div class="alist">' + old.map(row).join('') + '</div></div>'
            : '<div class="anote good">مفيش سعر عدّى ' + STALE_DAYS + ' يوم — كل الأسعار حديثة.</div>')
        + (noD.length
            ? '<div class="acard"><h2>من غير تاريخ سعر (' + noD.length + ')</h2>'
              + '<p class="hint">الموبايلات دي ليها سعر، بس المصدر مكنش ناشر تاريخ تحديث للسعر، فمفيش طريقة نقيس بيها قِدَمه. '
              + 'تستاهل مراجعة برضه.</p>'
              + '<div class="alist">' + noD.map(row).join('') + '</div></div>'
            : '')
        + '<p class="hint">التاريخ المكتوب هو تاريخ آخر تحديث للسعر عند المصدر، مش تاريخ قراءتنا. '
        + 'الملف بيتولد مع كل بناء من ملفات الموبايلات، والعداد بيتحسب في المتصفح فبيكبر لوحده.</p>';
    });
  }

  /* ---------------- فتح موبايل / جهاز جديد ---------------- */
  async function loadPhone(slug) {
    S.loading = true; S.err = ''; S.ok = null;
    app.innerHTML = '<div class="aload">بنفتح ' + esc(slug) + '…</div>';
    try {
      var r = await readPhone(slug);
      S.draft = r.obj; S.orig = JSON.parse(r.raw); S.rawPhone = r.raw; S.isNew = false;
      S.photoUrl = S.photos[slug] || ''; S.origPhotoUrl = S.photoUrl; S.file = null;
      S.loading = false;
      render();
    } catch (e) {
      S.loading = false; S.err = e.message;
      app.innerHTML = '<div class="ahead"><a class="back" href="#/">← رجوع</a></div><div class="anote bad">' + esc(e.message) + '</div>';
    }
  }

  function startNew() {
    S.isNew = true; S.err = ''; S.ok = null; S.file = null; S.slugTouched = false;
    S.photoUrl = ''; S.origPhotoUrl = '';
    S.rawPhone = '';
    S.draft = {
      slug: '', name: '', url: '', brand: '', brand_key: '', announced: today(), announced_raw: '',
      status: 'متاح للبيع', screen_type: '', screen_inch: null, chipset_short: '',
      ram_gb: null, storage_gb: null, main_cam_mp: null, selfie_mp: null,
      battery_mah: null, charge_w: null, weight: '', fiveg: false, gens: [],
      price_egp: [], price_egp_min: null, price_other: [], price_updated: '',
      read_date: today(), sections: [], empty_fields: [], summary: '', edited_at: today(),
      coming: false, badge: '', price_note: '', price_unknown: false,
      announcement_url: '', announcement_source: '',
      rumor_updated: '', rumor_line: '', sources: [], on_sale: '', price_usd: null,
      variants: [{ ram: null, storage: null, price: null, currency: 'جنية' }]
    };
    S.orig = JSON.parse(JSON.stringify(S.draft));
    render();
  }

  /* ---------------- شاشة التعديل ---------------- */
  var SPECS = [
    ['screen_type', 'نوع الشاشة', 'text'],
    ['screen_inch', 'المقاس (بوصة)', 'number'],
    ['chipset_short', 'المعالج', 'text'],
    ['ram_gb', 'الرام (جيجا)', 'number'],
    ['storage_gb', 'التخزين (جيجا)', 'number'],
    ['main_cam_mp', 'كاميرا خلفية (م.ب)', 'number'],
    ['selfie_mp', 'كاميرا أمامية (م.ب)', 'number'],
    ['battery_mah', 'البطارية (مللي)', 'number'],
    ['charge_w', 'الشحن (واط)', 'number'],
    ['weight', 'الوزن', 'text'],
    ['price_updated', 'تاريخ السعر عند المصدر', 'text', 'يوم-شهر-سنة']
  ];

  function fld(label, path, val, type, hint, cls) {
    var t = type || 'text';
    return '<label class="fl' + (cls ? ' ' + cls : '') + '"><span>' + esc(label) + '</span>'
      + '<input type="' + t + '" data-path="' + esc(path) + '" value="' + esc(val == null ? '' : val) + '"'
      + (t === 'number' ? ' inputmode="decimal" step="any" dir="ltr"' : ' dir="auto"')
      + ' autocomplete="off">'
      + (hint ? '<i class="hh">' + esc(hint) + '</i>' : '') + '</label>';
  }

  function variantRow(v, i, n) {
    return '<div class="vrow" data-i="' + i + '">'
      + '<div class="vrowh"><b>نسخة ' + (i + 1) + '</b><button type="button" class="del" data-delv="' + i + '">امسح</button></div>'
      + '<div class="vgrid">'
      + fld('تخزين (جيجا)', 'variants.' + i + '.storage', v.storage, 'number')
      + fld('رام (جيجا)', 'variants.' + i + '.ram', v.ram, 'number')
      + fld('السعر', 'variants.' + i + '.price', v.price, 'number')
      + '<label class="fl"><span>العملة</span><select data-path="variants.' + i + '.currency">'
      + CUR.map(function (c) { return '<option' + ((v.currency || '') === c ? ' selected' : '') + '>' + c + '</option>'; }).join('')
      + '<option value=""' + (!v.currency ? ' selected' : '') + '>—</option></select></label>'
      + '</div></div>';
  }

  /* مصادر التسريبات: اسم + لينك + تاريخ، بتظهر على صفحة الموبايل */
  function srcRows(list) {
    if (!list.length) return '<p class="hint">مفيش مصادر لسه. ضيف مصدر واحد على الأقل — مفيش تسريب من غير مصدر.</p>';
    return list.map(function (x, i) {
      return '<div class="srow"><input class="sl" dir="ltr" data-src="' + i + '.name" value="' + esc(x.name || '') + '" placeholder="اسم المصدر" aria-label="اسم المصدر">'
        + '<input class="sv" dir="ltr" data-src="' + i + '.url" value="' + esc(x.url || '') + '" placeholder="https://…" aria-label="لينك المصدر">'
        + '<input class="sd" dir="auto" data-src="' + i + '.date" value="' + esc(x.date || '') + '" placeholder="التاريخ" aria-label="تاريخ المصدر">'
        + '<button type="button" class="del" data-delsrc="' + i + '">✕</button></div>';
    }).join('');
  }

  function sectionsBlock(sections) {
    if (!sections.length) return '<p class="hint">مفيش جدول مواصفات كامل للجهاز ده. تقدر تضيفه من هنا لو حبيت.</p>';
    return sections.map(function (s, si) {
      return '<div class="sblock2"><div class="sblockh"><b>' + esc(s.name) + '</b>'
        + '<button type="button" class="del" data-dels="' + si + '">امسح القسم</button></div>'
        + (s.fields || []).map(function (f, fi) {
          /* سطر «التوفر» في «نبذة» بيتزامن مع خانة التوفر الأساسية، فمش بنعرضه هنا عشان مفيش قيمتين مختلفتين */
          if (String(s.name || '').trim() === 'نبذة' && String(f.label || '').trim() === 'التوفر') return '';
          return '<div class="srow">'
            + '<input class="sl" dir="auto" data-path="sections.' + si + '.fields.' + fi + '.label" value="' + esc(f.label) + '" placeholder="الاسم" aria-label="اسم الخانة">'
            + '<input class="sv" dir="auto" data-path="sections.' + si + '.fields.' + fi + '.value" value="' + esc(f.value) + '" placeholder="القيمة" aria-label="القيمة">'
            + '<button type="button" class="del" data-delf="' + si + '.' + fi + '">✕</button>'
            + '</div>';
        }).join('')
        + '<button type="button" class="addrow" data-addf="' + si + '">+ سطر في ' + esc(s.name) + '</button>'
        + '</div>';
    }).join('');
  }

  function renderEdit() {
    var d = S.draft;
    var photo = S.file ? S.file.url : sitePath(S.photoUrl);
    var note = '';
    if (S.err) note = '<div class="anote bad">' + esc(S.err) + '</div>';
    if (S.ok) note += '<div class="anote good">اتحفظ <b>' + esc(d.name || d.slug) + '</b> ونزل على GitHub — الكوميت <a href="https://github.com/' + OWNER + '/' + REPO + '/commit/' + esc(S.ok) + '" target="_blank" rel="noopener">' + esc(S.ok.slice(0, 7)) + '</a>. الموقع بيتحدث خلال دقيقة–دقيقتين، وبعدها اعمل refresh لصفحة الموبايل.</div>';

    app.innerHTML =
      '<div class="ahead">'
        + '<a class="back" href="#/">← كل الموبايلات</a>'
        + '<h1>' + (S.isNew ? 'جهاز جديد' : esc(d.name || d.slug)) + '</h1>'
        + (S.isNew ? '<p class="lead">اكتب الأساسيات والسعر. لو مفيش صورة، بيتحط شكل افتراضي وتقدر ترفع صورة بعدين.</p>'
                   : '<p class="lead"><code>' + esc(d.slug) + '</code> · <a href="../phone.html?p=' + encodeURIComponent(d.slug) + '" target="_blank" rel="noopener">افتح صفحته على الموقع ↗</a></p>')
      + '</div>'
      + note
      + '<form id="frm" novalidate>'

      + '<section class="acard"><h2>الأساسيات</h2><div class="fgrid">'
        + fld('اسم الموبايل', 'name', d.name, 'text', '', 'full')
        + fld('الماركة', 'brand', d.brand)
        + fld('تاريخ الإعلان', 'announced', d.announced, 'date')
        + '<label class="fl"><span>التوفر</span><input data-path="status" list="stlist" value="' + esc(d.status || '') + '"><i class="hh">ده اللي بيظهر في الهيدر وفي جدول المواصفات</i><datalist id="stlist">'
          + STATUS.map(function (s) { return '<option>' + s + '</option>'; }).join('') + '</datalist></label>'
        + '<label class="fl"><span>السكشن</span><select id="secl">'
          + '<option value="normal"' + (!d.coming ? ' selected' : '') + '>عادي — موبايل نزل</option>'
          + '<option value="coming"' + (d.coming ? ' selected' : '') + '>قادم — غير معلن رسميًا</option>'
          + '</select><i class="hh">«قادم» بيشيله من قوايم الأسعار والترتيب وبيحطه في سكشن لوحده</i></label>'
      + '</div>'
      + (d.coming ? '<div class="fgrid">'
          + fld('البادج اللي بيظهر', 'badge', d.badge || 'غير معلن رسميًا', 'text', 'بيظهر على الكارت وصفحة الموبايل')
          + fld('آخر تحديث للتسريبات', 'rumor_updated', d.rumor_updated || today(), 'date')
          + fld('سطر التسريبات المختصر', 'rumor_line', d.rumor_line || '', 'text', 'ده اللي بيظهر تحت الاسم في الكارت', 'full')
        + '</div>' : '')
      + (S.isNew ? fld('الرابط في الموقع (إنجليزي وحروف صغيرة)', 'slug', d.slug, 'text', 'مثال: xiaomi-redmi-note-15', 'full ltr') : '')
      + fld('رابط صفحة المصدر', 'url', d.url, 'text', '', 'full ltr')
      + fld('لينك إعلان الشركة الرسمي', 'announcement_url', d.announcement_url, 'text', 'بيظهر على صفحة الموبايل بعد ما ينزل — مثال: صفحة الخبر في news.samsung.com', 'full ltr')
      + fld('اسم المصدر الرسمي', 'announcement_source', d.announcement_source, 'text', 'مثال: Samsung Newsroom')
      + '<label class="fl full"><span>الوصف في سطر</span><textarea data-path="summary" rows="2">' + esc(d.summary || '') + '</textarea></label>'
      + '<label class="chk"><input type="checkbox" data-path="fiveg"' + (d.fiveg ? ' checked' : '') + '> بيدعم 5G</label>'
      + '</section>'

      + '<section class="acard"><h2>الأسعار</h2><p class="hint">سيب السعر فاضي لو المصدر مش ناشر سعر. أقل سعر بالجنية هو اللي بيظهر في الكارت والفلترة.</p>'
      + '<div id="vars">' + (d.variants || []).map(function (v, i) { return variantRow(v, i, (d.variants || []).length); }).join('') + '</div>'
      + '<button type="button" class="addrow" id="addv">+ نسخة تخزين / رام</button>'
      + '<label class="chk"><input type="checkbox" id="punk"' + (d.price_unknown ? ' checked' : '') + '> السعر «غير معروف» — بيتكتب النص ده بدل أي رقم</label>'
      + '</section>'
      + (d.coming ? '<section class="acard"><h2>مصادر التسريبات</h2>'
          + '<p class="hint">كل مصدر باسمه ولينكه وتاريخه. اللينك ده اللي بيتفتح من صفحة الموبايل، ومفيش صفحة «قادم» من غير مصدر مكتوب.</p>'
          + '<div id="srcs">' + srcRows(d.sources || []) + '</div>'
          + '<button type="button" class="addrow" id="addsrc">+ مصدر</button></section>' : '')

      + '<section class="acard"><h2>المواصفات المختصرة</h2><div class="fgrid">'
      + SPECS.map(function (f) { return fld(f[1], f[0], d[f[0]], f[2], f[3]); }).join('')
      + '</div></section>'

      + '<details class="acard"><summary><h2>المواصفات الكاملة <i>' + (d.sections || []).length + ' قسم</i></h2></summary>'
      + '<p class="hint">دي الخانات اللي بتتعرض في جدول المواصفات في صفحة الموبايل. عدّل القيمة أو امسح سطر، وتقدر تضيف قسم جديد.</p>'
      + '<div id="secs">' + sectionsBlock(d.sections || []) + '</div>'
      + '<div class="fgrid"><input id="newsec" placeholder="اسم قسم جديد" aria-label="اسم قسم جديد"><button type="button" class="addrow" id="addsec">+ قسم</button></div>'
      + '</details>'

      + '<section class="acard"><h2>الصورة</h2><div class="imgrow">'
        + '<div class="thumb' + (S.file ? (S.thumbLight ? ' on-light' : ' on-dark') : '') + '">' + (photo ? '<img src="' + esc(photo) + '" alt="">' : '<span>مفيش صورة</span>') + '</div>'
        + '<div class="imgctl">'
          + '<label class="upl">ارفع صورة من جهازك<input type="file" accept="image/*" id="file" hidden></label>'
          + '<label class="abg"><input type="checkbox" id="autobg"' + (S.autoBg ? ' checked' : '') + '> <span>شيل الخلفية أوتوماتيك</span></label>'
          + '<p class="abhint">بنشيل الخلفية البيضا أو المتدرجة ونسيب الموبايل لوحده. لو النتيجة مش عاجباك اقفل الخيار وارفع PNG شفاف جاهز.</p>'
          + (S.cutting ? '<p class="abhint busy">بشيل الخلفية…</p>' : '')
          + (S.cutNote ? '<p class="abhint ok">' + esc(S.cutNote) + '</p>' : '')
          + '<input id="photourl" dir="ltr" placeholder="أو حط رابط صورة" value="' + esc(S.file ? '' : S.photoUrl) + '" aria-label="رابط الصورة">'
          + (photo ? '<div class="imgbtns">'
            + (S.file ? '<button type="button" class="del" id="thumbbg">' + (S.thumbLight ? 'شوفها على غامق' : 'شوفها على فاتح') + '</button>' : '')
            + '<button type="button" class="del" id="delphoto">شيل الصورة</button>'
          + '</div>' : '')
        + '</div></div></section>'

      + '</form>'

      + '<div class="asave"><div class="wrap2">'
        + '<button class="btn" id="save">' + (S.isNew ? 'انشر الجهاز' : 'حفظ ونشر') + '</button>'
        + '<a class="btn ghost" href="#/">إلغاء</a>'
        + '<span class="sstat" id="sstat">' + (S.busy ? 'بنحفظ…' : '') + '</span>'
      + '</div></div>';

    bindEdit();
  }

  function bindEdit() {
    var frm = $('frm');
    frm.addEventListener('input', function (e) {
      var p = e.target.getAttribute && e.target.getAttribute('data-path');
      if (!p) return;
      var v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
      if (e.target.type === 'number') v = v === '' ? null : Number(v);
      if (p === 'slug') v = D.slugify(v);
      setPath(S.draft, p, v);
      if (p === 'name' && S.isNew && !S.slugTouched) {
        S.draft.slug = D.slugify(v);
        var el = frm.querySelector('[data-path="slug"]');
        if (el) el.value = S.draft.slug;
      }
      if (p === 'slug') S.slugTouched = true;
    });

    $('addv').onclick = function () {
      S.draft.variants = S.draft.variants || [];
      S.draft.variants.push({ ram: null, storage: null, price: null, currency: 'جنية' });
      repaintVars();
    };
    $('vars').addEventListener('click', function (e) {
      var i = e.target.getAttribute && e.target.getAttribute('data-delv');
      if (i == null) return;
      S.draft.variants.splice(Number(i), 1);
      repaintVars();
    });

    $('addsec').onclick = function () {
      var n = ($('newsec').value || '').trim();
      if (!n) return;
      S.draft.sections = S.draft.sections || [];
      S.draft.sections.push({ name: n, fields: [] });
      $('newsec').value = '';
      repaintSecs();
    };
    $('secs').addEventListener('click', function (e) {
      var t = e.target;
      if (t.getAttribute('data-addf') != null) {
        var si = Number(t.getAttribute('data-addf'));
        (S.draft.sections[si].fields = S.draft.sections[si].fields || []).push({ label: '', value: '' });
        return repaintSecs();
      }
      if (t.getAttribute('data-dels') != null) {
        S.draft.sections.splice(Number(t.getAttribute('data-dels')), 1);
        return repaintSecs();
      }
      var df = t.getAttribute('data-delf');
      if (df != null) {
        var p = df.split('.');
        S.draft.sections[Number(p[0])].fields.splice(Number(p[1]), 1);
        return repaintSecs();
      }
    });

    var secl = $('secl');
    if (secl) secl.onchange = function () {
      var c = secl.value === 'coming';
      S.draft.coming = c;
      if (c) {
        S.draft.badge = S.draft.badge || 'غير معلن رسميًا';
        S.draft.price_note = 'السعر غير معروف';
        S.draft.price_unknown = true;
        S.draft.rumor_updated = S.draft.rumor_updated || today();
        if (!S.draft.status || String(S.draft.status).indexOf('قادم') < 0) S.draft.status = 'قادم — غير معلن رسميًا';
      } else {
        /* الموبايل نزل: بنشيل «السعر غير معروف» بس. البادج ومصادر التسريبات وتاريخ التسريبات
           بيفضلوا في السجل زي ما هما (مفيش داتا بتضيع)، والصفحة مش بتعرضهم خلاص لأنها مش «قادم». */
        S.draft.price_note = '';
        S.draft.price_unknown = false;
        if (String(S.draft.img || '').indexOf('img/coming/') === 0) S.draft.img = 'img/photos/placeholder.svg';
        if (String(S.draft.status || '').indexOf('قادم') >= 0) S.draft.status = 'متاح للبيع';
      }
      renderEdit();
    };
    var punk = $('punk');
    if (punk) punk.onchange = function () {
      S.draft.price_unknown = punk.checked;
      if (punk.checked) S.draft.price_note = 'السعر غير معروف';
    };
    if ($('addsrc')) $('addsrc').onclick = function () {
      S.draft.sources = S.draft.sources || [];
      S.draft.sources.push({ name: '', url: '', date: '', title: '' });
      repaintSrcs();
    };
    if ($('srcs')) {
      $('srcs').addEventListener('input', function (e) {
        var k = e.target.getAttribute && e.target.getAttribute('data-src');
        if (!k) return;
        var q = k.split('.'), i = Number(q[0]);
        S.draft.sources = S.draft.sources || [];
        if (!S.draft.sources[i]) return;
        S.draft.sources[i][q[1]] = e.target.value;
      });
      $('srcs').addEventListener('click', function (e) {
        var i = e.target.getAttribute && e.target.getAttribute('data-delsrc');
        if (i == null) return;
        S.draft.sources.splice(Number(i), 1);
        repaintSrcs();
      });
    }

    $('file').onchange = function (e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      if (f.size > 4 * 1024 * 1024) { alert('الصورة كبيرة. خليها أقل من 4 ميجا.'); e.target.value = ''; return; }
      var rd = new FileReader();
      rd.onload = function () {
        var url = String(rd.result);
        var b64 = url.slice(url.indexOf(',') + 1);
        var ext = /png/.test(f.type) ? 'png' : /webp/.test(f.type) ? 'webp' : /gif/.test(f.type) ? 'gif' : 'jpg';
        var bin = atob(b64), bytes = new Uint8Array(bin.length);
        for (var k = 0; k < bin.length; k++) bytes[k] = bin.charCodeAt(k);
        S.fileRaw = { url: url, b64: b64, ext: ext, name: f.name, bytes: bytes };
        if (S.autoBg && ext !== 'gif' && window.BGCut) applyCut();
        else { S.file = S.fileRaw; S.cutNote = ''; renderEdit(); }
      };
      rd.readAsDataURL(f);
    };
    if ($('autobg')) $('autobg').onchange = function (e) {
      S.autoBg = e.target.checked;
      try { localStorage.setItem('phones-autobg', S.autoBg ? '1' : '0'); } catch (er) {}
      if (!S.fileRaw) { renderEdit(); return; }
      if (S.autoBg && window.BGCut) applyCut();
      else { S.file = S.fileRaw; S.cutNote = 'الصورة زي ما هي، من غير شيل خلفية.'; renderEdit(); }
    };
    if ($('thumbbg')) $('thumbbg').onclick = function () { S.thumbLight = !S.thumbLight; renderEdit(); };
    $('photourl').oninput = function (e) { S.photoUrl = e.target.value.trim(); S.file = null; };
    if ($('delphoto')) $('delphoto').onclick = function () { S.photoUrl = ''; S.file = null; renderEdit(); };
    $('save').onclick = function (e) { e.preventDefault(); save(); };
    frm.addEventListener('submit', function (e) { e.preventDefault(); save(); });
  }

  function kb(n) { return (n >= 1024 ? Math.round(n / 1024) + ' ك.ب' : n + ' بايت'); }

  /* شيل الخلفية من الصورة اللي اختارها، والنتيجة بتبقى هي اللي بتترفع */
  function applyCut() {
    var raw = S.fileRaw;
    if (!raw || !window.BGCut) { S.file = raw; renderEdit(); return; }
    S.cutting = true; S.cutNote = ''; S.file = null;
    renderEdit();
    window.BGCut.process(raw.url, { maxSide: 900, side: 420 }).then(function (r) {
      S.cutting = false;
      if (!r || !r.ok) {
        S.file = raw;
        S.cutNote = 'مقدرناش نفصل الخلفية من الصورة دي، فرفعناها زي ما هي.';
        renderEdit();
        return;
      }
      if (r.already) {
        S.file = raw;
        S.cutNote = 'الصورة شفافة أصلاً — رفعناها زي ما هي (' + kb(raw.bytes.length) + ').';
        renderEdit();
        return;
      }
      var b64 = String(r.dataUrl);
      b64 = b64.slice(b64.indexOf(',') + 1);
      var bin = atob(b64), bytes = new Uint8Array(bin.length);
      for (var k = 0; k < bin.length; k++) bytes[k] = bin.charCodeAt(k);
      S.file = { url: r.dataUrl, b64: b64, ext: 'webp', name: String(raw.name || 'photo').replace(/\.[^.]+$/, '') + '.webp', bytes: bytes };
      S.cutNote = 'اتشالت الخلفية أوتوماتيك في ' + (r.ms / 1000).toFixed(1) + ' ثانية · ' + kb(r.size);
      renderEdit();
    }).catch(function () {
      S.cutting = false; S.file = raw;
      S.cutNote = 'حصلت مشكلة وإحنا بنشيل الخلفية، فرفعنا الأصل.';
      renderEdit();
    });
  }

  function repaintVars() {    var d = S.draft;
    $('vars').innerHTML = (d.variants || []).map(function (v, i) { return variantRow(v, i, (d.variants || []).length); }).join('');
  }
  function repaintSecs() {
    $('secs').innerHTML = sectionsBlock(S.draft.sections || []);
  }
  function repaintSrcs() {
    var h = $('srcs');
    if (h) h.innerHTML = srcRows(S.draft.sources || []);
  }


  /* أسعار المصدر لازم تفضل متظبطة مع نسخ التخزين، وإلا صفحة المقارنة هتفضل تعرض السعر القديم.
     بنعيد بناء قايمة الأسعار المصرية من النسخ، والأسعار بره مصر بنسيبها زي ما المصدر نشرها. */
  function pickPrice(list, amount, c) {
    for (var k = 0; k < list.length; k++) if (Number(list[k].amount) === Number(amount) && list[k].currency === c) return list[k];
    return null;
  }

  /* خانة «التوفر» الأساسية هي المصدر الوحيد: بنزامن معاها سطر «التوفر» في قسم «نبذة» */
  function syncStatus(d) {
    var st = String(d.status == null ? '' : d.status).trim();
    if (!st) return;
    (d.sections || []).forEach(function (s) {
      if (String(s.name || '').trim() !== 'نبذة') return;
      (s.fields || []).forEach(function (f) {
        if (String(f.label || '').trim() === 'التوفر') f.value = st;
      });
    });
  }

  function syncPrices(d) {
    var vs = d.variants || [], i, v, c;
    var curEgp = [], oldEgp = d.price_egp || [];
    for (i = 0; i < vs.length; i++) if (vs[i].price != null && EGP.indexOf(vs[i].currency || 'جنية') >= 0) curEgp.push(vs[i].price);
    var wasEgp = oldEgp.map(function (e) { return e.amount; });
    if (curEgp.slice().sort().join(',') !== wasEgp.slice().sort().join(',')) {
      var egp = [];
      for (i = 0; i < vs.length; i++) {
        v = vs[i];
        if (v.price == null) continue;
        c = v.currency || 'جنية';
        if (EGP.indexOf(c) < 0) continue;
        var found = pickPrice(oldEgp, v.price, c);
        egp.push({
          variant: found ? found.variant : (label(v) || 'النسخة'),
          amount: v.price, currency: c,
          text: found ? found.text : 'سعر محدّث من إدارة الموقع: ' + v.price + ' ' + c
        });
      }
      d.price_egp = egp;
    }
    var other = (d.price_other || []).slice();
    for (i = 0; i < vs.length; i++) {
      v = vs[i];
      if (v.price == null) continue;
      c = v.currency || 'جنية';
      if (EGP.indexOf(c) >= 0) continue;
      if (!pickPrice(other, v.price, c)) {
        other.push({ variant: label(v) || 'النسخة', amount: v.price, currency: c, text: 'سعر محدّث من إدارة الموقع: ' + v.price + ' ' + c });
      }
    }
    d.price_other = other;
    var pr = D.egpPrices(d);
    d.price_egp_min = pr.length ? pr[0] : null;
  }

  /* بصمة قصيرة من بايتات الصورة: بندخلها في اسم الملف عشان كل صورة جديدة يبقى ليها
     رابط جديد. من غير كده المتصفح بيفضل يعرض الصورة القديمة من الكاش (GitHub Pages
     بيبعت max-age=600) ويبان إن الرفع مرجعش. */
  async function imgHash(bytes) {
    try {
      var d = await crypto.subtle.digest('SHA-256', bytes);
      var h = '';
      var u = new Uint8Array(d);
      for (var i = 0; i < 6; i++) h += ('0' + u[i].toString(16)).slice(-2);
      return h;
    } catch (e) {
      var x = 2166136261;
      for (var j = 0; j < bytes.length; j++) { x ^= bytes[j]; x = (x * 16777619) >>> 0; }
      return x.toString(16);
    }
  }

  /* ---------------- الحفظ ---------------- */
  function validate() {
    var d = S.draft;
    if (!String(d.name || '').trim()) return 'اسم الموبايل مطلوب.';
    if (!String(d.brand || '').trim()) return 'الماركة مطلوبة.';
    if (!d.coming && !/^\d{4}-\d{2}-\d{2}$/.test(String(d.announced || ''))) return 'تاريخ الإعلان لازم يكون بصيغة سنة-شهر-يوم.';
    if (d.coming) {
      if (!String(d.badge || '').trim()) return 'الموبايل في «قادم» لازم يكون ليه بادج (مثال: غير معلن رسميًا).';
      if (!(d.sources || []).some(function (x) { return String(x.url || '').trim(); })) return 'ضيف مصدر واحد على الأقل للتسريب، بلينكه.';
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(d.rumor_updated || ''))) return 'تاريخ آخر تحديث للتسريبات لازم يكون سنة-شهر-يوم.';
    }
    if (S.isNew) {
      d.slug = D.slugify(d.slug || d.name);
      if (!d.slug) return 'الرابط (slug) مطلوب — حروف إنجليزية صغيرة وأرقام وشرطات.';
      if (S.idx.some(function (p) { return p.slug === d.slug; })) return 'الرابط ده مستخدم لموبايل تاني. غيّره.';
    }
    var vs = d.variants || [];
    for (var i = 0; i < vs.length; i++) {
      if (vs[i].price != null && !(Number(vs[i].price) > 0)) return 'سعر النسخة ' + (i + 1) + ' مش صح.';
      if (vs[i].storage != null && !(Number(vs[i].storage) > 0)) return 'تخزين النسخة ' + (i + 1) + ' مش صح.';
    }
    return '';
  }

  function changes(o, n) {
    var out = [], i;
    if (!o) return out;
    if (o.name !== n.name) out.push('الاسم: ' + o.name + ' ← ' + n.name);
    if (o.brand !== n.brand) out.push('الماركة: ' + o.brand + ' ← ' + n.brand);
    if (o.announced !== n.announced) out.push('تاريخ الإعلان: ' + o.announced + ' ← ' + n.announced);
    if ((o.status || '') !== (n.status || '')) out.push('التوفر: ' + (o.status || '—') + ' ← ' + (n.status || '—'));
    var ov = o.variants || [], nv = n.variants || [], mx = Math.max(ov.length, nv.length);
    for (i = 0; i < mx; i++) {
      var a = ov[i] || {}, b = nv[i] || {};
      if (a.price !== b.price || a.currency !== b.currency) {
        out.push('سعر ' + (label(b) || label(a) || ('نسخة ' + (i + 1))) + ': ' + money(a.price) + ' ← ' + money(b.price) + (b.currency ? ' ' + b.currency : ''));
      } else if (a.storage !== b.storage || a.ram !== b.ram) {
        out.push('نسخة ' + (i + 1) + ': ' + (label(a) || '—') + ' ← ' + (label(b) || '—'));
      }
    }
    if (ov.length !== nv.length) out.push('عدد النسخ: ' + ov.length + ' ← ' + nv.length);
    SPECS.forEach(function (f) {
      if (String(o[f[0]] == null ? '' : o[f[0]]) !== String(n[f[0]] == null ? '' : n[f[0]])) {
        out.push(f[1] + ': ' + (o[f[0]] == null || o[f[0]] === '' ? '—' : o[f[0]]) + ' ← ' + (n[f[0]] == null || n[f[0]] === '' ? '—' : n[f[0]]));
      }
    });
    if (!!o.fiveg !== !!n.fiveg) out.push('5G: ' + (o.fiveg ? 'أيوه' : 'لأ') + ' ← ' + (n.fiveg ? 'أيوه' : 'لأ'));
    if ((o.summary || '') !== (n.summary || '')) out.push('الوصف في سطر اتعدل');
    if (JSON.stringify(o.sections || []) !== JSON.stringify(n.sections || [])) out.push('جدول المواصفات الكاملة اتعدل');
    if ((o.url || '') !== (n.url || '')) out.push('رابط المصدر اتعدل');
    if (!!o.coming !== !!n.coming) out.push('السكشن: ' + (o.coming ? 'قادم' : 'عادي') + ' ← ' + (n.coming ? 'قادم' : 'عادي'));
    if (!!o.price_unknown !== !!n.price_unknown) out.push('السعر غير معروف: ' + (n.price_unknown ? 'أيوه' : 'لأ'));
    if ((o.badge || '') !== (n.badge || '')) out.push('البادج: ' + (o.badge || '—') + ' ← ' + (n.badge || '—'));
    if (JSON.stringify(o.sources || []) !== JSON.stringify(n.sources || [])) out.push('مصادر التسريبات اتعدلت');
    if ((o.announcement_url || '') !== (n.announcement_url || '')) out.push('لينك إعلان الشركة اتعدل');
    if ((o.announcement_source || '') !== (n.announcement_source || '')) out.push('اسم المصدر الرسمي اتعدل');
    return out;
  }

  async function save() {
    if (S.busy) return;
    var err = validate();
    if (err) { S.err = err; S.ok = null; renderEdit(); return; }

    var d = S.draft;
    (d.variants || []).forEach(function (v) { if (v.price != null && !v.currency) v.currency = 'جنية'; });
    var photoVal;
    if (S.file) {
      photoVal = 'img/photos/' + d.slug + '-' + (await imgHash(S.file.bytes)) + '.' + S.file.ext;
    } else {
      photoVal = S.photoUrl || '';
    }
    if (S.isNew && !photoVal) photoVal = 'img/photos/placeholder.svg';   /* جهاز جديد من غير صورة: شكل افتراضي بدل صورة مكسورة */
    var photoChanged = photoVal !== (S.origPhotoUrl || '');
    var lines = changes(S.isNew ? null : S.orig, d);
    if (!S.isNew && !lines.length && !photoChanged) {
      S.err = 'مفيش أي تغييرات عشان تتحفظ.';
      S.ok = null;
      renderEdit();
      return;
    }

    S.busy = true; S.err = ''; S.ok = null;
    var st = $('sstat'); if (st) st.textContent = 'بنحفظ على GitHub…';
    var btn = $('save'); if (btn) btn.disabled = true;
    try {
      syncPrices(d);
      syncStatus(d);
      d.edited_at = today();
      if (S.isNew) d.read_date = today();
      if (d.coming) {
        /* موبايل «قادم»: بادج + سعر غير معروف + تاريخ تحديث التسريبات، ومفيش سعر مصري */
        d.badge = String(d.badge || 'غير معلن رسميًا').trim();
        d.price_note = 'السعر غير معروف';
        d.price_unknown = true;
        d.rumor_updated = d.rumor_updated || today();
        d.price_egp_min = null;
        d.announced = d.announced || '';
      }

      var files = [];
      files.push({ path: 'data/phones/' + d.slug + '.json', content: D.dumpJson(d, S.rawPhone || null, false) });
      var entry = D.indexEntry(d);
      var idxRaw = D.patchIndex(S.rawIdx, entry);
      if (idxRaw && idxRaw !== S.rawIdx) files.push({ path: 'data/index.json', content: idxRaw });

      var photos = Object.assign({}, S.photos);
      if (photoChanged) {
        if (photoVal) photos[d.slug] = photoVal; else delete photos[d.slug];
        files.push({ path: 'data/photos.json', content: JSON.stringify(photos, null, 2) + '\n' });
      }
      if (S.file) files.push({ path: photoVal, content: S.file.b64, b64: true });

      /* الملف القديم بتاع نفس الموبايل بنمسحه لو محدش تاني بيستخدمه */
      var oldLocal = String(S.origPhotoUrl || '').split('?')[0];
      if (photoChanged && oldLocal && oldLocal !== photoVal && oldLocal.indexOf('img/photos/') === 0
          && oldLocal.indexOf('placeholder') < 0) {
        var usedElsewhere = Object.keys(photos).some(function (k) {
          return k !== d.slug && String(photos[k]).split('?')[0] === oldLocal;
        });
        if (!usedElsewhere) files.push({ path: oldLocal, del: true });
      }

      if (photoChanged && !S.isNew) lines.push(photoVal ? 'الصورة اتغيرت' : 'الصورة اتشالت');
      var msg = (S.isNew ? 'إضافة جهاز من لوحة الإدارة: ' : 'لوحة الإدارة: ') + d.name
        + (lines.length ? '\n\n- ' + lines.join('\n- ') : '');

      var sha = await commit(files, msg);

      S.rawIdx = idxRaw || S.rawIdx;
      S.photos = photos;
      var at = -1;
      for (var i = 0; i < S.idx.length; i++) if (S.idx[i].slug === d.slug) { at = i; break; }
      if (at >= 0) S.idx[at] = Object.assign({ fam: S.idx[at].fam }, entry);
      else S.idx.push(entry);
      S.orig = JSON.parse(JSON.stringify(d));
      S.rawPhone = files[0].content;
      S.origPhotoUrl = photoVal;
      S.photoUrl = photoVal;
      S.file = null;
      S.isNew = false;
      S.ok = sha;
      S.busy = false;
      try { history.replaceState(null, '', '#/p/' + encodeURIComponent(d.slug)); } catch (e) {}
      renderEdit();
    } catch (e) {
      S.busy = false;
      S.err = e.message;
      renderEdit();
    }
  }

  /* ---------------- بدء التشغيل ---------------- */
  /* لوحة الاستفتاء (poll.js) بتستخدم نفس التوكن ونفس دالة الكوميت */
  S.OWNER = OWNER; S.REPO = REPO; S.BRANCH = BRANCH; S.api = api; S.commit = commit;

  function boot() {
    S.token = getToken();
    try { if (localStorage.getItem('phones-autobg') === '0') S.autoBg = false; } catch (e) {}
    loadSite().catch(function () {}).then(function () {
      if (!S.token) return render();
      verify().then(function () { render(); }).catch(function (e) {
        S.verified = false;
        S.err = e.message;
        if (e.status === 401) { S.token = ''; dropToken(); }
        render();
      });
    });
  }

  window.addEventListener('hashchange', function () { S.err = ''; render(); });
  if (!D) { app.innerHTML = '<div class="anote bad">ملف البيانات مش محمّل.</div>'; return; }
  boot();
})();

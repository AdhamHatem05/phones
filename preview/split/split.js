
(function(){
  function setHdr(){ var h = document.querySelector('.site-header'); if (h) document.documentElement.style.setProperty('--hdr', h.offsetHeight + 'px'); }
  setHdr(); window.addEventListener('resize', setHdr);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(setHdr);
})();
(function(){
  var side = document.getElementById('canvasSide');
  var wrap = document.getElementById('cimg');
  if (!wrap) return;
  var imgs = [document.getElementById('cimgA'), document.getElementById('cimgB')];
  var capName = document.getElementById('capName');
  var capPrice = document.getElementById('capPrice');
  var ph = document.getElementById('placeholder');
  var cur = 0, active = null, loaded = false;
  var isTouch = window.matchMedia('(hover:none)').matches;

  function norm(s){
    return (s||'').toLowerCase()
      .replace(/[\u064B-\u0652\u0670\u0640]/g,'')
      .replace(/[\u0623\u0625\u0622\u0671]/g,'\u0627').replace(/\u0649/g,'\u064a').replace(/\u0629/g,'\u0647')
      .replace(/\s+/g,' ').trim();
  }

  function show(row){
    var src = row.getAttribute('data-img');
    var name = row.getAttribute('data-name');
    var price = row.getAttribute('data-price');
    if (active) active.classList.remove('active');
    active = row; row.classList.add('active');
    if (!src) return;
    if (capName) capName.textContent = name;
    if (capPrice) capPrice.innerHTML = price || '';
    if (!loaded && side) side.classList.add('is-loading');
    var nxt = imgs[1-cur], prev = imgs[cur];
    function done(){
      nxt.classList.add('on'); prev.classList.remove('on'); cur = 1-cur; loaded = true;
      wrap.classList.add('visible');
      if (ph) ph.classList.add('hidden');
      if (side) side.classList.remove('is-loading');
    }
    nxt.onload = done;
    nxt.onerror = function(){ if (side) side.classList.remove('is-loading'); };
    nxt.src = src;
    if (nxt.complete && nxt.naturalWidth) { nxt.onload = null; done(); }
  }

  function bind(rows){
    rows.forEach(function(row){
      row.addEventListener('mouseenter', function(){ show(row); });
      row.addEventListener('focus', function(){ show(row); });
      if (isTouch && row.tagName === 'A') {
        row.addEventListener('click', function(e){
          if (!row.classList.contains('active')) { e.preventDefault(); show(row); }
        });
      }
    });
  }

  // ---------- الصفحة الرئيسية: صفوف الأقسام ----------
  var srows = [].slice.call(document.querySelectorAll('.srow'));
  bind(srows);
  if (srows.length) show(srows[0]);

  // الصورة بتتابع القسم اللي هو واقف عنده وانت بتعمل سكرول
  var scroller = document.querySelector('.scroll');
  if (scroller && srows.length) {
    var ticking = false;
    scroller.addEventListener('scroll', function(){
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function(){
        ticking = false;
        var secs = [].slice.call(scroller.querySelectorAll('.sec'));
        var scRect = scroller.getBoundingClientRect(), cur = null;
        secs.forEach(function(sec){
          if (sec.getBoundingClientRect().top - scRect.top <= 24) cur = sec;
        });
        if (!cur) return;
        var first = cur.querySelector('.srow');
        if (first && first !== active) show(first);
      });
    }, { passive: true });
  }

  // بحث الرئيسية: بيودّي على صفحة كل الموبايلات
  var hq = document.getElementById('homeQ');
  if (hq) {
    var go = function(){
      var v = hq.value.trim();
      location.href = 'all/' + (v ? ('?q=' + encodeURIComponent(v)) : '');
    };
    hq.addEventListener('keydown', function(e){ if (e.key === 'Enter') { e.preventDefault(); go(); } });
    var gb = document.getElementById('homeGo');
    if (gb) gb.addEventListener('click', go);
  }

  // ---------- صفحة كل الموبايلات: فلترة ----------
  var list = document.getElementById('list');
  if (!list) return;
  var rows = [].slice.call(list.querySelectorAll('.project-item'));
  var countEl = document.getElementById('count');
  var q = document.getElementById('q');
  var chips = document.getElementById('chips');
  var brand = '\u0627\u0644\u0643\u0644';
  var yearF = '', famF = '';
  var params = new URLSearchParams(location.search);

  function labelFor(){
    var parts = [];
    if (yearF) parts.push('سنة ' + yearF);
    if (famF) parts.push('عائلة ' + famF);
    return parts.join(' · ');
  }

  function renderActive(){
    var box = document.getElementById('activeF');
    if (!box) return;
    var parts = [];
    if (yearF) parts.push('سنة ' + yearF);
    if (famF) parts.push('موديل ' + famF);
    if (!parts.length) { box.innerHTML = ''; box.style.display = 'none'; return; }
    box.style.display = '';
    box.innerHTML = '<span>' + parts.join(' · ') + '</span><button type="button" id="clearF">امسح الفلتر ×</button>';
    box.querySelector('#clearF').addEventListener('click', function(){
      yearF = ''; famF = '';
      history.replaceState(null, '', location.pathname);
      renderActive(); apply();
    });
  }

  function emptyState(showIt, term){
    var ex = document.getElementById('emptyNote');
    if (!showIt) { if (ex) ex.remove(); return; }
    if (ex) return;
    var d = document.createElement('div');
    d.id = 'emptyNote'; d.className = 'empty';
    d.innerHTML = '<b>\u0645\u0641\u064a\u0634 \u0645\u0648\u0628\u0627\u064a\u0644 \u0628\u0627\u0644\u0627\u0633\u0645 \u062f\u0647</b>'
      + '<span>' + (term ? ('\u062f\u0648\u0631\u062a \u0639\u0644\u0649 \u00ab' + term + '\u00bb \u0648\u0645\u0641\u064a\u0634 \u0646\u062a\u064a\u062c\u0629') : '\u0627\u0644\u0641\u0644\u062a\u0631 \u062f\u0647 \u0645\u0641\u064a\u0647\u0648\u0634 \u0645\u0648\u0628\u0627\u064a\u0644\u0627\u062a') + '</span>'
      + '<button type="button" id="clearFilters">\u0627\u0645\u0633\u062d \u0627\u0644\u0628\u062d\u062b \u0648\u0627\u0644\u0641\u0644\u062a\u0631</button>';
    list.parentNode.insertBefore(d, list.nextSibling);
    d.querySelector('#clearFilters').addEventListener('click', function(){
      if (q) q.value = '';
      brand = '\u0627\u0644\u0643\u0644'; yearF = ''; famF = '';
      history.replaceState(null, '', location.pathname);
      if (chips) [].forEach.call(chips.querySelectorAll('button'), function(x,i){ x.classList.toggle('on', i === 0); });
      renderActive(); apply();
      if (q) q.focus();
    });
  }

  function apply(){
    var term = q ? q.value.trim() : '';
    var shown = 0, firstVisible = null;
    rows.forEach(function(row){
      var okBrand = (brand === '\u0627\u0644\u0643\u0644') || (row.getAttribute('data-brand') === brand);
      var okYear = !yearF || row.getAttribute('data-year') === yearF;
      var okFam = !famF || (row.getAttribute('data-fam') || '').split(' ').indexOf(famF) > -1;
      var okText = !term || norm(row.getAttribute('data-name') + ' ' + row.getAttribute('data-brand')).indexOf(norm(term)) > -1;
      var ok = okBrand && okYear && okFam && okText;
      row.style.display = ok ? '' : 'none';
      if (ok) { shown++; if (!firstVisible) firstVisible = row; }
    });
    emptyState(shown === 0, term);
    if (countEl) countEl.textContent = shown + ' \u0645\u0648\u0628\u0627\u064a\u0644';
    if (shown === 0 && active) {
      active.classList.remove('active'); active = null;
      wrap.classList.remove('visible');
      if (ph) ph.classList.remove('hidden');
      loaded = false;
      if (capName) capName.textContent = '';
      if (capPrice) capPrice.innerHTML = '';
    }
    if (firstVisible && (!active || active.style.display === 'none')) show(firstVisible);
  }

  bind(rows);
  if (q) {
    q.addEventListener('input', apply);
    if (params.get('q')) q.value = params.get('q');
  }
  if (chips) chips.addEventListener('click', function(e){
    var b = e.target.closest('button'); if (!b) return;
    [].forEach.call(chips.querySelectorAll('button'), function(x){ x.classList.remove('on'); });
    b.classList.add('on'); brand = b.getAttribute('data-brand') || '\u0627\u0644\u0643\u0644'; apply();
  });
  if (params.get('year')) yearF = params.get('year');
  if (params.get('fam')) famF = params.get('fam');
  renderActive();
  if (rows.length) apply();
})();

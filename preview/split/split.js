
(function(){
  var list = document.getElementById('list');
  if (!list) return;
  var wrap = document.getElementById('cimg');
  var imgs = [document.getElementById('cimgA'), document.getElementById('cimgB')];
  var capName = document.getElementById('capName');
  var capPrice = document.getElementById('capPrice');
  var ph = document.getElementById('placeholder');
  var phText = ph ? ph.querySelector('.placeholder-text') : null;
  var side = document.getElementById('canvasSide');
  var countEl = document.getElementById('count');
  var q = document.getElementById('q');
  var chips = document.getElementById('chips');
  var rows = [].slice.call(list.querySelectorAll('.project-item'));
  var cur = 0, activeRow = null, brand = '\u0627\u0644\u0643\u0644', loaded = false;
  var isTouch = window.matchMedia('(hover:none)').matches;
  var hint = document.getElementById('hint');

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
    if (activeRow) activeRow.classList.remove('active');
    activeRow = row; row.classList.add('active');
    if (!src) return;
    if (capName) capName.textContent = name;
    if (capPrice) capPrice.innerHTML = price;
    if (!loaded && side) side.classList.add('is-loading');
    var nxt = imgs[1-cur], prev = imgs[cur];
    function done(){
      nxt.classList.add('on'); prev.classList.remove('on');
      cur = 1-cur; loaded = true;
      wrap.classList.add('visible');
      if (ph) ph.classList.add('hidden');
      if (side) side.classList.remove('is-loading');
    }
    nxt.onload = done;
    nxt.onerror = function(){ if (side) side.classList.remove('is-loading'); };
    nxt.src = src;
    if (nxt.complete && nxt.naturalWidth) { nxt.onload = null; done(); }
  }

  function emptyState(showIt, term){
    var ex = document.getElementById('emptyNote');
    if (!showIt) { if (ex) ex.remove(); return; }
    if (ex) { ex.querySelector('span').textContent = term ? ('\u0645\u0641\u064a\u0634 \u0646\u062a\u064a\u062c\u0629 \u0644\u0640 \u00ab' + term + '\u00bb') : '\u0645\u0641\u064a\u0634 \u0646\u062a\u064a\u062c\u0629 \u0628\u0627\u0644\u0641\u0644\u062a\u0631 \u062f\u0647'; return; }
    var d = document.createElement('div');
    d.id = 'emptyNote'; d.className = 'empty';
    d.innerHTML = '<b>\u0645\u0641\u064a\u0634 \u0645\u0648\u0628\u0627\u064a\u0644 \u0628\u0627\u0644\u0627\u0633\u0645 \u062f\u0647</b>'
      + '<span>' + (term ? ('\u062f\u0648\u0631\u062a \u0639\u0644\u0649 \u00ab' + term + '\u00bb \u0648\u0645\u0641\u064a\u0634 \u0646\u062a\u064a\u062c\u0629') : '\u0627\u0644\u0641\u0644\u062a\u0631 \u062f\u0647 \u0645\u0641\u064a\u0647\u0648\u0634 \u0645\u0648\u0628\u0627\u064a\u0644\u0627\u062a') + '</span>'
      + '<button type="button" id="clearFilters">\u0627\u0645\u0633\u062d \u0627\u0644\u0628\u062d\u062b \u0648\u0627\u0644\u0641\u0644\u062a\u0631</button>';
    list.parentNode.insertBefore(d, list.nextSibling);
    d.querySelector('#clearFilters').addEventListener('click', function(){
      if (q) q.value = '';
      brand = '\u0627\u0644\u0643\u0644';
      if (chips) [].forEach.call(chips.querySelectorAll('button'), function(x,i){ x.classList.toggle('on', i === 0); });
      apply();
      if (q) q.focus();
    });
  }

  function apply(){
    var term = q ? q.value.trim() : '';
    var shown = 0, firstVisible = null;
    rows.forEach(function(row){
      var okBrand = (brand === '\u0627\u0644\u0643\u0644') || (row.getAttribute('data-brand') === brand);
      var okText = !term || norm(row.getAttribute('data-name') + ' ' + row.getAttribute('data-brand')).indexOf(norm(term)) > -1;
      var ok = okBrand && okText;
      row.style.display = ok ? '' : 'none';
      if (ok) { shown++; if (!firstVisible) firstVisible = row; }
    });
    emptyState(shown === 0, term);
    if (!shown && activeRow) {
      activeRow.classList.remove('active'); activeRow = null;
      if (wrap) wrap.classList.remove('visible');
      if (ph) ph.classList.remove('hidden');
      loaded = false;
      if (capName) capName.textContent = ''; if (capPrice) capPrice.innerHTML = '';
    }
    if (countEl) countEl.textContent = shown + ' \u0645\u0648\u0628\u0627\u064a\u0644';
    if (firstVisible && (!activeRow || activeRow.style.display === 'none')) show(firstVisible);
  }

  rows.forEach(function(row){
    var link = row.querySelector('.project-link');
    row.addEventListener('mouseenter', function(){ show(row); });
    if (link) {
      link.addEventListener('focus', function(){ show(row); });
      if (isTouch) {
        link.addEventListener('click', function(e){
          if (!row.classList.contains('active')) { e.preventDefault(); show(row); }
        });
      }
    }
  });

  if (q) q.addEventListener('input', apply);
  if (chips) chips.addEventListener('click', function(e){
    var b = e.target.closest('button'); if (!b) return;
    [].forEach.call(chips.querySelectorAll('button'), function(x){ x.classList.remove('on'); });
    b.classList.add('on'); brand = b.getAttribute('data-brand') || '\u0627\u0644\u0643\u0644'; apply();
  });

  if (rows.length) show(rows[0]);
})();

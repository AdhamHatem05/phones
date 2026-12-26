
(function(){
  var list = document.getElementById('list');
  if (!list) return;
  var canvas = document.getElementById('canvasSide');
  var wrap = document.getElementById('cimg');
  var imgs = [document.getElementById('cimgA'), document.getElementById('cimgB')];
  var capName = document.getElementById('capName');
  var capPrice = document.getElementById('capPrice');
  var ph = document.getElementById('placeholder');
  var countEl = document.getElementById('count');
  var q = document.getElementById('q');
  var chips = document.getElementById('chips');
  var rows = [].slice.call(list.querySelectorAll('.project-item'));
  var cur = 0, activeRow = null, brand = 'الكل';

  function norm(s){
    return (s||'').toLowerCase()
      .replace(/[\u064B-\u0652\u0670\u0640]/g,'')
      .replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه')
      .replace(/\s+/g,' ').trim();
  }

  function show(row){
    var src = row.getAttribute('data-img');
    var name = row.getAttribute('data-name');
    var price = row.getAttribute('data-price');
    if (activeRow) activeRow.classList.remove('active');
    activeRow = row; row.classList.add('active');
    if (!src) return;
    if (ph) ph.classList.add('hidden');
    wrap.classList.add('visible');
    if (capName) capName.textContent = name;
    if (capPrice) capPrice.innerHTML = price;
    var nxt = imgs[1-cur];
    var prev = imgs[cur];
    nxt.onload = function(){
      nxt.classList.add('on'); prev.classList.remove('on');
      cur = 1-cur; nxt.onload = null;
    };
    nxt.src = src;
    if (nxt.complete && nxt.naturalWidth) { nxt.classList.add('on'); prev.classList.remove('on'); cur = 1-cur; }
  }

  rows.forEach(function(row){
    row.addEventListener('mouseenter', function(){ show(row); });
    var link = row.querySelector('.project-link');
    if (link) link.addEventListener('focus', function(){ show(row); });
  });

  function apply(){
    var term = norm(q ? q.value : '');
    var shown = 0, firstVisible = null;
    rows.forEach(function(row){
      var okBrand = (brand === 'الكل') || (row.getAttribute('data-brand') === brand);
      var okText = !term || norm(row.getAttribute('data-name') + ' ' + row.getAttribute('data-brand')).indexOf(term) > -1;
      var ok = okBrand && okText;
      row.style.display = ok ? '' : 'none';
      if (ok) { shown++; if (!firstVisible) firstVisible = row; }
    });
    var empty = document.getElementById('emptyNote');
    if (!shown) {
      if (!empty) { empty = document.createElement('div'); empty.id = 'emptyNote'; empty.className = 'empty'; empty.textContent = 'مفيش موبايل بالاسم ده.'; list.parentNode.insertBefore(empty, list.nextSibling); }
    } else if (empty) { empty.remove(); }
    if (countEl) countEl.textContent = shown + ' موبايل';
    if (firstVisible && (!activeRow || activeRow.style.display === 'none')) show(firstVisible);
  }

  if (q) q.addEventListener('input', apply);
  if (chips) chips.addEventListener('click', function(e){
    var b = e.target.closest('button'); if (!b) return;
    [].forEach.call(chips.querySelectorAll('button'), function(x){ x.classList.remove('on'); });
    b.classList.add('on'); brand = b.getAttribute('data-brand') || 'الكل'; apply();
  });

  // أول صف يتعرض على طول، عشان الشاشة تبقى حية
  if (rows.length) show(rows[0]);
})();

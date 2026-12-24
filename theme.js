/* تبديل الوضع الفاتح/الغامق: الحفظ في المتصفح + تحديث الزرار في كل الصفحات */
(function () {
  var KEY = 'phones-theme';
  var root = document.documentElement;

  function stored() {
    try { return localStorage.getItem(KEY) === 'light' ? 'light' : 'dark'; }
    catch (e) { return 'dark'; }
  }

  function paint(t) {
    if (t === 'light') root.setAttribute('data-theme', 'light');
    else root.removeAttribute('data-theme');
    root.style.colorScheme = (t === 'light' ? 'light' : 'dark');
    var sw = document.getElementById('themeSwitch');
    if (sw) {
      var btns = sw.querySelectorAll('button[data-theme-set]');
      for (var i = 0; i < btns.length; i++) {
        btns[i].setAttribute('aria-pressed', btns[i].getAttribute('data-theme-set') === t ? 'true' : 'false');
      }
    }
    var m = document.querySelector('meta[name="theme-color"]');
    if (!m) {
      m = document.createElement('meta');
      m.setAttribute('name', 'theme-color');
      document.head.appendChild(m);
    }
    m.setAttribute('content', t === 'light' ? '#ffffff' : '#0d0e10');
  }

  function set(t) {
    try { localStorage.setItem(KEY, t); } catch (e) {}
    paint(t);
  }

  document.addEventListener('click', function (ev) {
    var el = ev.target;
    while (el && el !== document && !(el.getAttribute && el.getAttribute('data-theme-set'))) el = el.parentNode;
    if (!el || el === document || !el.getAttribute) return;
    ev.preventDefault();
    set(el.getAttribute('data-theme-set'));
  });

  window.addEventListener('storage', function (ev) {
    if (ev.key === KEY) paint(stored());
  });

  paint(stored());
})();

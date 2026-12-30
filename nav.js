/* nav.js: behaviour for the shared header, mobile menu and footer (markup in index.html, styles in shell.css).
   Works with or without util.js on the page. */
(function () {
  if (window.__tzbnav) return; window.__tzbnav = 1;
  var $ = function (id) { return document.getElementById(id); };
  if (!$('hn-nav')) return;

  /* light/dark and 12/24h, saved under the site's usual keys */
  var get = function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
      put = function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
      root = document.documentElement, tb = $('theme-btn'), fb = $('fmt-btn'), saved = get('wc_theme');
  function theme(dark) { root.setAttribute('data-theme', dark ? 'dark' : 'light'); tb.textContent = dark ? '☀️' : '🌙'; }
  function format(h24) { fb.textContent = h24 ? 'AM/PM' : '24h'; }
  theme(saved === 'dark' || (!saved && matchMedia('(prefers-color-scheme:dark)').matches));
  format(get('wc_24h') === 'true');
  if (typeof window.toggleTheme !== 'function') window.toggleTheme = function () {
    var d = root.getAttribute('data-theme') !== 'dark'; put('wc_theme', d ? 'dark' : 'light'); theme(d);
  };
  if (typeof window.toggle24h !== 'function') window.toggle24h = function () {
    var v = get('wc_24h') !== 'true'; put('wc_24h', v); format(v);
    if (typeof window.onFmtChange === 'function') window.onFmtChange();
  };

  /* UTC clock and footer year */
  var utc = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
  function tick() { $('utc-val').textContent = utc.format(new Date()) + ' UTC'; }
  tick(); setInterval(tick, 1000);
  if ($('footer-year')) $('footer-year').textContent = new Date().getFullYear();

  /* mobile menu */
  var dr = $('hn-drawer');
  $('hn-burger').addEventListener('click', function () { dr.showModal(); });
  $('hn-dclose').addEventListener('click', function () { dr.close(); });
  dr.addEventListener('click', function (e) { if (e.target === dr || e.target.closest('a')) dr.close(); });

  /* search: jumps to the city search on the homepage; other pages open the homepage with it ready */
  function find() { window.scrollTo({ top: 0, behavior: 'smooth' }); $('hn-q').focus({ preventScroll: true }); }
  $('hn-find').addEventListener('click', function () { if ($('hn-q')) find(); else location.href = '/#search'; });
  if ($('hn-q') && location.hash === '#search') find();
})();

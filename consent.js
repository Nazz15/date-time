/* consent.js: cookie choice for GA4 + Microsoft Clarity (loaded by the ANALYTICS block in index.html).
   The banner shows to visitors on European time zones who have not chosen yet.
   Anyone can reopen it from "Cookie settings" in the footer. */
(function () {
  if (window.__tzbConsent) return; window.__tzbConsent = 1;
  var KEY = 'tzb_consent', MONTHS = 6, box;

  function save(v) { try { localStorage.setItem(KEY, JSON.stringify({ v: v, t: Date.now() })); } catch (e) {} }
  function clearCookies() {
    document.cookie.split(';').forEach(function (c) {
      var n = c.split('=')[0].trim();
      if (!/^(_ga|_clck|_clsk)/.test(n)) return;
      ['', location.hostname, '.' + location.hostname.replace(/^www\./, '')].forEach(function (d) {
        document.cookie = n + '=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/' + (d ? ';domain=' + d : '');
      });
    });
  }
  function choose(v) {
    save(v); close();
    if (window.gtag) gtag('consent', 'update', { analytics_storage: v });
    if (v === 'granted') { (window.dataLayer = window.dataLayer || []).push({ event: 'consent_granted' }); return; }
    if (window.clarity) { try { clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: 'denied' }); } catch (e) {} }
    var tracking = !!window.clarity || /(^|; )(_ga|_clck)/.test(document.cookie);
    clearCookies();
    if (tracking) location.reload(); /* stops scripts that were already running */
  }
  function close() { if (box) { box.remove(); box = null; } }
  function open() {
    if (box) return;
    if (!document.getElementById('tzb-cc-css')) {
      var s = document.createElement('style'); s.id = 'tzb-cc-css';
      s.textContent = '.tzb-cc{position:fixed;left:20px;bottom:20px;z-index:1200;width:min(400px,calc(100vw - 40px));box-sizing:border-box;padding:18px 20px;border-radius:16px;background:var(--h-card,#fff);color:var(--h-navy,#142B50);border:1px solid var(--h-line,#dfe7f2);box-shadow:0 16px 40px rgba(20,43,80,.22);font:400 14px/1.55 Inter,system-ui,sans-serif}'
        + '.tzb-cc b{display:block;font-size:15.5px;margin-bottom:4px}.tzb-cc p{margin:0 0 14px;color:var(--h-text2,#4a5b78)}.tzb-cc a{color:var(--h-link,#1259c7);text-decoration:underline}'
        + '.tzb-cc div{display:flex;gap:10px}.tzb-cc button{flex:1;min-height:44px;border-radius:10px;border:1px solid var(--h-link,#1259c7);background:transparent;color:var(--h-link,#1259c7);font:600 14px Inter,system-ui,sans-serif;cursor:pointer}'
        + '.tzb-cc button:hover{background:var(--h-sky,#EAF4FF)}@media(max-width:768px){.tzb-cc{left:12px;bottom:calc(74px + env(safe-area-inset-bottom));width:calc(100vw - 24px);padding:16px}}';
      document.head.appendChild(s);
    }
    box = document.createElement('section'); box.className = 'tzb-cc'; box.setAttribute('aria-label', 'Cookie settings');
    box.innerHTML = '<b>Can we use analytics cookies?</b><p>They show us which tools people use and where pages get stuck. No ads. <a href="/privacy-policy#cookies">Privacy policy</a></p>'
      + '<div><button type="button" data-v="denied">Reject</button><button type="button" data-v="granted">Accept</button></div>';
    box.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) choose(b.getAttribute('data-v')); });
    document.body.appendChild(box);
  }
  document.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('[data-cookie-settings]')) { e.preventDefault(); open(); }
  });
  if (window.__tzbAsk) open();
})();

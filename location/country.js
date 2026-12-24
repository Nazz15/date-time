/* Country page behaviour: live clocks, holidays, events, weather, time difference, place details.
   Page settings come from <main class="cp-page" data-tz data-abbr data-country data-dir data-holiday>. */
(function () {
  var P = document.querySelector('.cp-page'); if (!P) return;
  var TZ = P.dataset.tz, MAIN = TZ, AB = JSON.parse(P.dataset.abbr), PLACE = P.dataset.place, DIR = P.dataset.dir, HOL = P.dataset.holiday;
  var $ = function (id) { return document.getElementById(id); };
  var all = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  /* ---- time helpers ---- */
  function h24() { return get('wc_24h') === 'true'; }
  function clock(tz, d, sec) {
    var o = { timeZone: tz, hour: h24() ? '2-digit' : 'numeric', minute: '2-digit', hourCycle: h24() ? 'h23' : 'h12' };
    if (sec) o.second = '2-digit';
    return new Intl.DateTimeFormat('en-US', o).format(d);
  }
  function ymd(tz, d) { return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d); }
  function offset(tz, d) { // minutes ahead of UTC
    var p = {}; new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(d).forEach(function (x) { p[x.type] = +x.value; });
    return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - Math.floor(d / 6e4) * 6e4) / 6e4);
  }
  function utc(m) { var a = Math.abs(m); return 'UTC' + (m < 0 ? '−' : '+') + ('0' + Math.floor(a / 60)).slice(-2) + ':' + ('0' + a % 60).slice(-2); }
  function abbr(tz, d) { var m = offset(tz, d), z = AB[tz] || {}; return z[m] || z.x || utc(m); } // e.g. GMT in winter, BST in summer
  function hm(m) { m = Math.abs(m); var h = Math.floor(m / 60), r = m % 60; return (h ? h + 'h' : '') + (h && r ? ' ' : '') + (r ? r + 'm' : ''); }
  function day(k) { return new Date(k + 'T12:00:00Z'); }
  function fd(k, o) { o.timeZone = 'UTC'; return new Intl.DateTimeFormat('en-GB', o).format(day(k)); }
  var mine = Intl.DateTimeFormat().resolvedOptions().timeZone;

  /* ---- clocks ---- */
  // countries with several zones: the buttons switch the main clock and the comparison
  all('.cp-zones button').forEach(function (b) {
    b.addEventListener('click', function () {
      TZ = b.dataset.z; PLACE = b.dataset.p; live = true;
      all('.cp-zones button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); tick(); minute();
    });
  });
  function tick() {
    var n = new Date(), t = clock(TZ, n, true).split(' ');
    $('cpTime').innerHTML = t[0] + (t[1] ? '<small>' + t[1] + '</small>' : '');
    $('cpDate').textContent = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(n);
    all('[data-clock]').forEach(function (e) { var v = clock(e.dataset.clock, n); if (e.textContent !== v) e.textContent = v; });
  }
  function you() {
    var d = new Date(), m; $('cpZone').textContent = abbr(TZ, d) + ' – ' + utc(offset(TZ, d));
    try { m = offset(TZ, d) - offset(mine, d); } catch (e) { return; }
    $('cpYou').innerHTML = m === 0 ? 'You’re on the same time as ' + esc(PLACE) + '.' :
      '<span class="cp-cap">' + esc(PLACE) + '</span> is <b>' + hm(m) + (m > 0 ? ' ahead of' : ' behind') + '</b> your time.';
  }

  /* ---- holidays ---- */
  var KIND = { N: 'National', R: 'Regional', O: 'Optional' }, pick = 'N';
  function holidays() {
    var L = window.CP_HOLIDAYS; if (!L || !$('cpHol')) return;
    var t = ymd(MAIN, new Date());
    var next = L.filter(function (h) { return h[0] >= t && h[2] === pick; }).slice(0, 4);
    $('cpHol').innerHTML = next.map(function (h) {
      return '<li><a class="cp-row cp-hol" href="' + HOL + '#' + h[0] + '"><span class="cp-d"><b>' + fd(h[0], { day: 'numeric' }) + '</b><small>' + fd(h[0], { month: 'short' }) + '</small></span>' +
        '<span><strong>' + esc(h[1]) + '</strong><span class="mt">' + fd(h[0], { weekday: 'long' }) + ' · ' + h[0].slice(0, 4) + (h[4] ? ' · ' + esc(h[4]) : '') + (h[3] ? ' · date may shift' : '') + '</span></span>' +
        '<span class="cp-tag ' + h[2] + '">' + KIND[h[2]] + '</span></a></li>';
    }).join('') || '<li class="cp-empty">New dates are on the way. See the full holiday calendar.</li>';
  }
  all('#cpHolF button').forEach(function (b) {
    b.addEventListener('click', function () {
      pick = b.dataset.k; all('#cpHolF button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); holidays();
    });
  });

  /* ---- events ---- */
  var EVI = { Cricket: 'cricket', Sport: 'ball-tennis', Culture: 'sparkles', Music: 'music', Exhibition: 'plane' }, EVENTS = null;
  function range(a, b) {
    var y = a.slice(0, 4);
    if (a === b) return fd(a, { day: 'numeric', month: 'short' }) + ' ' + y;
    if (a.slice(0, 7) === b.slice(0, 7)) return fd(a, { day: 'numeric' }) + '–' + fd(b, { day: 'numeric', month: 'short' }) + ' ' + y;
    return fd(a, { day: 'numeric', month: 'short' }) + (b.slice(0, 4) !== y ? ' ' + y : '') + ' – ' + fd(b, { day: 'numeric', month: 'short' }) + ' ' + b.slice(0, 4);
  }
  function events() {
    if (!EVENTS) return;
    var t = ymd(MAIN, new Date());
    var L = EVENTS.filter(function (e) { return e[1] >= t; }).sort(function (a, b) { return a[0] < b[0] ? -1 : 1; }).slice(0, 4);
    $('cpEv').innerHTML = L.map(function (e) {
      var ext = /^https?:/.test(e[7]), when = '';
      if (/^\d\d:\d\d$/.test(e[5])) {
        var d = new Date(Date.parse(e[0] + 'T' + e[5] + ':00Z') - offset(MAIN, day(e[0])) * 6e4);
        when = ' · ' + clock(MAIN, d) + ' ' + abbr(MAIN, d) + (offset(mine, d) !== offset(MAIN, d) ? ' (' + clock(mine, d) + ' your time)' : '');
      }
      return '<li><a class="cp-row cp-ev" href="' + esc(e[7]) + '"' + (ext ? ' target="_blank" rel="noopener"' : '') + '><span class="cp-ph">' +
        (e[6] ? '<img src="' + (e[6][0] === '/' ? esc(e[6]) : 'https://images.unsplash.com/' + esc(e[6]) + '?w=200&h=144&q=70&auto=format&fit=crop') + '" alt="" width="84" height="60" loading="lazy">' : '<i class="ti ti-' + (EVI[e[3]] || 'ticket') + '" aria-hidden="true"></i>') + '</span>' +
        '<span><strong>' + esc(e[2]) + '</strong><span class="mt"><b>' + (e[0] <= t && e[0] !== e[1] ? 'On now, until ' + range(e[1], e[1]) : range(e[0], e[1])) + '</b>' + when + '</span><span class="mt">' + esc(e[3]) + ' · ' + esc(e[4]) + '</span></span>' +
        '<i class="ti ti-' + (ext ? 'external-link' : 'arrow-right') + '" aria-hidden="true"></i></a></li>';
    }).join('');
    showEvents();
  }
  // no confirmed events: hide the whole section
  function showEvents() { $('cpEvBox').hidden = !$('cpEv').children.length; all('.cp-pair').forEach(function (p) { p.hidden = !p.querySelector('section:not([hidden])'); }); }
  // the list in the HTML is the fallback, so drop anything that has finished
  all('#cpEv [data-end]').forEach(function (li) { if (li.dataset.end < ymd(MAIN, new Date())) li.remove(); });
  showEvents();
  if (P.hasAttribute('data-events')) fetch(DIR + 'events.txt', { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (s) {
    var L = s.split(/\r?\n/).filter(function (l) { return /^\d{4}-\d\d-\d\d/.test(l); })
      .map(function (l) { return l.split('|').map(function (x) { return x.trim(); }); })
      .filter(function (e) { return e.length > 7 && e[2] && /^\d{4}-\d\d-\d\d$/.test(e[1]) && /^(https?:\/\/|\/)/.test(e[7]); });
    if (L.length) { EVENTS = L; events(); }
  }).catch(function () {});

  /* ---- weather (Open-Meteo) ---- */
  var WX = {}, F = get('wx_unit') === 'fahrenheit';
  function deg(c) { return Math.round(F ? c * 9 / 5 + 32 : c) + '°'; }
  function sky(code, isDay) {
    if (code === 0) return isDay ? ['sun', 'sun', 'Sunny'] : ['moon', 'night', 'Clear'];
    if (code < 3) return isDay ? ['sun', 'sun', code === 1 ? 'Mostly sunny' : 'Partly cloudy'] : ['moon', 'night', code === 1 ? 'Mostly clear' : 'Partly cloudy'];
    if (code === 3) return ['cloud', 'cloud', 'Cloudy'];
    if (code < 50) return ['mist', 'cloud', 'Foggy'];
    if (code < 60) return ['cloud-rain', 'rain', 'Drizzle'];
    if (code < 70 || (code > 79 && code < 83)) return ['cloud-rain', 'rain', 'Rain'];
    if (code < 80 || code === 85 || code === 86) return ['snowflake', 'rain', 'Snow'];
    return ['cloud-storm', 'rain', 'Thunderstorm'];
  }
  function ico(s) { return '<i class="ti ti-' + s[0] + ' wx-' + s[1] + '" aria-hidden="true"></i>'; }
  function meteo(la, lo) {
    return fetch('https://api.open-meteo.com/v1/forecast?latitude=' + la + '&longitude=' + lo + '&current=temperature_2m,weather_code,is_day&daily=temperature_2m_max,temperature_2m_min,sunrise,sunset&forecast_days=1&timezone=auto')
      .then(function (r) { if (!r.ok) throw 0; return r.json(); });
  }
  function paintWx() {
    all('[data-wx]').forEach(function (e) {
      var w = WX[e.dataset.wx]; if (!w) return;
      e.innerHTML = ico(w.s) + deg(w.t); e.setAttribute('aria-label', w.s[2] + ', ' + deg(w.t));
    });
    all('[data-wxc]').forEach(function (e) {
      var w = WX[e.dataset.wxc]; if (!w) return;
      e.innerHTML = ico(w.s) + '<span class="t">' + deg(w.t) + (F ? 'F' : 'C') + '</span><small>' + w.s[2] + '</small><small>High ' + deg(w.hi) + ' · Low ' + deg(w.lo) + '</small>';
    });
    all('#cpUnit button').forEach(function (b) { b.setAttribute('aria-pressed', (b.dataset.u === 'fahrenheit') === F); });
  }
  function loadWx() {
    var c = all('.cp-city[data-lat]');
    meteo(c.map(function (e) { return e.dataset.lat; }).join(), c.map(function (e) { return e.dataset.lon; }).join()).then(function (r) {
      [].concat(r).forEach(function (x, i) {
        WX[c[i].dataset.id] = { t: x.current.temperature_2m, s: sky(x.current.weather_code, x.current.is_day), hi: x.daily.temperature_2m_max[0], lo: x.daily.temperature_2m_min[0] };
      });
      paintWx();
    }).catch(function () { all('[data-wxc]').forEach(function (e) { if (!e.querySelector('.t')) e.innerHTML = '<small>Weather is unavailable. Open the city page to try again.</small>'; }); });
  }
  all('#cpUnit button').forEach(function (b) { b.addEventListener('click', function () { F = b.dataset.u === 'fahrenheit'; set('wx_unit', b.dataset.u); paintWx(); }); });
  var mon = +ymd(MAIN, new Date()).slice(5, 7) - 1, ml = all('.cp-months li')[mon]; if (ml) { ml.classList.add('now'); ml.setAttribute('aria-current', 'date'); }

  /* ---- time difference ---- */
  var slide = $('cpSlide'), live = true;
  function diffs() {
    var n = new Date(), base = offset(TZ, n), at = n;
    var mins = (((Math.floor(n / 6e4) + base) % 1440) + 1440) % 1440;
    if (live) slide.value = Math.round(mins / 30) * 30 % 1440; else at = new Date(n.getTime() + (slide.value - mins) * 6e4);
    $('cpAt').textContent = clock(TZ, at) + ' ' + abbr(TZ, at); slide.setAttribute('aria-valuetext', $('cpAt').textContent);
    $('cpNow').hidden = live; $('cpAtL').textContent = live ? 'Now in ' + PLACE : 'If it’s this time in ' + PLACE;
    var today = ymd(TZ, at);
    all('.cp-tz').forEach(function (r) {
      var z = r.dataset.z, m = offset(z, at) - offset(TZ, at), h = +new Intl.DateTimeFormat('en-GB', { timeZone: z, hour: '2-digit', hourCycle: 'h23' }).format(at), k = ymd(z, at);
      r.querySelector('.t').innerHTML = '<i class="' + (h >= 9 && h < 17 ? 'w' : h >= 7 && h < 22 ? 'e' : '') + '"></i>' + clock(z, at) + '<small>' + (k === today ? 'Same day' : k > today ? 'Next day' : 'Previous day') + '</small>';
      r.querySelector('.df').textContent = m ? hm(m) + (m > 0 ? ' ahead' : ' behind') : 'Same time';
    });
  }
  slide.addEventListener('input', function () { live = false; diffs(); });
  $('cpNow').addEventListener('click', function () { live = true; diffs(); slide.focus(); });

  /* ---- place details ---- */
  var dlg = $('cpDlg');
  all('.cp-place button').forEach(function (b) {
    b.addEventListener('click', function () {
      var c = b.closest('.cp-place'), d = c.dataset, img = c.querySelector('img'), h = c.querySelector('h3').textContent;
      dlg.querySelector('img').src = img.src.replace(/w=\d+&h=\d+/, 'w=900&h=400'); dlg.querySelector('img').alt = img.alt;
      $('cpDT').textContent = h; $('cpDR').textContent = c.querySelector('.rg').textContent; $('cpDP').textContent = d.about;
      $('cpDB').textContent = d.best; $('cpDW').textContent = $('cpDS').textContent = '…';
      $('cpDC').href = d.city; $('cpDC').querySelector('span').textContent = 'Time and weather in ' + d.cityname;
      $('cpDM').href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(d.map);
      dlg.dataset.k = h; dlg.showModal(); dlg.scrollTop = 0;
      meteo(d.lat, d.lon).then(function (x) {
        if (dlg.dataset.k !== h) return;
        var s = sky(x.current.weather_code, x.current.is_day);
        $('cpDW').textContent = deg(x.current.temperature_2m) + (F ? 'F' : 'C') + ', ' + s[2].toLowerCase();
        var t = function (iso) { return clock('UTC', new Date(iso + ':00Z')); }; // already local time
        $('cpDS').textContent = t(x.daily.sunrise[0]) + ' – ' + t(x.daily.sunset[0]);
      }).catch(function () { if (dlg.dataset.k === h) $('cpDW').textContent = $('cpDS').textContent = 'Unavailable'; });
    });
  });
  dlg.addEventListener('click', function (e) { if (e.target === dlg || e.target.closest('.cp-dlg-x')) dlg.close(); });

  /* ---- run ---- */
  function minute() { you(); diffs(); }
  window.onFmtChange = function () { tick(); diffs(); events(); };
  tick(); minute(); holidays(); loadWx();
  var last = ymd(MAIN, new Date());
  setInterval(function () {
    tick(); var n = new Date(); if (n.getSeconds() === 0) minute();
    var k = ymd(MAIN, n); if (k !== last) { last = k; holidays(); events(); }
  }, 1000);
  setInterval(loadWx, 9e5);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { tick(); minute(); } });
  var y = $('footer-year'); if (y) y.textContent = new Date().getFullYear();
})();

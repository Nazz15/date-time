/* midnight-map.js: live New Year map. Place data is in #nm-data (offsets checked against IANA tzdata 2026f). */
(function () {
  var $ = function (id) { return document.getElementById(id); }, D = JSON.parse($('nm-data').textContent), Y = D.year;
  var NY = Date.UTC(Y, 0, 1), MIN = 6e4, H = 36e5, START = NY - 14 * H, END = NY + 11 * H;
  var offs = Object.keys(D.waves).map(Number).sort(function (a, b) { return b - a; });
  var svg = $('nm-svg'), shapes = [].slice.call(svg.querySelectorAll('[data-o]')), sim = null, lastKey = '', sel = null, view = 'all', q = '', full = false;
  var at = function (o) { return NY - o * MIN; }, now = function () { return sim === null ? Date.now() : sim; };
  var h24 = function () { try { return localStorage.getItem('wc_24h') === 'true'; } catch (e) { return false; } };
  var p2 = function (n) { return (n < 10 ? '0' : '') + n; }, esc = function (s) { return s.replace(/[&<>"]/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
  var DAY = 'Sun Mon Tue Wed Thu Fri Sat'.split(' '), MON = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
  function clock(ms, o) { var d = new Date(ms + o * MIN), h = d.getUTCHours(), m = p2(d.getUTCMinutes()); return h24() ? p2(h) + ':' + m : (h % 12 || 12) + ':' + m + (h < 12 ? ' AM' : ' PM'); }
  function day(ms, o) { var d = new Date(ms + o * MIN); return DAY[d.getUTCDay()] + ', ' + MON[d.getUTCMonth()] + ' ' + d.getUTCDate(); }
  function left(ms) { var s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600); return p2(h) + ':' + p2(Math.floor(s / 60) % 60) + ':' + p2(s % 60); }
  var flag = function (c) { return '<span class="fi fi-' + c + '" aria-hidden="true"></span>'; };
  function nextOff(t) { for (var i = 0; i < offs.length; i++) if (at(offs[i]) > t) return offs[i]; return null; }
  var st = function (o, t, n) { return at(o) <= t ? 'in' : o === n ? 'nx' : ''; };
  var word = { 'in': 'In ' + Y, nx: 'Next', '': 'Waiting' };

  /* the visitor's own midnight; a few zones are corrected because older devices still have last year's rules */
  var tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
  var mine = tz in D.fix ? D.fix[tz] : -new Date(Y, 0, 1).getTimezoneOffset();
  function names(list, max) { var a = list.slice(0, max), r = list.length - a.length; return r > 0 ? a.join(', ') + ' and ' + r + ' more' : a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0]; }

  /* rows: one per country or territory, and one per city */
  var byc = {}; D.places.forEach(function (p) { byc[p[0]] = p; });
  var rows = D.cities.map(function (c) { return { n: c[0], sub: byc[c[1]][1], cc: c[1], o: [c[2]], city: 1 }; }).concat(D.places.map(function (p) { return { n: p[1], sub: '', cc: p[0], o: p[2].map(function (z) { return z[0]; }) }; }));
  function rowState(r, t, n) { /* a country with several zones is "in" once its first zone has crossed */
    var inn = r.o.filter(function (o) { return at(o) <= t; }).length, nx = r.o.indexOf(n) > -1;
    return { k: nx ? 'nx' : inn ? 'in' : '', inn: inn, all: inn === r.o.length, next: r.o.filter(function (o) { return at(o) > t; })[0] };
  }

  /* full redraw: only when a new place reaches midnight, or a control is used */
  function paint(t, n) {
    shapes.forEach(function (e) { var k = st(+e.dataset.o, t, n); e.setAttribute('class', k + (sel && e.dataset.c === sel ? ' sel' : '')); });
    var some = 0, part = 0; D.places.forEach(function (p) { var i = p[2].filter(function (z) { return at(z[0]) <= t; }).length; if (i) some++; if (i && i < p[2].length) part++; });
    var N = D.places.length;
    $('nm-say').innerHTML = !some ? 'Nobody is in ' + Y + ' yet. The first midnight is on Kiritimati, in Kiribati.' : n === null ? 'Every inhabited place on Earth has reached ' + Y + '. <b>Happy New Year!</b>' :
      '<b>' + some + ' of ' + N + '</b> countries and territories have reached ' + Y + (part ? ', ' + part + ' of them only in part.' : '.') + ' ' + (some < N ? (N - some) + ' are still waiting.' : 'A few regions are still waiting.');
    $('nm-who').innerHTML = n === null ? 'The last midnight has passed' : 'until midnight in <b>' + esc(names(D.waves[n], 3)) + '</b>';
    var up = offs.filter(function (o) { return at(o) > t; }).slice(0, 6);
    $('nm-waves').innerHTML = up.map(function (o) { return '<li><strong class="nm-n" data-left="' + o + '"></strong><h3>' + esc(names(D.waves[o], 4)) + '</h3><p>' + clock(at(o), mine) + ', ' + day(at(o), mine) + ' your time</p></li>'; }).join('');
    $('nm-wsec').hidden = !up.length;
    table(t, n); if (sel) card(t);
  }
  function table(t, n) {
    var list = rows.map(function (r) { return { r: r, s: rowState(r, t, n) }; });
    if (q) list = list.filter(function (x) { return (x.r.n + ' ' + x.r.sub).toLowerCase().indexOf(q) > -1; });
    else if (view === 'all') list = list.filter(function (x) { return x.r.city; });
    else list = list.filter(function (x) { return !x.r.city && (view === 'in' ? x.s.inn : view === 'nx' ? x.s.k === 'nx' : !x.s.inn); });
    /* soonest midnight first, then the places already in; the "in" tab goes in the order they crossed */
    var rank = function (x) { return view === 'in' && !q ? at(x.r.o[0]) : x.s.next === undefined ? 9e13 - at(x.r.o[0]) : at(x.s.next); };
    list.sort(function (a, b) { return rank(a) - rank(b); });
    var cap = full || q ? 400 : 14, cut = list.slice(0, cap);
    $('nm-rows').innerHTML = cut.map(function (x) {
      var r = x.r, s = x.s, o = s.next === undefined ? r.o[0] : s.next, part = s.inn && !s.all;
      return '<tr><td><button class="nm-pl" type="button" data-go="' + r.cc + '">' + flag(r.cc) + '<span>' + esc(r.n) + (r.sub ? '<br><small>' + esc(r.sub) + '</small>' : '') + '</span></button></td><td><b class="nm-n" data-now="' + o + '"></b><br><small data-day="' + o + '"></small></td><td><span class="nm-st ' + (part ? 'in' : s.k) + '">' + (part ? 'Partly in ' + Y : word[s.k]) + '</span></td><td class="nm-n">' + (s.all ? 'Welcomed ' + Y : '<b data-left="' + o + '"></b>' + (part ? '<br><small>to the next region</small>' : '')) + '</td></tr>';
    }).join('');
    $('nm-none').hidden = !!list.length; $('nm-none').textContent = q ? 'No match. Try a country name or one of the major cities.' : 'Nothing here right now.';
    $('nm-more').hidden = list.length <= cut.length; $('nm-more').textContent = 'Show all ' + list.length;
    text(t);
  }
  function card(t) {
    var p = byc[sel]; if (!p) return; var n = nextOff(t);
    $('nm-ct').innerHTML = flag(p[0]) + esc(p[1]);
    $('nm-cl').innerHTML = p[2].map(function (z) { var k = st(z[0], t, n); return '<li><b>' + esc(z[1] || 'Local time') + '</b><b class="nm-n" data-now="' + z[0] + '"></b><span data-day="' + z[0] + '"></span><span class="nm-n">' + (k === 'in' ? 'In ' + Y : '<span data-left="' + z[0] + '"></span> to go') + '</span></li>'; }).join('');
    $('nm-card').hidden = false; text(t);
  }
  function pick(c) { if (!byc[c]) return; sel = c; var t = now(); paint(t, nextOff(t)); }

  /* every second: only the numbers change */
  function text(t) {
    [].forEach.call(document.querySelectorAll('.nm [data-left]'), function (e) { e.textContent = left(at(+e.dataset.left) - t); });
    [].forEach.call(document.querySelectorAll('.nm [data-now]'), function (e) { e.textContent = clock(t, +e.dataset.now); });
    [].forEach.call(document.querySelectorAll('.nm [data-day]'), function (e) { e.textContent = day(t, +e.dataset.day); });
  }
  function tick(force) {
    var t = now(), n = nextOff(t), key = String(n) + (t < START);
    if (force || key !== lastKey) { lastKey = key; paint(t, n); } else text(t);
    $('nm-big').innerHTML = n === null ? Y : left(at(n) - t).replace(/:/g, '<i>:</i>');
    var m = at(mine) - t; $('nm-my').textContent = m > 0 ? left(m) : 'Happy New Year!';
    $('nm-myt').textContent = m > 0 ? 'Midnight in your time zone' + (tz ? ' (' + tz.split('/').pop().replace(/_/g, ' ').replace('Calcutta', 'India') + ')' : '') : 'You are already in ' + Y + '.';
    var v = Math.min(1, Math.max(0, (t - START) / (END - START))), sl = $('nm-time');
    if (sim === null) sl.value = Math.round(v * 1500); sl.style.setProperty('--v', v * 100 + '%');
    $('nm-out').textContent = clock(t, mine) + ', ' + day(t, mine);
    sl.setAttribute('aria-valuetext', $('nm-out').textContent + ' your time');
    line(t);
  }

  /* map view: pan, zoom, labels */
  var W = 1200, HH = 572, vb = { x: 0, y: 0, k: 1 }, box = { w: W, h: HH }, moved = 0;
  function px(lon) { return ((lon - 11 + 540) % 360) / 360 * W; }
  function size() { var r = svg.getBoundingClientRect(), a = r.width / r.height || 2; box = a > 1.9 ? { w: W, h: W / a } : { w: HH * a, h: HH }; }
  function apply() {
    var w = box.w / vb.k, h = box.h / vb.k; vb.x = Math.max(0, Math.min(W - w, vb.x)); vb.y = Math.max(0, Math.min(Math.max(0, HH - h), vb.y));
    svg.setAttribute('viewBox', vb.x + ' ' + vb.y + ' ' + w + ' ' + h);
    [].forEach.call(svg.querySelectorAll('circle[data-r]'), function (c) { c.setAttribute('r', c.dataset.r * (w / W < .6 ? .75 : 1)); });
    marks(); line(now());
  }
  function place(e, x, y) { var w = box.w / vb.k, h = box.h / vb.k, a = (x - vb.x) / w, b = (y - vb.y) / h; e.style.left = a * 100 + '%'; e.style.top = b * svg.getBoundingClientRect().height + 'px'; e.style.visibility = a < 0 || a > 1 || b < 0 || b > 1 ? 'hidden' : 'visible'; }
  function marks() { [].forEach.call(document.querySelectorAll('.nm-tag'), function (e) { place(e, +e.dataset.x, +e.dataset.y); }); }
  function line(t) {
    var g = $('nm-line'), l = $('nm-lab'), lon = (NY - t) / H * 15, on = t >= START && t <= NY + 12 * H, x;
    if (lon > 180) lon -= 360; x = px(lon); g.setAttribute('visibility', on ? 'visible' : 'hidden'); g.setAttribute('x1', x); g.setAttribute('x2', x);
    l.hidden = !on; if (on) { place(l, x, vb.y); l.style.top = '26px'; var a = parseFloat(l.style.left); l.style.transform = 'translate(' + (a > 88 ? '-100%' : a < 12 ? '0' : '-50%') + ',-100%)'; }
  }
  function centre() { var t = Math.min(Math.max(now(), START), END), lon = (NY - t) / H * 15; if (lon > 180) lon -= 360; vb.x = px(lon) - box.w / vb.k / 2; }
  function zoom(f, cx, cy) { var w = box.w / vb.k, h = box.h / vb.k, k = Math.max(1, Math.min(8, vb.k * f)); cx = cx === undefined ? .5 : cx; cy = cy === undefined ? .5 : cy; vb.x += w * cx - box.w / k * cx; vb.y += h * cy - box.h / k * cy; vb.k = k; svg.style.touchAction = k > 1 ? 'none' : 'pan-y'; apply(); }
  $('nm-in').onclick = function () { zoom(1.7); }; $('nm-outz').onclick = function () { zoom(1 / 1.7); };
  $('nm-rs').onclick = function () { vb.k = 1; vb.y = 0; centre(); zoom(1); };
  var pts = {}, pd = 0;
  svg.addEventListener('pointerdown', function (e) { pts[e.pointerId] = [e.clientX, e.clientY]; if (Object.keys(pts).length === 1) moved = 0; pd = 0; });
  window.addEventListener('pointermove', function (e) {
    var p = pts[e.pointerId]; if (!p) return; var ids = Object.keys(pts), r = svg.getBoundingClientRect();
    if (ids.length === 2) { pts[e.pointerId] = [e.clientX, e.clientY]; var a = pts[ids[0]], b = pts[ids[1]], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pd) zoom(d / pd, ((a[0] + b[0]) / 2 - r.left) / r.width, ((a[1] + b[1]) / 2 - r.top) / r.height); pd = d; moved = 9; return; }
    var dx = e.clientX - p[0], dy = e.clientY - p[1]; moved += Math.abs(dx) + Math.abs(dy); if (moved > 5) svg.classList.add('drag');
    vb.x -= dx / r.width * box.w / vb.k; vb.y -= dy / r.height * box.h / vb.k; pts[e.pointerId] = [e.clientX, e.clientY]; apply();
  });
  ['pointerup', 'pointercancel'].forEach(function (v) { window.addEventListener(v, function (e) { delete pts[e.pointerId]; svg.classList.remove('drag'); }); });
  svg.addEventListener('click', function (e) { var c = e.target.dataset && e.target.dataset.c; if (c && moved < 6) pick(c); });
  var tip = $('nm-tip');
  svg.addEventListener('pointermove', function (e) {
    var c = e.target.dataset && e.target.dataset.c, p = c && byc[c]; if (e.pointerType !== 'mouse' || !p || svg.classList.contains('drag')) { tip.hidden = true; return; }
    var o = +e.target.dataset.o, t = now(), z = p[2].filter(function (z) { return z[0] === o; })[0], r = svg.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    tip.innerHTML = '<b>' + esc(p[1]) + '</b>' + (z && z[1] ? esc(z[1]) + '<br>' : '') + clock(t, o) + ', ' + day(t, o) + '<br>' + (at(o) <= t ? 'In ' + Y : left(at(o) - t) + ' to midnight');
    tip.hidden = false; tip.style.left = (x > r.width - 230 ? x - tip.offsetWidth - 14 : x + 16) + 'px'; tip.style.top = Math.max(0, Math.min(r.height - tip.offsetHeight, y + 12)) + 'px';
  });
  svg.addEventListener('pointerleave', function () { tip.hidden = true; });

  /* controls */
  $('nm-time').addEventListener('input', function () { sim = START + this.value / 1500 * (END - START); $('nm-live').textContent = 'Back to live'; $('nm-live').classList.add('on'); tick(); });
  $('nm-live').onclick = function () { sim = null; this.textContent = 'Live now'; this.classList.remove('on'); tick(true); };
  $('nm-x').onclick = function () { sel = null; $('nm-card').hidden = true; tick(true); };
  [].forEach.call(document.querySelectorAll('[data-view]'), function (b) { b.onclick = function () { view = b.dataset.view; full = false; q = ''; $('nm-q').value = ''; [].forEach.call(document.querySelectorAll('[data-view]'), function (x) { x.setAttribute('aria-pressed', x === b); }); tick(true); }; });
  $('nm-q').addEventListener('input', function () { q = this.value.trim().toLowerCase(); tick(true); });
  $('nm-more').onclick = function () { full = true; tick(true); };
  $('nm-rows').addEventListener('click', function (e) { var b = e.target.closest('[data-go]'); if (!b) return; pick(b.dataset.go); $('nm-map').scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); });
  $('nm-share').onclick = function () {
    var b = this, u = location.origin + location.pathname, s = { title: 'New Year ' + Y + ' midnight map', url: u };
    if (navigator.share) navigator.share(s).catch(function () {}); else if (navigator.clipboard) navigator.clipboard.writeText(u).then(function () { b.textContent = 'Link copied'; setTimeout(function () { b.textContent = 'Share this map'; }, 2000); });
  };
  window.onFmtChange = function () { tick(true); };
  window.addEventListener('resize', function () { size(); apply(); });
  size(); if (box.w < W) centre(); tick(true); apply();
  setInterval(function () { if (sim === null && !document.hidden) tick(); }, 1000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) tick(); });
})();

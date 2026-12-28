/* City page behaviour: clock, weather, sun and moon, holidays, events, time difference.
   Settings come from <main class="ct-page" data-...>. One file for every city. */
(function () {
  var P = document.querySelector('.ct-page'); if (!P) return;
  var D = P.dataset, TZ = D.tz, LA = +D.lat, LO = +D.lon, AB = JSON.parse(D.abbr), PLACE = D.place;
  var $ = function (id) { return document.getElementById(id); };
  var all = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  /* ---- time ---- */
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
  function abbr(tz, d) { var m = offset(tz, d), z = AB[tz] || {}; return z[m] || z.x || utc(m); }
  function hm(m) { m = Math.abs(m); var h = Math.floor(m / 60), r = m % 60; return (h ? h + 'h' : '') + (h && r ? ' ' : '') + (r ? r + 'm' : ''); }
  function noon(k) { return new Date(k + 'T12:00:00Z'); }
  function addDays(k, n) { return new Date(+noon(k) + n * 864e5).toISOString().slice(0, 10); }
  function midnight(k) { var u = Date.parse(k + 'T00:00:00Z'), t = u - offset(TZ, new Date(u)) * 6e4; return u - offset(TZ, new Date(t)) * 6e4; } // start of a day in this city
  function fd(k, o) { o.timeZone = 'UTC'; return new Intl.DateTimeFormat('en-GB', o).format(noon(k)); }
  var mine = Intl.DateTimeFormat().resolvedOptions().timeZone;

  function tick() {
    var n = new Date(), t = clock(TZ, n, true).split(' ');
    $('ctTime').innerHTML = t[0] + (t[1] ? '<small>' + t[1] + '</small>' : '');
    $('ctDate').textContent = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(n);
  }
  function you() {
    var d = new Date(), m; $('ctZone').textContent = abbr(TZ, d) + ' – ' + utc(offset(TZ, d));
    try { m = offset(TZ, d) - offset(mine, d); } catch (e) { return; }
    $('ctYou').innerHTML = m === 0 ? 'You’re on the same time as ' + esc(PLACE) + '.' : esc(PLACE) + ' is <b>' + hm(m) + (m > 0 ? ' ahead of' : ' behind') + '</b> your time.';
  }
  function dst() { // next clock change, straight from the browser's time zone data
    var n = Date.now(), a = offset(TZ, new Date(n)), t = n, end = n + 370 * 864e5, b;
    while (t < end && offset(TZ, new Date(t)) === a) t += 864e5;
    if (t >= end) { $('ctDst').textContent = 'No daylight saving time. The clocks do not change.'; return; }
    var lo = t - 864e5, hi = t; while (hi - lo > 6e4) { var m = (lo + hi) / 2; if (offset(TZ, new Date(m)) === a) lo = m; else hi = m; }
    b = offset(TZ, new Date(hi));
    $('ctDst').innerHTML = (b < a ? 'Daylight saving time is on.' : 'Standard time is on.') + ' Clocks go <b>' + (b > a ? 'forward ' : 'back ') + hm(b - a) + '</b> on ' + fd(ymd(TZ, new Date(lo)), { day: 'numeric', month: 'long', year: 'numeric' }) + '.';
  }

  /* ---- weather (Open-Meteo) ---- */
  var W = null, F = get('wx_unit') === 'fahrenheit', FAR = 7;
  function deg(c) { return c == null ? '–' : Math.round(F ? c * 9 / 5 + 32 : c) + '°'; }
  function wind(k) { return k == null ? '–' : F ? Math.round(k * .6214) + ' mph' : Math.round(k) + ' km/h'; }
  function pct(v) { return v == null ? '–' : v + '%'; }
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
  function ico(s) { return '<i class="ti ti-' + s[0] + ' wx-' + s[1] + '" role="img" aria-label="' + s[2] + '"></i>'; }
  function hour(iso) { return clock('UTC', new Date(iso + ':00Z')).replace(':00', h24() ? ':00' : ''); } // already city time
  function paint() {
    all('.ct-unit button').forEach(function (b) { b.setAttribute('aria-pressed', (b.dataset.u === 'fahrenheit') === F); });
    if (!W) return;
    var c = W.current, d = W.daily, h = W.hourly, s = sky(c.weather_code, c.is_day);
    $('ctWx').innerHTML = '<div class="ct-wxm">' + ico(s) + '<span class="t cp-num">' + deg(c.temperature_2m) + '<small>' + (F ? 'F' : 'C') + '</small></span><p><b>' + s[2] + '</b> · Feels like ' + deg(c.apparent_temperature) + '<br>High ' + deg(d.temperature_2m_max[0]) + ' · Low ' + deg(d.temperature_2m_min[0]) + '</p></div>' +
      '<dl class="ct-wxd">' + [['droplet', 'Humidity', pct(c.relative_humidity_2m)], ['wind', 'Wind', wind(c.wind_speed_10m)],
        ['umbrella', 'Chance of rain', pct(d.precipitation_probability_max[0])], ['sun-high', 'UV index today', uv(d.uv_index_max && d.uv_index_max[0])]].map(function (x) {
          return '<div><i class="ti ti-' + x[0] + '" aria-hidden="true"></i><dt>' + x[1] + '</dt><dd>' + x[2] + '</dd></div>'; }).join('') + '</dl>';
    $('ctUpd').textContent = 'Updated ' + clock(TZ, new Date(W.at)) + ' ' + abbr(TZ, new Date(W.at)) + ' · Open-Meteo';
    var t0 = c.time.slice(0, 13), i0 = Math.max(0, h.time.findIndex(function (t) { return t.slice(0, 13) === t0; })), H = '';
    for (var i = i0; i < Math.min(i0 + 24, h.time.length); i++) {
      var nd = i > i0 && h.time[i].slice(11) === '00:00';
      H += '<div class="ct-hr' + (nd ? ' day0' : '') + '" role="listitem"><b>' + (i === i0 ? 'Now' : nd ? fd(h.time[i].slice(0, 10), { weekday: 'short' }) + ' ' + hour(h.time[i]) : hour(h.time[i])) + '</b>' + ico(sky(h.weather_code[i], h.is_day[i])) +
        '<span class="t cp-num">' + deg(h.temperature_2m[i]) + '</span><span class="r"><i class="ti ti-droplet" aria-hidden="true"></i> ' + pct(h.precipitation_probability[i]) + '</span><span class="w">' + wind(h.wind_speed_10m[i]) + '</span></div>';
    }
    $('ctHrs').innerHTML = H; arrows();
    $('ctDays').innerHTML = d.time.slice(0, FAR).map(function (k, i) {
      if (d.temperature_2m_max[i] == null) return '';
      return '<li class="ct-day' + (i > 6 ? ' far' : '') + '"><span><b>' + (i ? fd(k, { weekday: 'short' }) : 'Today') + '</b> <span class="dt">' + fd(k, { day: 'numeric', month: 'short' }) + '</span></span>' + ico(sky(d.weather_code[i], 1)) +
        '<span class="t cp-num">' + deg(d.temperature_2m_max[i]) + ' <i>' + deg(d.temperature_2m_min[i]) + '</i></span><span class="r"><i class="ti ti-droplet" aria-hidden="true"></i> ' + pct(d.precipitation_probability_max[i]) + '</span><span class="w">' + wind(d.wind_speed_10m_max[i]) + '</span></li>';
    }).join('');
    $('ctFar').textContent = FAR > 7 ? 'Days 8 to 14 show the likely trend only. Check again closer to the date.' : 'Rain is the highest chance during the day.';
  }
  function uv(v) { return v == null ? '–' : Math.round(v) + ' (' + (v < 3 ? 'low' : v < 6 ? 'moderate' : v < 8 ? 'high' : v < 11 ? 'very high' : 'extreme') + ')'; }
  function loadWx() {
    fetch('https://api.open-meteo.com/v1/forecast?latitude=' + LA + '&longitude=' + LO + '&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,is_day,wind_speed_10m&hourly=temperature_2m,precipitation_probability,weather_code,is_day,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max,uv_index_max&forecast_days=14&timezone=' + encodeURIComponent(TZ))
      .then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (r) { r.at = Date.now(); W = r; paint(); })
      .catch(function () {
        if (W) return; // keep the last good reading and its time stamp
        var m = '<p class="ct-na">Live weather is unavailable right now. Please try again in a few minutes.</p>';
        $('ctWx').innerHTML = m; $('ctHrs').innerHTML = m; $('ctDays').innerHTML = '<li style="grid-column:1/-1">' + m + '</li>'; $('ctFar').textContent = '';
      });
  }
  all('.ct-unit button').forEach(function (b) { b.addEventListener('click', function () { F = b.dataset.u === 'fahrenheit'; set('wx_unit', b.dataset.u); paint(); }); });
  all('#ctLen button').forEach(function (b) { b.addEventListener('click', function () { FAR = +b.dataset.n; all('#ctLen button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); $('ctLenT').textContent = FAR + '-Day'; paint(); }); });
  var hs = $('ctHrs'), ar = all('.ct-ar button');
  function arrows() { ar[0].disabled = hs.scrollLeft < 4; ar[1].disabled = hs.scrollLeft + hs.clientWidth > hs.scrollWidth - 4; }
  ar.forEach(function (b, i) { b.addEventListener('click', function () { hs.scrollBy({ left: (i ? 1 : -1) * hs.clientWidth * .8, behavior: 'smooth' }); }); });
  hs.addEventListener('scroll', arrows, { passive: true });

  /* ---- sun and moon: standard astronomical series (Meeus), good to about a minute ---- */
  var R = Math.PI / 180, S = function (x) { return Math.sin(x * R); }, C = function (x) { return Math.cos(x * R); };
  var ML = [[0,0,1,0,6288774],[2,0,-1,0,1274027],[2,0,0,0,658314],[0,0,2,0,213618],[0,1,0,0,-185116],[0,0,0,2,-114332],[2,0,-2,0,58793],[2,-1,-1,0,57066],[2,0,1,0,53322],[2,-1,0,0,45758],[0,1,-1,0,-40923],[1,0,0,0,-34720],[0,1,1,0,-30383],[2,0,0,-2,15327],[0,0,1,2,-12528],[0,0,1,-2,10980],[4,0,-1,0,10675],[0,0,3,0,10034],[4,0,-2,0,8548],[2,1,-1,0,-7888],[2,1,0,0,-6766],[1,0,-1,0,-5163],[1,1,0,0,4987],[2,-1,1,0,4036]];
  var MB = [[0,0,0,1,5128122],[0,0,1,1,280602],[0,0,1,-1,277693],[2,0,0,-1,173237],[2,0,-1,1,55413],[2,0,-1,-1,46271],[2,0,0,1,32573],[0,0,2,1,17198],[2,0,1,-1,9266],[0,0,2,-1,8822],[2,-1,0,-1,8216]];
  var MR = [[0,0,1,0,-20905],[2,0,-1,0,-3699],[2,0,0,0,-2956],[0,0,2,0,-570],[2,0,-2,0,246],[2,-1,0,0,-205],[2,0,1,0,-171],[2,-1,-1,0,-152],[0,1,-1,0,-130],[1,0,0,0,109],[0,1,1,0,105]];
  function sky2(t) { // t in ms: longitudes, moon latitude and distance
    var T = (t / 864e5 + 2440587.5 + 69 / 86400 - 2451545) / 36525, M = 357.52911 + 35999.05029 * T, om = 125.04 - 1934.136 * T;
    var A = [297.8501921 + 445267.1114034 * T, M, 134.9633964 + 477198.8675055 * T, 93.272095 + 483202.0175233 * T], sum = function (L, f) { return L.reduce(function (a, x) { return a + x[4] * f(x[0] * A[0] + x[1] * A[1] + x[2] * A[2] + x[3] * A[3]); }, 0); };
    return { T: T, sun: 280.46646 + 36000.76983 * T + 1.9146 * S(M) + .019993 * S(2 * M) + .00029 * S(3 * M) - .00569 - .00478 * S(om), moon: 218.3164477 + 481267.88123421 * T + sum(ML, S) / 1e6 - .00478 * S(om), lat: sum(MB, S) / 1e6, dist: 385000.6 + sum(MR, C) };
  }
  function alt(t, moon) { // height above the horizon, less the rise/set threshold
    var p = sky2(t), l = moon ? p.moon : p.sun, b = moon ? p.lat : 0, e = 23.43929 - .0130042 * p.T;
    var dec = Math.asin(S(b) * C(e) + C(b) * S(e) * S(l)) / R, ra = Math.atan2(S(l) * C(e) - Math.tan(b * R) * S(e), C(l)) / R;
    var H = 280.46061837 + 360.98564736629 * (t / 864e5 + 2440587.5 - 2451545) + LO - ra;
    return Math.asin(S(LA) * S(dec) + C(LA) * C(dec) * C(H)) / R - (moon ? .7275 * Math.asin(6378.14 / p.dist) / R - .5667 : -.8333);
  }
  function root(f, a, b) { var s = f(a) > 0; while (b - a > 5e3) { var m = (a + b) / 2; if (f(m) > 0 === s) a = m; else b = m; } return (a + b) / 2; }
  function riseSet(k, moon) {
    var a = midnight(k), z = midnight(addDays(k, 1)), f = function (t) { return alt(t, moon); }, o = {}, v = f(a), up = v > 0;
    for (var t = a; t < z; t += 6e5) { var e = Math.min(t + 6e5, z), w = f(e); if (v <= 0 && w > 0 && !o.rise) o.rise = root(f, t, e); if (v > 0 && w <= 0 && !o.set) o.set = root(f, t, e); v = w; }
    if (!moon) { if (o.rise && o.set) { o.noon = (o.rise + o.set) / 2; o.len = Math.round(o.set / 6e4) - Math.round(o.rise / 6e4); } else o.up = up; }
    return o;
  }
  function age(t) { var p = sky2(t); return ((p.moon - p.sun) % 360 + 360) % 360; }
  function lit(t) { var p = sky2(t); return Math.round((1 - C(p.lat) * C(p.moon - p.sun)) * 50); }
  function next(deg, from) { var g = function (t) { return ((age(t) - deg + 540) % 360) - 180; }, t = from; for (var i = 0; i < 65; i++, t += 432e5) if (g(t) < 0 && g(t + 432e5) >= 0 && g(t) > -90) return root(g, t, t + 432e5); }
  var Q = [[0, 'New moon'], [90, 'First quarter'], [180, 'Full moon'], [270, 'Last quarter']], BET = ['Waxing crescent', 'Waxing gibbous', 'Waning gibbous', 'Waning crescent'];
  function phase(k) { var a = midnight(k), z = midnight(addDays(k, 1)); for (var i = 0; i < 4; i++) { var x = next(Q[i][0], a); if (x && x < z) return Q[i][1]; } return BET[Math.floor(age((a + z) / 2) / 90)]; }
  function at(t) { return t ? clock(TZ, new Date(t)) : 'None today'; }
  function dm(t) { return t ? fd(ymd(TZ, new Date(t)), { weekday: 'short', day: 'numeric', month: 'short' }) : '–'; }
  function moonSvg(t) {
    var a = age(t), r = 45, x = Math.abs(C(a)) * r, wax = a < 180, big = C(a) < 0, south = LA < 0; // lit limb: right when waxing in the north
    return '<g transform="translate(50 50)' + (wax === south ? ' scale(-1 1)' : '') + '"><circle class="m0" r="45"/><path class="m1" d="M0 -45A45 45 0 0 1 0 45A' + x.toFixed(1) + ' 45 0 0 ' + (big ? 1 : 0) + ' 0 -45Z"/></g>';
  }
  var SUN;
  function sunMoon() {
    var k = ymd(TZ, new Date()), m = riseSet(k, true), n = Date.now(); SUN = riseSet(k);
    $('ctSr').textContent = SUN.rise ? at(SUN.rise) : '–'; $('ctSs').textContent = SUN.set ? at(SUN.set) : '–';
    $('ctNoon').textContent = SUN.noon ? at(SUN.noon) : '–'; $('ctLen2').textContent = SUN.len ? hm(SUN.len) : '–';
    var y = riseSet(addDays(k, 1)), df = SUN.len && y.len ? y.len - SUN.len : 0;
    $('ctTmr').textContent = df ? hm(df) + (df > 0 ? ' longer' : ' shorter') : 'About the same';
    $('ctMr').textContent = at(m.rise); $('ctMs').textContent = at(m.set); $('ctPh').textContent = phase(k); $('ctLit').textContent = lit(n) + '%';
    $('ctFull').textContent = dm(next(180, n)); $('ctNew').textContent = dm(next(0, n));
    $('ctMoon').innerHTML = moonSvg(n); sunDot(); cal(k);
  }
  function sunIn() {
    var n = Date.now(), k = ymd(TZ, new Date()), s = riseSet(k), t = s.rise > n ? s.rise : s.set > n ? s.set : riseSet(addDays(k, 1)).rise;
    if (!t) { $('ctSunIn').hidden = true; return; }
    $('ctSunIn').innerHTML = '<i class="ti ti-sun' + (t === s.set ? 'set' : 'rise') + '" aria-hidden="true"></i>' + (t === s.set ? 'Sunset' : 'Sunrise') + ' in ' + (hm(Math.max(1, Math.round((t - n) / 6e4)))) + ', at ' + at(t);
  }
  function sunDot() {
    if (!SUN || !SUN.rise || !SUN.set) return;
    var f = (Date.now() - SUN.rise) / (SUN.set - SUN.rise), up = f >= 0 && f <= 1, g = Math.PI * (1 - Math.max(0, Math.min(1, f)));
    var c = $('ctDot'); c.setAttribute('cx', (100 + 88 * Math.cos(g)).toFixed(1)); c.setAttribute('cy', (74 - 60 * Math.sin(g)).toFixed(1)); c.closest('svg').classList.toggle('down', !up);
  }
  function cal(k0) {
    var h = ''; for (var i = 0; i < 14; i++) { var k = addDays(k0, i); h += '<button type="button" data-k="' + k + '" aria-pressed="' + !i + '" aria-label="' + fd(k, { weekday: 'long', day: 'numeric', month: 'long' }) + '">' + fd(k, { weekday: 'short' }) + '<b>' + fd(k, { day: 'numeric' }) + '</b>' + fd(k, { month: 'short' }) + '</button>'; }
    $('ctCal').innerHTML = h; pick(k0);
  }
  function pick(k) {
    var s = riseSet(k), m = riseSet(k, true);
    $('ctPick').innerHTML = '<h3>' + fd(k, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + '</h3><dl>' + [['Sunrise', s.rise ? at(s.rise) : '–'], ['Sunset', s.set ? at(s.set) : '–'], ['Daylight', s.len ? hm(s.len) : '–'], ['Moonrise', m.rise ? at(m.rise) : 'None'], ['Moonset', m.set ? at(m.set) : 'None'], ['Moon', phase(k)]].map(function (x) { return '<div><dt>' + x[0] + '</dt><dd>' + x[1] + '</dd></div>'; }).join('') + '</dl>';
  }
  $('ctCal').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; all('button', this).forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); pick(b.dataset.k); });

  /* ---- holidays: [date, name, region or 0, 1 = date may shift] ---- */
  function holidays() {
    var box = $('ctHol'), L = window.CT_HOLIDAYS; if (!box || !L) return;
    var t = ymd(TZ, new Date()), n = L.filter(function (h) { return h[0] >= t; }).slice(0, 5);
    box.innerHTML = n.map(function (h) {
      return '<li><div class="cp-row cp-hol"><span class="cp-d"><b>' + fd(h[0], { day: 'numeric' }) + '</b><small>' + fd(h[0], { month: 'short' }) + '</small></span><span><strong>' + esc(h[1]) + '</strong><span class="mt">' + fd(h[0], { weekday: 'long' }) + ' · ' + h[0].slice(0, 4) + (h[3] ? ' · date may shift' : '') + '</span></span><span class="cp-tag ' + (h[2] ? 'R' : 'N') + '">' + esc(h[2] || 'National') + '</span></div></li>';
    }).join('') || '<li class="cp-empty">New dates are on the way.</li>';
  }

  /* ---- events: shared file for the country, filtered to this city ---- */
  var EVI = { Cricket: 'cricket', Sport: 'run', Culture: 'sparkles', Music: 'music', Exhibition: 'building-pavilion' }, EVENTS = null;
  function range(a, b) {
    var y = a.slice(0, 4);
    if (a === b) return fd(a, { day: 'numeric', month: 'short' }) + ' ' + y;
    if (a.slice(0, 7) === b.slice(0, 7)) return fd(a, { day: 'numeric' }) + '–' + fd(b, { day: 'numeric', month: 'short' }) + ' ' + y;
    return fd(a, { day: 'numeric', month: 'short' }) + (b.slice(0, 4) !== y ? ' ' + y : '') + ' – ' + fd(b, { day: 'numeric', month: 'short' }) + ' ' + b.slice(0, 4);
  }
  function events() {
    if (!EVENTS) return;
    var t = ymd(TZ, new Date());
    $('ctEv').innerHTML = EVENTS.filter(function (e) { return e[1] >= t; }).sort(function (a, b) { return a[0] < b[0] ? -1 : 1; }).slice(0, 4).map(function (e) {
      var ext = /^https?:/.test(e[7]), when = '';
      if (/^\d\d:\d\d$/.test(e[5])) { // times in the file use the country's main zone
        var d = new Date(Date.parse(e[0] + 'T' + e[5] + ':00Z') - offset(D.evtz, noon(e[0])) * 6e4); when = ' · ' + clock(TZ, d) + ' ' + abbr(TZ, d);
      }
      return '<li><a class="cp-row cp-ev" href="' + esc(e[7]) + '"' + (ext ? ' target="_blank" rel="noopener"' : '') + '><span class="cp-ph">' +
        (e[6] ? '<img src="' + (e[6][0] === '/' ? esc(e[6]) : 'https://images.unsplash.com/' + esc(e[6]) + '?w=200&h=144&q=70&auto=format&fit=crop') + '" alt="" width="84" height="60" loading="lazy">' : '<i class="ti ti-' + (EVI[e[3]] || 'ticket') + '" aria-hidden="true"></i>') + '</span>' +
        '<span><strong>' + esc(e[2]) + '</strong><span class="mt"><b>' + (e[0] <= t && e[0] !== e[1] ? 'On now, until ' + range(e[1], e[1]) : range(e[0], e[1])) + '</b>' + when + '</span><span class="mt">' + esc(e[3]) + ' · ' + esc(e[4]) + '</span></span><i class="ti ti-' + (ext ? 'external-link' : 'arrow-right') + '" aria-hidden="true"></i></a></li>';
    }).join('');
    $('ctEvBox').hidden = !$('ctEv').children.length;
  }
  all('#ctEv [data-end]').forEach(function (li) { if (li.dataset.end < ymd(TZ, new Date())) li.remove(); });
  $('ctEvBox').hidden = !$('ctEv').children.length;
  fetch(D.events, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (s) {
    EVENTS = s.split(/\r?\n/).filter(function (l) { return /^\d{4}-\d\d-\d\d/.test(l); }).map(function (l) { return l.split('|').map(function (x) { return x.trim(); }); })
      .filter(function (e) { return e.length > 8 && e[2] && /^\d{4}-\d\d-\d\d$/.test(e[1]) && /^(https?:\/\/|\/)/.test(e[7]) && e[8].split(',').map(function (x) { return x.trim(); }).indexOf(D.slug) > -1; });
    events();
  }).catch(function () {});

  /* ---- time difference ---- */
  function diffs() {
    var n = new Date(), today = ymd(TZ, n);
    all('.cp-tz').forEach(function (r) {
      var z = r.dataset.z, m = offset(z, n) - offset(TZ, n), h = +new Intl.DateTimeFormat('en-GB', { timeZone: z, hour: '2-digit', hourCycle: 'h23' }).format(n), k = ymd(z, n);
      r.querySelector('.t').innerHTML = '<i class="' + (h >= 9 && h < 17 ? 'w' : h >= 7 && h < 22 ? 'e' : '') + '"></i>' + clock(z, n) + '<small>' + (k === today ? 'Same day' : k > today ? 'Next day' : 'Previous day') + '</small>';
      r.querySelector('.df').textContent = m ? hm(m) + (m > 0 ? ' ahead' : ' behind') : 'Same time';
    });
  }

  /* ---- photos that fail to load become an icon, never a broken image ---- */
  function broken(i) { if (!i.parentNode) return; i.parentNode.classList.add('cp-nophoto'); i.outerHTML = '<i class="ti ti-photo" aria-hidden="true"></i>'; }
  all('.cp-ph img').forEach(function (i) { if (i.complete && i.src && !i.naturalWidth && i.loading !== 'lazy') broken(i); else i.addEventListener('error', function () { broken(i); }); });

  /* ---- place popup: one dialog for the page, filled from the card that was clicked ---- */
  var pop, popCard, SUMS = {}, popT;
  function row(i, k, v, id) { return '<div' + (id ? ' id="' + id + '"' + (v ? '' : ' hidden') : '') + '><i class="ti ti-' + i + '" aria-hidden="true"></i><dt>' + k + '</dt><dd>' + v + '</dd></div>'; }
  function popTime() { var e = $('ctPopT'); if (e) { var d = new Date(); e.querySelector('dd').textContent = clock(TZ, d) + ' ' + abbr(TZ, d); } }
  function brief(s) { // whole sentences only, about 450 characters
    if (s.length < 520) return s;
    var m, re = /[a-z0-9)\]”"]{3}[.!?] (?=[A-Z“"0-9])/g, cut = 0;
    while ((m = re.exec(s)) && m.index + 4 <= 520) cut = m.index + 4;
    return cut > 80 ? s.slice(0, cut) : s.slice(0, s.lastIndexOf(' ', 480)) + '…';
  }
  function wikiInfo(url) { // short introduction and position from Wikipedia's public summary service
    if (!SUMS[url]) {
      var c = window.AbortController ? new AbortController() : null, t = c && setTimeout(function () { c.abort(); }, 7000);
      SUMS[url] = fetch(url.replace('/wiki/', '/api/rest_v1/page/summary/').replace(/[^/]+$/, function (x) { return encodeURIComponent(decodeURIComponent(x)); }), c ? { signal: c.signal } : {})
        .then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (r) { clearTimeout(t); if (r.type !== 'standard' || !r.extract) throw 0; return r; });
      SUMS[url].catch(function () { clearTimeout(t); delete SUMS[url]; });
    }
    return SUMS[url];
  }
  function makePop() {
    pop = document.createElement('dialog'); pop.className = 'ct-pop'; pop.setAttribute('aria-labelledby', 'ctPopH');
    pop.innerHTML = '<div class="ct-pop-in"><button type="button" class="ct-pop-x" aria-label="Close"><i class="ti ti-x" aria-hidden="true"></i></button><div class="ct-pop-s" id="ctPopS"></div><div class="ct-pop-f" id="ctPopF"></div></div>';
    P.appendChild(pop);
    pop.querySelector('.ct-pop-x').addEventListener('click', shut);
    pop.addEventListener('mousedown', function (e) { pop.down = e.target === pop; });
    pop.addEventListener('click', function (e) { if (e.target === pop && pop.down) shut(); });
    pop.addEventListener('cancel', function (e) { e.preventDefault(); shut(); }); // Esc, and the back gesture on Android
    pop.addEventListener('close', function () { clearTimeout(popT); pop.classList.remove('on'); lock(false); if (popCard) popCard.focus({ preventScroll: true }); popCard = null; });
  }
  function lock(on) {
    var h = document.documentElement, w = window.innerWidth - h.clientWidth;
    if (on) { h.classList.add('ct-lock'); document.body.style.paddingRight = w ? w + 'px' : ''; }
    else { h.classList.remove('ct-lock'); document.body.style.paddingRight = ''; }
  }
  function shut() { if (!pop.open) return; pop.classList.remove('on'); clearTimeout(popT); popT = setTimeout(function () { pop.close(); }, matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 240); }
  function show(b) {
    if (!pop) makePop();
    if (pop.open) return;
    var c = b.closest('.cp-place'), T = function (s) { return c.querySelector(s).textContent; }, n = T('h3'), area = T('.rg'), im = c.querySelector('.cp-ph img'), url = b.dataset.wiki, quote = b.hasAttribute('data-quote');
    var map = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(n + ', ' + PLACE + ', ' + D.country);
    popCard = b;
    $('ctPopS').innerHTML = '<div class="ct-pop-ph' + (im ? '' : ' cp-nophoto') + '">' + (im ? '' : '<i class="ti ti-photo" aria-hidden="true"></i>') + '</div><div class="ct-pop-b"><span class="ct-cat">' + esc(T('.ct-cat')) + '</span><h2 id="ctPopH">' + esc(n) + '</h2>' +
      '<p class="loc"><i class="ti ti-map-pin" aria-hidden="true"></i>' + esc((area === PLACE ? '' : area + ', ') + PLACE + (D.country === PLACE ? '' : ', ' + D.country)) + '</p><p>' + esc(T('.cp-place-b p')) + '</p>' +
      (quote ? '<section id="ctPopW" aria-busy="true"><h3>Background</h3><div class="sk"><i></i><i></i><i></i></div></section>' : '') +
      '<h3>Good to know</h3><dl class="ct-pop-d">' + row('category', 'Type', esc(T('.ct-cat'))) + row('map-pin', 'Area', esc(area)) + row('calendar-heart', 'Best time for ' + esc(PLACE), esc(D.best)) + row('clock', 'Local time', '–', 'ctPopT') + row('world-latitude', 'Coordinates', '', 'ctPopC') + '</dl></div>';
    if (im) {
      var g = new Image(), big = (im.getAttribute('srcset') || '').split(',').pop().trim().split(' ')[0];
      g.alt = im.alt; g.style.objectPosition = im.style.objectPosition; g.src = im.currentSrc || im.src;
      g.onerror = function () { var x = g.parentNode; if (x) { x.classList.add('cp-nophoto'); x.innerHTML = '<i class="ti ti-photo" aria-hidden="true"></i>'; } };
      $('ctPopS').firstChild.appendChild(g);
      if (big && big !== g.src) { var l = new Image(); l.onload = function () { g.src = big; }; l.src = big; }
    }
    $('ctPopF').innerHTML = '<a class="cp-btn pri" href="' + esc(url) + '" target="_blank" rel="noopener">Visit Wikipedia<i class="ti ti-external-link" aria-hidden="true"></i><span class="ct-sr"> about ' + esc(n) + ', opens in a new tab</span></a><a class="cp-btn" href="' + esc(map) + '" target="_blank" rel="noopener"><i class="ti ti-map-2" aria-hidden="true"></i>View on map<span class="ct-sr">, opens in a new tab</span></a>';
    popTime(); lock(true); pop.showModal(); $('ctPopS').scrollTop = 0; void pop.offsetWidth; pop.classList.add('on');
    if (quote) wikiInfo(url).then(function (r) {
      if (popCard !== b) return;
      var w = $('ctPopW'), q = r.coordinates; w.removeAttribute('aria-busy');
      w.innerHTML = '<h3>Background</h3><p>' + esc(brief(r.extract)) + '</p><p class="src">Text from Wikipedia, <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a></p>';
      if (q) { $('ctPopC').hidden = false; $('ctPopC').querySelector('dd').textContent = Math.abs(q.lat).toFixed(4) + '° ' + (q.lat < 0 ? 'S' : 'N') + ', ' + Math.abs(q.lon).toFixed(4) + '° ' + (q.lon < 0 ? 'W' : 'E'); }
    }).catch(function () { if (popCard === b && $('ctPopW')) $('ctPopW').remove(); }); // the popup still works without it
  }
  all('.ct-more').forEach(function (b) { b.addEventListener('click', function () { if (window.HTMLDialogElement) show(b); else window.open(b.dataset.wiki, '_blank', 'noopener'); }); });

  /* ---- run ---- */
  var mo = all('.cp-months li')[+ymd(TZ, new Date()).slice(5, 7) - 1]; if (mo) { mo.classList.add('now'); mo.setAttribute('aria-current', 'date'); }
  function minute() { you(); diffs(); sunDot(); sunIn(); popTime(); }
  window.onFmtChange = function () { tick(); minute(); paint(); sunMoon(); events(); };
  tick(); minute(); dst(); sunMoon(); holidays(); loadWx();
  var last = ymd(TZ, new Date());
  setInterval(function () {
    tick(); var n = new Date(); if (n.getSeconds() === 0) minute();
    var k = ymd(TZ, n); if (k !== last) { last = k; holidays(); events(); sunMoon(); dst(); }
  }, 1000);
  setInterval(function () { if (!document.hidden) loadWx(); }, 9e5);
  document.addEventListener('visibilitychange', function () { if (document.hidden) return; tick(); minute(); if (!W || Date.now() - W.at > 9e5) loadWx(); });
  if (location.hash === '#ct-debug') window.CT = { riseSet: riseSet, next: next, lit: lit, phase: phase };
  var y = $('footer-year'); if (y) y.textContent = new Date().getFullYear();
})();

#!/usr/bin/env python3
"""Builds every city page: /location/{country}/{city}/index.html

Run it from Command Prompt:   python location\\_build\\build_cities.py
One city only:                python location\\_build\\build_cities.py delhi
On Windows, first time only:  pip install tzdata

What it reads
  cities.csv, countries.csv        names, coordinates, time zones, population
  _build/cities/{country}.txt      text for each city (intro, places, travel info, FAQs)
  _build/photos.txt                which Wikimedia Commons photo belongs to which place
  _build/holidays-extra.json       holidays for countries without a /holiday/ page
  /holiday/{country}/index.html    holidays for countries that have one
  {country}/events.txt             events, shared with the country page
"""
import unicodedata
import csv, hashlib, html, json, math, os, re, sys
from datetime import date, datetime, timedelta, timezone
from urllib.parse import quote
from zoneinfo import ZoneInfo

HERE = os.path.dirname(os.path.abspath(__file__)); LOC = os.path.dirname(HERE); ROOT = os.path.dirname(LOC)
sys.path.insert(0, ROOT); from sync_header_footer import apply as sync
SITE = 'https://timezonebudy.com'; VER = '2'
E = lambda s: html.escape(str(s), quote=True)
rd = lambda p: open(p, encoding='utf-8-sig').read()
TODAY = date.today()

ABBR = {'Asia/Kolkata': {'x': 'IST'}, 'Asia/Shanghai': {'x': 'CST'}, 'Asia/Hong_Kong': {'x': 'HKT'}, 'Asia/Tokyo': {'x': 'JST'}, 'Asia/Seoul': {'x': 'KST'}, 'Asia/Singapore': {'x': 'SGT'},
  'Asia/Dubai': {'x': 'GST'}, 'Asia/Riyadh': {'x': 'AST'}, 'Asia/Jakarta': {'x': 'WIB'}, 'Asia/Makassar': {'x': 'WITA'}, 'Europe/London': {'0': 'GMT', '60': 'BST'},
  'America/New_York': {'-300': 'EST', '-240': 'EDT'}, 'America/Toronto': {'-300': 'EST', '-240': 'EDT'}, 'America/Chicago': {'-360': 'CST', '-300': 'CDT'}, 'America/Los_Angeles': {'-480': 'PST', '-420': 'PDT'},
  'America/Vancouver': {'x': 'PT'}, 'America/Edmonton': {'x': 'MT'}, 'America/Mexico_City': {'x': 'CST'}, 'America/Monterrey': {'x': 'CST'}, 'America/Cancun': {'x': 'EST'},
  'America/Sao_Paulo': {'x': 'BRT'}, 'America/Bahia': {'x': 'BRT'}, 'Australia/Sydney': {'600': 'AEST', '660': 'AEDT'}, 'Australia/Melbourne': {'600': 'AEST', '660': 'AEDT'},
  'Australia/Brisbane': {'x': 'AEST'}, 'Australia/Perth': {'x': 'AWST'}, 'Africa/Johannesburg': {'x': 'SAST'}}
for z in 'Paris Berlin Rome Madrid Amsterdam'.split(): ABBR['Europe/' + z] = {'60': 'CET', '120': 'CEST'}
FULL = {'IST': 'India Standard Time', 'CST-cn': 'China Standard Time', 'HKT': 'Hong Kong Time', 'JST': 'Japan Standard Time', 'KST': 'Korea Standard Time', 'SGT': 'Singapore Time', 'GST': 'Gulf Standard Time',
  'AST': 'Arabia Standard Time', 'WIB': 'Western Indonesia Time', 'WITA': 'Central Indonesia Time', 'GMT': 'Greenwich Mean Time', 'BST': 'British Summer Time', 'EST': 'Eastern Standard Time', 'EDT': 'Eastern Daylight Time',
  'CST': 'Central Standard Time', 'CDT': 'Central Daylight Time', 'PST': 'Pacific Standard Time', 'PDT': 'Pacific Daylight Time', 'PT': 'Pacific Time', 'MT': 'Mountain Time', 'BRT': 'Brasília Time',
  'AEST': 'Australian Eastern Standard Time', 'AEDT': 'Australian Eastern Daylight Time', 'AWST': 'Australian Western Standard Time', 'SAST': 'South Africa Standard Time', 'CET': 'Central European Time', 'CEST': 'Central European Summer Time'}
# city used in the comparison list: name, country label, flag, zone
WORLD = {'London': ('United Kingdom', 'gb', 'Europe/London'), 'New York': ('United States', 'us', 'America/New_York'), 'Dubai': ('UAE', 'ae', 'Asia/Dubai'), 'Singapore': ('Singapore', 'sg', 'Asia/Singapore'),
  'Sydney': ('Australia', 'au', 'Australia/Sydney'), 'Tokyo': ('Japan', 'jp', 'Asia/Tokyo'), 'Mumbai': ('India', 'in', 'Asia/Kolkata'), 'Paris': ('France', 'fr', 'Europe/Paris'), 'Los Angeles': ('United States', 'us', 'America/Los_Angeles'),
  'Toronto': ('Canada', 'ca', 'America/Toronto'), 'Hong Kong': ('Hong Kong', 'hk', 'Asia/Hong_Kong')}
COMPARE = {'india': 'London,New York,Dubai,Singapore,Sydney', 'united-arab-emirates': 'Mumbai,London,Singapore,New York,Sydney', 'saudi-arabia': 'London,Mumbai,New York,Dubai,Paris', 'china': 'London,New York,Sydney,Tokyo,Dubai',
  'japan': 'London,New York,Los Angeles,Singapore,Sydney', 'south-korea': 'London,New York,Los Angeles,Singapore,Sydney', 'singapore': 'London,Mumbai,Sydney,New York,Tokyo', 'indonesia': 'London,Sydney,Tokyo,Dubai,New York',
  'united-kingdom': 'New York,Los Angeles,Dubai,Mumbai,Sydney', 'united-states': 'London,Paris,Mumbai,Tokyo,Sydney', 'canada': 'London,Paris,Mumbai,Hong Kong,Sydney', 'australia': 'London,Singapore,Mumbai,New York,Tokyo',
  'brazil': 'New York,London,Paris,Los Angeles,Tokyo', 'mexico': 'New York,Los Angeles,London,Paris,Tokyo', 'south-africa': 'London,New York,Dubai,Mumbai,Sydney'}
EURO = 'London,New York,Dubai,Mumbai,Tokyo'
# hero photo from _build/photos.txt for cities without a confirmed Unsplash photo on the country page
HERO = {'brasilia': 'National Congress Palace', 'salvador': 'Historic Center of Salvador', 'calgary': 'Peace Bridge (Calgary)', 'ottawa': 'Parliament Hill', 'shenzhen': 'Ping An Finance Centre', 'guangzhou': 'Canton Tower', 'chongqing': 'Hongya Cave',
  'marseille': 'Old Port of Marseille', 'lyon': 'Vieux Lyon', 'surabaya': 'Suramadu Bridge', 'bandung': 'Gedung Sate', 'naples': 'Mount Vesuvius', 'yokohama': 'Minato Mirai 21', 'nagoya': 'Nagoya Castle', 'guadalajara': 'Guadalajara Cathedral',
  'monterrey': 'Cerro de la Silla', 'rotterdam': 'Erasmusbrug', 'the-hague': 'Binnenhof', 'jeddah': 'Jeddah Corniche', 'durban': 'Golden Mile, Durban', 'pretoria': 'Union Buildings', 'incheon': 'Songdo International Business District',
  'valencia': 'City of Arts and Sciences', 'sharjah': 'Sharjah waterfront', 'ajman': 'Ajman Museum', 'birmingham': 'Gas Street Basin', 'houston': 'Buffalo Bayou',
  'ahmedabad': 'Sabarmati Riverfront', 'pune': 'Shaniwar Wada', 'jaipur': 'Hawa Mahal', 'lucknow': 'Bara Imambara', 'kanpur': 'Kanpur Memorial Church', 'nagpur': 'Deekshabhoomi', 'visakhapatnam': 'Rushikonda Beach', 'agra': 'Taj Mahal', 'varanasi': 'Dashashwamedh Ghat'}
HERO_ALT = {'ahmedabad': 'Sabarmati Riverfront and Atal Bridge at night, Ahmedabad', 'pune': 'Shaniwar Wada, Pune', 'jaipur': 'Hawa Mahal, Jaipur', 'lucknow': 'Bara Imambara, Lucknow', 'kanpur': 'Kanpur Memorial Church', 'nagpur': 'Deekshabhoomi, Nagpur', 'visakhapatnam': 'Rushikonda Beach from the air, Visakhapatnam', 'agra': 'The Taj Mahal, Agra', 'varanasi': 'Dashashwamedh Ghat at dusk, Varanasi', 'naples': 'Mount Vesuvius above the Bay of Naples', 'houston': 'Houston skyline from Buffalo Bayou Park', 'ottawa': 'Parliament Hill above the Ottawa River', 'salvador': 'Historic centre of Salvador from above', 'marseille': 'The Old Port of Marseille', 'durban': 'Durban’s Golden Mile at sunset', 'monterrey': 'Cerro de la Silla mountain, Monterrey', 'incheon': 'Songdo Central Park, Incheon', 'jeddah': 'The Corniche in Jeddah', 'sharjah': 'The waterfront near Al Noor Mosque, Sharjah'}
# not on the World Time Map yet, so their link opens the map without picking a city
NOMAP = {'ahmedabad', 'pune', 'jaipur', 'lucknow', 'kanpur', 'nagpur', 'visakhapatnam', 'agra', 'varanasi', 'brasilia', 'chongqing', 'nice', 'frankfurt', 'venice', 'guadalajara', 'monterrey', 'valencia', 'ajman', 'edinburgh', 'liverpool'}
# tall photos whose subject is not in the middle: which part of the photo the card shows
POS = {'Al Noor Mosque (Sharjah)': '50% 74%'}
# Wikipedia article to use when it is not simply the name written in the city file. A language prefix (fr:) means there is no English article.
WIKI = {'Memorial JK': 'JK Memorial', 'Farol da Barra': 'Barra Lighthouse', 'Markthal (Rotterdam)': 'Market Hall (Rotterdam)', 'St Nicholas Orthodox Cathedral, Nice': 'Russian Orthodox Cathedral, Nice',
  'San Thome Church': 'St. Thomas Cathedral Basilica, Chennai', 'Kapaleeshwarar Temple, Mylapore': 'Kapaleeshwarar Temple', 'Heroes Monument (Surabaya)': 'Heroes Monument', 'Al Faisaliah Centre': 'Al Faisaliah Tower',
  'Al Hisn Sharjah': 'Sharjah Fort', 'Al Fahidi Historical Neighbourhood': 'Al Bastakiya', 'El Retiro Park': 'Parque del Buen Retiro', 'Cours Saleya': 'fr:Cours Saleya', 'Mercado Modelo': 'pt:Mercado Modelo', 'El Rey (archaeological site)': 'es:El Rey (sitio arqueológico)',
  'Depot Boijmans Van Beuningen': 'Museum Boijmans Van Beuningen', 'Cancún': 'Hotel Zone (Cancún)', 'Blue Souk': 'Sharjah', 'Al Qasba': 'Sharjah'}
# the article is about something wider than the place itself, so the popup links to it but does not quote it
WIDER = {'Depot Boijmans Van Beuningen', 'Cancún', 'Blue Souk', 'Al Qasba', 'Ajman'}

# ---------------------------------------------------------------- data
PHOTO = dict(l.split('|', 1) for l in rd(f'{HERE}/photos.txt').splitlines() if '|' in l and l[0] != '#')
COUNTRY = {r['slug']: r for r in csv.DictReader(rd(f'{ROOT}/countries.csv').splitlines())}
ROWS = list(csv.DictReader(rd(f'{ROOT}/cities.csv').splitlines()))
EXTRA = json.load(open(f'{HERE}/holidays-extra.json', encoding='utf-8'))
WXALL = rd(f'{ROOT}/weather/all/index.html')

def text_blocks(country):
    out = {}; cur = None
    for l in rd(f'{HERE}/cities/{country}.txt').splitlines():
        if l.startswith('@'): cur = out[l[1:].strip()] = {'p': [], 'q': []}
        elif l.startswith('p '): cur['p'].append([x.strip() for x in l[2:].split('|')])
        elif l.startswith('q '): cur['q'].append([x.strip() for x in l[2:].split('|', 1)])
        elif ':' in l: k, v = l.split(':', 1); cur[k.strip()] = v.strip()
    return out

def country_photos(country):
    """city -> (lat, lon, unsplash id, alt), as already used on the country page"""
    s = rd(f'{LOC}/{country}/index.html'); out = {}
    for m in re.finditer(r'<a class="cp-city" href="/location/[^/]+/([^/]+)/"[^>]*data-lat="([^"]+)" data-lon="([^"]+)">(.*?)</a>', s, re.S):
        i = re.search(r'photo-[0-9a-z-]+', m[4]); a = re.search(r'alt="([^"]*)"', m[4])
        out[m[1]] = (m[2], m[3], i and i[0], a and html.unescape(a[1]))
    return out

def commons(name, w):
    n = name.replace(' ', '_'); h = hashlib.md5(n.encode()).hexdigest(); q = quote(n, safe="(),!*'")
    return f'https://thumb.wikimedia.org/wikipedia/commons/thumb/{h[0]}/{h[:2]}/{q}/{w}px-{q}'
def commons_page(name): return 'https://commons.wikimedia.org/wiki/File:' + quote(name.replace(' ', '_'), safe="(),!*'")

# ---------------------------------------------------------------- time
def off(tz, d): return int(datetime(d.year, d.month, d.day, 12, tzinfo=ZoneInfo(tz)).utcoffset().total_seconds() // 60)
def utc(m): return f"UTC{'−' if m < 0 else '+'}{abs(m)//60}" + (f':{abs(m)%60:02d}' if m % 60 else '')
def ab(tz, m): z = ABBR[tz]; return z.get(str(m)) or z.get('x')
def full(tz, m): a = ab(tz, m); return FULL['CST-cn'] if tz == 'Asia/Shanghai' else FULL[a]
def changes(tz, y): return off(tz, date(y, 1, 15)) != off(tz, date(y, 7, 15))
def switch(tz, y):
    out = []; d = date(y, 1, 1)
    while d.year == y:
        a, b = off(tz, d), off(tz, d + timedelta(1))
        if a != b: out.append((d + timedelta(1), b - a))
        d += timedelta(1)
    return out
def hrs(m): m = abs(m); h, r = divmod(m, 60); return (f"{h} hour{'s' if h != 1 else ''}" if h else '') + (' ' if h and r else '') + (f'{r} minutes' if r else '')
def dl(d): return f'{d.day} {d:%B}'

def sun(lat, lon, tz, d):
    n = (datetime(d.year, d.month, d.day, 12, tzinfo=timezone.utc) - datetime(2000, 1, 1, 12, tzinfo=timezone.utc)).days - lon / 360
    M = math.radians((357.5291 + .98560028 * n) % 360); c = 1.9148 * math.sin(M) + .02 * math.sin(2 * M); L = math.radians((math.degrees(M) + c + 282.9372) % 360)
    tr = 12 - lon / 15 + (.0053 * math.sin(M) - .0069 * math.sin(2 * L)) * 24; dec = math.asin(math.sin(L) * math.sin(math.radians(23.44))); p = math.radians(lat)
    w = math.degrees(math.acos((math.sin(math.radians(-.833)) - math.sin(p) * math.sin(dec)) / (math.cos(p) * math.cos(dec)))) / 15
    o = off(tz, d) / 60; return tr - w + o, tr + w + o
def tm(h): m = round(h * 60); return f"{(m//60-1)%12+1}:{m%60:02d} {'AM' if m//60 < 12 else 'PM'}"
def about(h): m = 5 * round(h * 12); return f"{(m//60-1)%12+1}:{m%60:02d} {'AM' if m//60 < 12 else 'PM'}"
def dur(h): m = round(h * 60); return f'{m//60} hours' + (f' {m%60} minutes' if m % 60 else '')

# ---------------------------------------------------------------- holidays
SKIP = re.compile(r'^Day off|^The day preceding|^The second day|^The third day|^The fourth day|Second Day$')
SHIFT = re.compile(r"Eid|Arafah|Islamic|Isra|Prophet|Id-ul|Milad|Muharram|Ashura", re.I)
def holidays(country, slug, code):
    L = []
    f = f'{ROOT}/holiday/{country}/index.html'; page = os.path.exists(f)
    if page:
        s = rd(f); H = json.JSONDecoder().raw_decode(s[s.index('window.HOL=') + 11:])[0]; codes = [c for c in [code] + (['São Paulo Capital'] if slug == 'sao-paulo' else []) if c]
        for y in H['years'].values():
            for e in y:
                r = e.get('r')
                if 'public' in e['t'] and (not r or any(c in r for c in codes)):
                    lab = 0 if not r else ('Telangana' if code == 'TS' else H['regions'].get(next(c for c in codes if c in r), '')).replace('São Paulo Capital', 'City')
                    L.append([e['d'], e['n'], lab, int(bool(e.get('e')))])
    else:
        X = EXTRA['hong-kong' if slug == 'hong-kong' else country]
        L = [[a, b, 0, e] for a, b, _, e in X['*']] + [[a, b, 'Local', e] for a, b, _, e in X.get(slug, [])]
    L.sort(key=lambda h: (h[0], bool(h[2]))); out = []; seen = {}
    for d, n, r, e in L:
        if d < TODAY.isoformat() or SKIP.search(n): continue
        if country != 'united-states': n = n.replace('Labor Day', 'Labour Day')
        n = n.replace('Assumption Of Mary', 'Assumption of Mary')
        base = re.sub(r'\s*(\(observed\)|Holiday|\(Vaishnava\)|First Day|Alternative holiday for )\s*', ' ', n).strip(); dd = date.fromisoformat(d)
        if base in seen and (dd - seen[base]).days < 8: seen[base] = dd; continue  # one line for a run of days
        if r and any(o[0] == d and not o[2] for o in out): continue
        seen[base] = dd; out.append([d, n, r, 1 if e or SHIFT.search(n) else 0])
    return out, page

def events(country, slug):
    out = []
    for l in rd(f'{LOC}/{country}/events.txt').splitlines():
        if re.match(r'\d{4}-', l):
            e = [x.strip() for x in l.split('|')]
            if len(e) > 8 and slug in [x.strip() for x in e[8].split(',')] and e[1] >= TODAY.isoformat(): out.append(e)
    return sorted(out)[:4]
EVI = {'Cricket': 'cricket', 'Sport': 'run', 'Culture': 'sparkles', 'Music': 'music', 'Exhibition': 'building-pavilion'}
def rng(a, b):
    a, b = date.fromisoformat(a), date.fromisoformat(b)
    if a == b: return f'{a.day} {a:%b} {a.year}'
    if (a.year, a.month) == (b.year, b.month): return f'{a.day}–{b.day} {b:%b} {b.year}'
    return f'{a.day} {a:%b}' + (f' {a.year}' if a.year != b.year else '') + f' – {b.day} {b:%b} {b.year}'

# ---------------------------------------------------------------- page
MON = 'January February March April May June July August September October November December'.split()
KEY = {'B': ('b', 'best', 'Best', '#A8E0C6'), 'F': ('f', 'good', 'Good', '#DCE9B8'), 'H': ('h', 'very hot', 'Very hot', '#FFD08A'), 'R': ('r', 'wettest', 'Wettest', '#A9CDF9'), 'C': ('c', 'coldest', 'Coldest', '#C5D3E8')}
def pop(n): n = int(n); return f'About {n/1e6:.1f} million'.replace('.0 ', ' ') if n >= 1e6 else f'About {n:,}'
def coord(la, lo): return f"{abs(la):.2f}° {'N' if la >= 0 else 'S'}, {abs(lo):.2f}° {'E' if lo >= 0 else 'W'}"
def joinw(L): return L[0] if len(L) == 1 else ', '.join(L[:-1]) + ' and ' + L[-1]
def low(s): return s[0].lower() + s[1:]
def noThe(s): return re.sub(r'^The ', 'the ', s)

def build(row, T, photos, chrome):
    c = row['country_slug']; slug = row['slug']; K = COUNTRY[c]; t = T[slug]
    city = t.get('short') or t.get('name') or row['city']; country = K['country']
    the = {'united-kingdom': 'the UK', 'united-states': 'the United States', 'united-arab-emirates': 'the UAE', 'netherlands': 'the Netherlands'}.get(c, country)
    label = 'Singapore' if slug == 'singapore-city' else t['label'] if 'label' in t else f'{city}, {country}'
    flag = t.get('flag', K['cca2'].lower()); tz = row['timezone']; la, lo, uns, ualt = photos.get(slug, (row['lat'], row['lng'], None, None)); la, lo = float(la), float(lo)
    path = f'/location/{c}/{slug}/'; Y = TODAY.year + (1 if TODAY.month == 12 else 0); now = off(tz, TODAY); chg = changes(tz, Y)
    evtz = {'united-states': 'America/New_York', 'canada': 'America/Toronto', 'australia': 'Australia/Sydney', 'brazil': 'America/Sao_Paulo', 'mexico': 'America/Mexico_City', 'indonesia': 'Asia/Jakarta'}.get(c, tz)
    std, smr = min(off(tz, date(Y, 1, 15)), off(tz, date(Y, 7, 15))), max(off(tz, date(Y, 1, 15)), off(tz, date(Y, 7, 15)))
    zone = f'{ab(tz, now)} ({utc(now)})'; places = t['p']; names = [p[0] for p in places]
    siblings = [r for r in ROWS if r['country_slug'] == c and r['slug'] != slug]
    # the Time Difference Calculator knows these under another name (a plain "Valencia" opens Valencia, Venezuela)
    tdcname = {'bali-denpasar': 'Denpasar', 'cologne': 'Köln', 'frankfurt': 'Frankfurt am Main', 'mecca': 'Makkah', 'valencia': 'Europe/Madrid'}.get(slug, row['city'])

    # hero
    if uns:
        u = lambda w, q=70: f'https://images.unsplash.com/{uns}?w={w}&q={q}&auto=format&fit=crop'
        big, sset, halt, og = u(860), f'{u(480,65)} 480w, {u(860)} 860w, {u(1400,65)} 1400w', ualt, f'https://images.unsplash.com/{uns}?w=1200&h=630&q=70&auto=format&fit=crop'; credit = ''
    else:
        f = PHOTO[HERO[slug]]; big, sset, halt, og = commons(f, 960), f'{commons(f,500)} 500w, {commons(f,960)} 960w, {commons(f,1280)} 1280w', HERO_ALT.get(slug, f'{re.sub(chr(32)+"[(].*", "", HERO[slug]).split(",")[0]}, {city}'), commons(f, 1280)
        credit = f'<a href="{E(commons_page(f))}" target="_blank" rel="noopener">Page header</a>, '

    # comparisons
    comp = [n for n in COMPARE.get(c, EURO).split(',') if n != row['city'] and WORLD[n][2] != tz][:5]
    for n in ['New York', 'London', 'Tokyo', 'Singapore', 'Los Angeles', 'Dubai']:
        if len(comp) < 5 and n not in comp and n != row['city'] and WORLD[n][2] != tz: comp.append(n)

    # holidays, events
    code = t.get('code'); hol, holpage = holidays(c, slug, code)
    for h in hol:
        if h[2] == 'Local': h[2] = city if c == 'italy' else t['region'].replace('Community of ', '').replace('Valencian Community', 'Valencia')
        if h[2] == 'City': h[2] = city
    ev = events(c, slug)
    hollink = f'/holiday/{c}/' + (f'?region={code}' if code else '') if holpage else '/holiday/'

    # weather page for this city, only if the weather tool really knows it
    wslug = re.sub(r'[^a-z0-9-]', '', row['city'].lower().replace(' ', '-'))
    wxlink = f'/weather/all/#{wslug}' if re.search(rf"'{re.escape(wslug)}'\s*:\s*'", WXALL[WXALL.index('HASH_MAP'):WXALL.index('HASH_MAP') + 4000]) else '/weather/'

    # FAQs: written ones first in their topic, the rest worked out from this city's own data
    if chg:
        sw = switch(tz, Y); south = la < 0
        up = next(d for d, m in sw if m > 0); dn = next(d for d, m in sw if m < 0)
        tzA = f'{city} uses {full(tz, std)} ({ab(tz, std)}, {utc(std)}) in winter and {full(tz, smr)} ({ab(tz, smr)}, {utc(smr)}) in summer. In {Y} the clocks go ' + (f'back on {dl(dn)} and forward on {dl(up)}' if south else f'forward on {dl(up)} and back on {dl(dn)}') + '. The clock at the top of this page adjusts by itself.'
    else:
        tzA = f'{city} uses {full(tz, now)} ({ab(tz, now)}), which is {utc(now)}. It does not use daylight saving time, so the offset is the same in every month of {Y}. Gaps with places that do change their clocks, such as London and New York, still move by an hour during the year.'
    x = comp[0]; xt = WORLD[x][2]; dfs = {off(tz, date(Y, m, 20)) - off(xt, date(Y, m, 20)) for m in range(1, 13)}
    side = lambda m: 'on the same time as' if m == 0 else f"{hrs(m)} {'ahead of' if m > 0 else 'behind'}"
    if len(dfs) == 1: d0 = dfs.pop(); dA = f'{city} is {side(d0)} {x} all year. '
    else:
        j, u_ = (off(tz, date(Y, m, 20)) - off(xt, date(Y, m, 20)) for m in (1, 7)); dA = f'{city} is {side(j)} {x} in January and {side(u_)} {x} in July. The gap changes whenever either place moves its clocks. '
    j = off(tz, date(Y, 1, 20)) - off(xt, date(Y, 1, 20)); nine = (9 * 60 - j) % 1440; dy = (9 * 60 - j) // 1440
    dA += f"In January, for example, 9:00 AM in {city} is {tm(nine/60)}{' the day before' if dy < 0 else ' the next day' if dy > 0 else ''} in {x}. Use the <a href=\"/time-difference-calculator?from={quote(tdcname)}&amp;to={quote(x)}\">Time Difference Calculator</a> for other times and dates."
    ds = [(date(Y, 1, 1) + timedelta(i)) for i in range(365)]; S = [(sun(la, lo, tz, d), d) for d in ds]
    lng = max(S, key=lambda s: s[0][1] - s[0][0]); sht = min(S, key=lambda s: s[0][1] - s[0][0]); L = lambda s: s[0][1] - s[0][0]
    er, lr = min(S, key=lambda s: s[0][0]), max(S, key=lambda s: s[0][0]); es, ls = min(S, key=lambda s: s[0][1]), max(S, key=lambda s: s[0][1])
    sA = f'Over the year, sunrise in {city} moves between about {about(er[0][0])} in {er[1]:%B} and {about(lr[0][0])} in {lr[1]:%B}. Sunset ranges from around {about(es[0][1])} in {es[1]:%B} to {about(ls[0][1])} in {ls[1]:%B}. '
    sA += (f'Day length barely changes, staying close to 12 hours all year. ' if L(lng) - L(sht) < .5 else f'The longest day, near {dl(lng[1])}, has about {dur(round(L(lng)*4)/4)} of daylight, and the shortest, near {dl(sht[1])}, about {dur(round(L(sht)*4)/4)}. ') + 'Today’s exact times are in the Sun and Moon section above.'
    three = [f'{noThe(p[0])} ({p[1]})' for p in places[:3]]; rest = [noThe(n) for n in names[3:]]
    verb = ['Start with', 'The standouts are', 'Put these first:'][len(slug) % 3]
    pA = f'{verb} {joinw(three)}. ' + (f'With more time, add {joinw(rest)}. ' if rest else '') + {0: 'Popular sites can need timed tickets, so check official websites before you go.', 1: 'Opening days vary, so look up each official site when you plan.', 2: 'Group sights by area to cut down on travel.'}[len(city) % 3]
    wA = f"{t['hot'][0].upper() + t['hot'][1:]} {'are' if ' and ' in t['hot'] or ' to ' in t['hot'] else 'is'} normally the hottest time in {city}, and {low(t['cold']) if t['cold'].startswith('though') else t['cold']} the coolest. The wetter period is {low(t['wet']) if not t['wet'].split()[0] in MON else t['wet']}. See the hourly and 14-day forecast above before you pack."
    if t['wet'].startswith('Rain'): wA = wA.replace('The wetter period is rain', 'Rain')
    aA = (f"{t['air']}. " if re.search('nearest|closest', t['air']) else f"{city} is served by {t['air'].rstrip('.')}. ") + t['move']
    Q = [(f'What time zone is {city} in?', tzA), (f'What is the time difference between {city} and {x}?', dA), t['q'][0],
         (f'What is the best time to visit {city}?', f"{t['best'][0].upper() + t['best'][1:]} is usually best. {t['why']} Average conditions vary from year to year, so check the forecast closer to your trip."),
         (f'What are the hottest and coldest months in {city}?', wA), (f'What are the best places to visit in {city}?', pA), t['q'][1], t['q'][2],
         (f'Which airport serves {city}, and how do you get around?', aA), (f'What time does the sun rise and set in {city}?', sA)]
    has = lambda rx: any(re.search(rx, q[0]) for q in t['q'])
    if has(r'time zone is|GMT and BST|EST and EDT|use daylight saving time\?$|change its clocks'): Q = [q for q in Q if q[1] is not tzA]  # a written question already covers it
    if has('airport'): Q = [(f'What is the best way to get around {city}?', t['move']) if q[1] is aA else q for q in Q]
    faq = '\n'.join(f'   <details{" open" if i == 0 else ""}><summary>{E(q)}<i class="ti ti-chevron-down" aria-hidden="true"></i></summary><p>{a if "<a " in a else E(a)}</p></details>' for i, (q, a) in enumerate(Q))

    # cards
    def card(p):
        n, area, cat, wiki, desc = p; w = wiki or n; f = PHOTO[w]
        lg, _, tt = WIKI.get(w, w).rpartition(':') if re.match('(fr|pt|es):', WIKI.get(w, w)) else ('en', '', WIKI.get(w, w)); tt = quote(tt.replace(' ', '_'), safe="(),!*'")
        more = '' if lg != 'en' or w in WIDER else ' data-quote'
        return f'''   <article class="cp-place">
    <div class="cp-ph"><img src="{E(commons(f, 500))}" srcset="{E(commons(f, 500))} 500w, {E(commons(f, 960))} 960w" sizes="(max-width:640px) 80vw, 400px" alt="{E(n)}, {E(city)}" width="500" height="250" loading="lazy" decoding="async"{f' style="object-position:{POS[w]}"' if w in POS else ''}></div>
    <div class="cp-place-b"><span class="ct-cat">{E(cat)}</span><h3>{E(n)}</h3><span class="rg">{E(area)}</span><p>{E(desc)}</p><button type="button" class="ct-more" data-wiki="https://{lg}.wikipedia.org/wiki/{E(tt)}"{more} aria-haspopup="dialog" aria-label="Explore more: {E(n)}">Explore more <i class="ti ti-arrow-right" aria-hidden="true"></i></button></div>
   </article>'''
    cred = credit + ', '.join(f'<a href="{E(commons_page(PHOTO[p[3] or p[0]]))}" target="_blank" rel="noopener">{E(p[0])}</a>' for p in places)
    holrow = lambda h: f'''    <li><div class="cp-row cp-hol"><span class="cp-d"><b>{int(h[0][8:])}</b><small>{MON[int(h[0][5:7])-1][:3]}</small></span><span><strong>{E(h[1])}</strong><span class="mt">{date.fromisoformat(h[0]):%A} · {h[0][:4]}{' · date may shift' if h[3] else ''}</span></span><span class="cp-tag {'R' if h[2] else 'N'}">{E(h[2] or 'National')}</span></div></li>'''
    def evrow(e):
        ext = e[7].startswith('http'); img = f'<img src="{E(e[6] if e[6][0] == "/" else "https://images.unsplash.com/" + e[6] + "?w=200&h=144&q=70&auto=format&fit=crop")}" alt="" width="84" height="60" loading="lazy">' if e[6] else f'<i class="ti ti-{EVI.get(e[3], "ticket")}" aria-hidden="true"></i>'
        return f'''    <li data-end="{e[1]}"><a class="cp-row cp-ev" href="{E(e[7])}"{' target="_blank" rel="noopener"' if ext else ''}><span class="cp-ph">{img}</span><span><strong>{E(e[2])}</strong><span class="mt"><b>{rng(e[0], e[1])}</b></span><span class="mt">{E(e[3])} · {E(e[4])}</span></span><i class="ti ti-{'external-link' if ext else 'arrow-right'}" aria-hidden="true"></i></a></li>'''
    tzrow = lambda n: f'''    <li><a class="cp-row cp-tz" data-z="{WORLD[n][2]}" href="/time-difference-calculator?from={quote(tdcname)}&amp;to={quote(n)}"><span class="fi fi-{WORLD[n][1]}" aria-hidden="true"></span><span><strong>{n}</strong></span><span class="t cp-num">--:--</span><span class="df"></span></a></li>'''
    months = ''.join(f'<li class="{KEY[k][0]}" aria-label="{MON[i]}: {KEY[k][1]}">{MON[i][0]}</li>' for i, k in enumerate(t['months']))
    key = ''.join(f'<span style="--k:{KEY[k][3]}">{KEY[k][2]}</span>' for k in 'BFHRC' if k in t['months'])
    lang = t.get('lang') or joinw(K['language'].split('/')); curr = t.get('curr') or f"{K['currency_name']} ({K['currency_symbol']}, {K['currency_code']})"
    facts = [('flag', 'Country', f'<a href="/location/{c}/">{E(country)}</a>'), ('map-pin', 'Region', E(t['region'])), ('users', 'Population', pop(row['population'])), ('clock', 'Time zone', zone), ('coin', 'Currency', E(curr)), ('language', 'Languages', E(lang))]
    if 'area' in t: facts.append(('dimensions', 'Area', E(t['area'])))
    facts.append(('world-latitude', 'Coordinates', coord(la, lo)))
    if len(facts) % 2: facts.append(('phone', 'Dialling code', t.get('dial') or K['dial_code']))
    chips = ''.join(f'<a href="/location/{c}/{r["slug"]}/">{E(r["city"])}</a>' for r in siblings)
    if chips: chips = f'<h3 class="cp-sub" style="margin-bottom:10px">Other cities in {E(the)}</h3>\n   <nav class="cp-chips" aria-label="Other cities in {E(the)}">{chips}<a href="/location/{c}/">All about {E(the)}</a></nav>'
    else: chips = f'<h3 class="cp-sub" style="margin-bottom:10px">Nearby and popular</h3>\n   <nav class="cp-chips" aria-label="Popular cities"><a href="/location/indonesia/jakarta/">Jakarta</a><a href="/location/indonesia/bali-denpasar/">Bali</a><a href="/location/china/hong-kong/">Hong Kong</a><a href="/location/japan/tokyo/">Tokyo</a><a href="/location/singapore/">All about Singapore</a></nav>'

    title = f'Current Time in {label}: {ab(tz, now)}, Weather & Sunrise'
    if len(title) > 62: title = f'Current Time in {label}: Weather & Sunrise'
    if len(title) > 62: title = f'Current Time in {label}'
    desc = f'Live time in {city} ({ab(tz, now)}, {utc(now)}) with hourly and 14-day weather, sunrise and moon times, holidays' + (', events' if ev else '') + f' and places to visit, from {noThe(names[0])} to {noThe(names[1])}.'
    ld = [{'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [{'@type': 'ListItem', 'position': i + 1, 'name': n, 'item': SITE + u} for i, (n, u) in enumerate([('Home', '/'), ('Locations', '/location/'), (country, f'/location/{c}/'), (city, path)])]},
          {'@context': 'https://schema.org', '@type': 'City', 'name': city, 'url': SITE + path, 'image': og, 'description': t['intro'], 'geo': {'@type': 'GeoCoordinates', 'latitude': la, 'longitude': lo}, 'containedInPlace': {'@type': 'Country', 'name': country}},
          {'@context': 'https://schema.org', '@type': 'ItemList', 'name': f'Popular places to visit in {city}', 'itemListElement': [{'@type': 'ListItem', 'position': i + 1, 'item': {'@type': 'TouristAttraction', 'name': p[0], 'description': p[4], 'image': commons(PHOTO[p[3] or p[0]], 960)}} for i, p in enumerate(places)]}]
    for e in ev:
        if date.fromisoformat(e[1]) >= TODAY: ld.append({'@context': 'https://schema.org', '@type': {'Sport': 'SportsEvent', 'Cricket': 'SportsEvent', 'Music': 'MusicEvent', 'Exhibition': 'ExhibitionEvent'}.get(e[3], 'Festival'), 'name': e[2], 'startDate': e[0], 'endDate': e[1], 'url': e[7] if e[7].startswith('http') else SITE + e[7], 'location': {'@type': 'Place', 'name': e[4], 'address': {'@type': 'PostalAddress', 'addressLocality': city, 'addressCountry': K['cca2']}}})
    ldh = '\n'.join('<script type="application/ld+json">' + json.dumps(x, ensure_ascii=False).replace('</', '<\\/') + '</script>' for x in ld)
    abj = json.dumps({z: ABBR[z] for z in sorted({tz, evtz} | {WORLD[n][2] for n in comp})}, separators=(',', ':'))
    unit = '<div class="cp-seg ct-unit" role="group" aria-label="Temperature unit"><button type="button" data-u="celsius" aria-pressed="true">°C</button><button type="button" data-u="fahrenheit" aria-pressed="false">°F</button></div>'
    ic = lambda n: f'<i class="ti ti-{n}" aria-hidden="true"></i>'; go = ic('arrow-right')
    mapname = unicodedata.normalize('NFD', 'Valencia' if slug == 'valencia' else tdcname).encode('ascii', 'ignore').decode().lower()
    mapq = f'/world-time-map?city={re.sub("[^a-z0-9]+", "-", mapname)}&amp;cc={flag}' if slug not in NOMAP else '/world-time-map'
    return f'''<!DOCTYPE html>
<html lang="en">
<head>
<script>(function(){{try{{var s=localStorage.getItem('wc_theme');}}catch(e){{}}var d=s==='dark'||(!s&&matchMedia('(prefers-color-scheme:dark)').matches);document.documentElement.setAttribute('data-theme',d?'dark':'light');}})();</script>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{E(title)} | TimezoneBudy</title>
<meta name="description" content="{E(desc)}">
<link rel="canonical" href="{SITE}{path}">
<meta name="robots" content="index,follow,max-image-preview:large">
<meta property="og:type" content="website">
<meta property="og:title" content="{E(title)}">
<meta property="og:description" content="{E(desc)}">
<meta property="og:url" content="{SITE}{path}">
<meta property="og:image" content="{E(og)}">
<meta name="twitter:card" content="summary_large_image">
<link rel="preconnect" href="{'https://images.unsplash.com' if uns else 'https://thumb.wikimedia.org'}">
<link rel="preload" as="image" imagesrcset="{E(sset)}" imagesizes="(max-width:640px) 62vw, 60vw" fetchpriority="high">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&amp;display=swap" rel="stylesheet">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/flag-icons@7.2.3/css/flag-icons.min.css">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@3.11.0/dist/tabler-icons.min.css">
<link rel="stylesheet" href="/main.css?v=3">
<link rel="stylesheet" href="/footer.css?v=3">
<link rel="stylesheet" href="/pwa.css?v=2">
<link rel="stylesheet" href="/location/country.css?v=2">
<link rel="stylesheet" href="/location/city.css?v={VER}">
<link rel="manifest" href="/manifest.json">
<meta name="theme-color" content="#0d2240">
<!-- ICONS START -->
<link rel="icon" href="/favicon.ico?v=2" sizes="16x16 32x32 48x48">
<link rel="icon" href="/icons/icon-192.png?v=2" type="image/png" sizes="192x192">
<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png?v=2">
<!-- ICONS END -->
{ldh}
</head>
<body>
<div id="tzb-nav-mount" style="height:65px"></div>
<main class="cp-page ct-page" data-slug="{slug}" data-tz="{tz}" data-evtz="{evtz}" data-abbr='{abj}' data-lat="{la}" data-lon="{lo}" data-place="{E(city)}" data-country="{E(country)}" data-best="{E(t['best'][0].upper() + t['best'][1:])}" data-events="/location/{c}/events.txt">

<section class="cp-hero ct-hero">
 <div class="cp-hero-img"><img src="{E(big)}" srcset="{E(sset)}" sizes="(max-width:640px) 62vw, 60vw" alt="{E(halt)}" width="860" height="645" fetchpriority="high" style="object-position:50% 50%"></div>
 <div class="cp-w"><div class="cp-hero-in">
  <nav class="cp-crumb" aria-label="Breadcrumb"><a href="/">Home</a> › <a href="/location/">Locations</a> › <a href="/location/{c}/">{E(country)}</a> › {E(city)}</nav>
  <h1><span class="fi fi-{flag}" aria-hidden="true"></span>Current Time in {E(label)}</h1>
  <p class="cp-lede">{E(t['intro'])}</p>
 </div></div>
</section>

<div class="cp-w cp-stack ct-stack">

 <div class="ct-top">
  <section class="cp-box ct-now" aria-labelledby="h-now">
   <h2 id="h-now">Local time in {E(city)}</h2>
   <time class="cp-time cp-num" id="ctTime">--:--:--</time>
   <div class="d" id="ctDate">&nbsp;</div>
   <span class="cp-pill">{ic('clock')}<span id="ctZone">{ab(tz, now)} – {utc(now)}</span></span>
   <p id="ctYou"></p>
   <p class="ct-sunin" id="ctSunIn"></p>
   <p class="ct-dst" id="ctDst">&nbsp;</p>
  </section>
  <section class="cp-box ct-wx" aria-labelledby="h-wx">
   <div class="cp-h">{ic('temperature')}<h2 id="h-wx">Weather Now</h2>{unit}</div>
   <div id="ctWx" aria-live="polite"><p class="ct-na">Loading live weather…</p></div>
   <p class="ct-upd" id="ctUpd"></p>
  </section>
  <section class="cp-box" aria-labelledby="h-glance">
   <div class="cp-h">{ic('info-circle')}<h2 id="h-glance">{E(city)} at a Glance</h2></div>
   <dl class="cp-facts">
{chr(10).join(f"    <div>{ic(i)}<dt>{k}</dt><dd>{v}</dd></div>" for i, k, v in facts)}
   </dl>
  </section>
 </div>

 <div class="ct-fc">
  <section class="cp-box" aria-labelledby="h-hr">
   <div class="cp-h">{ic('clock-hour-4')}<h2 id="h-hr">Next 24 Hours</h2><div class="ct-ar"><button type="button" aria-label="Earlier hours" disabled>{ic('chevron-left')}</button><button type="button" aria-label="Later hours">{ic('chevron-right')}</button></div></div>
   <div class="ct-scroll" id="ctHrs" role="list" tabindex="0" aria-label="Hourly forecast for {E(city)}"><p class="ct-na" style="flex:1">Loading…</p></div>
   <div class="ct-foot"><span>All hours are {E(city)} time.</span></div>
  </section>
  <section class="cp-box" aria-labelledby="h-7d">
   <div class="cp-h">{ic('calendar-week')}<h2 id="h-7d"><span id="ctLenT">7-Day</span> Forecast</h2><div class="cp-seg" id="ctLen" role="group" aria-label="Forecast length"><button type="button" data-n="7" aria-pressed="true">7 days</button><button type="button" data-n="14" aria-pressed="false">14 days</button></div></div>
   <ul class="ct-days" id="ctDays"><li style="grid-column:1/-1"><p class="ct-na">Loading…</p></li></ul>
   <div class="ct-foot"><span id="ctFar"></span><a class="cp-all" href="{wxlink}">{'View ' + E(city) + ' on the weather page' if wxlink != '/weather/' else 'World weather'} {go}</a></div>
  </section>
 </div>

 <div class="ct-sm">
  <section class="cp-box ct-sun" aria-labelledby="h-sun">
   <div class="cp-h">{ic('sun')}<h2 id="h-sun">Sunrise and Sunset</h2></div>
   <svg class="ct-arc" viewBox="0 0 200 84" role="img" aria-label="Where the sun is between sunrise and sunset"><path class="p" d="M12 74A88 60 0 0 1 188 74"/><path class="g" d="M2 74H198"/><circle id="ctDot" cx="12" cy="74" r="9"/></svg>
   <div class="ct-pair"><div><b class="cp-num" id="ctSr">--:--</b><span>Sunrise</span></div><div><b class="cp-num" id="ctSs">--:--</b><span>Sunset</span></div></div>
   <dl class="ct-kv"><div><dt>Daylight</dt><dd id="ctLen2">–</dd></div><div><dt>Solar noon</dt><dd id="ctNoon">–</dd></div><div><dt>Tomorrow</dt><dd id="ctTmr">–</dd></div></dl>
  </section>
  <section class="cp-box" aria-labelledby="h-moon">
   <div class="cp-h">{ic('moon')}<h2 id="h-moon">Moonrise and Moonset</h2></div>
   <svg class="ct-moon" id="ctMoon" viewBox="0 0 100 100" aria-hidden="true"></svg>
   <div class="ct-pair"><div><b class="cp-num" id="ctMr">--:--</b><span>Moonrise</span></div><div><b class="cp-num" id="ctMs">--:--</b><span>Moonset</span></div></div>
   <dl class="ct-kv"><div><dt id="ctPh">Moon phase</dt><dd><span id="ctLit">–</span> lit</dd></div><div><dt>Next full moon</dt><dd id="ctFull">–</dd></div><div><dt>Next new moon</dt><dd id="ctNew">–</dd></div></dl>
  </section>
  <section class="cp-box" aria-labelledby="h-cal">
   <div class="cp-h">{ic('calendar')}<h2 id="h-cal">14-Day Sun and Moon Calendar</h2></div>
   <div class="ct-cal" id="ctCal" role="group" aria-label="Choose a date"></div>
   <div class="ct-pick" id="ctPick" aria-live="polite"></div>
   <div class="cp-links"><a class="cp-btn" href="/sunmoon">{ic('sun-moon')}Open the Sun &amp; Moon tool</a></div>
  </section>
 </div>

 <section class="cp-box" aria-labelledby="h-places">
  <div class="cp-h">{ic('photo')}<h2 id="h-places">Popular Places to Visit in {E(city)}</h2></div>
  <div class="cp-places ct-places" data-n="{len(places)}">
{chr(10).join(card(p) for p in places)}
  </div>
  <details class="ct-cred"><summary>Photo credits and licences</summary><p>Photos are from Wikimedia Commons. Open a link for the photographer and licence: {cred}.</p></details>
 </section>

 <div class="ct-three">
  <section class="cp-box y" aria-labelledby="h-hol">
   <div class="cp-h">{ic('calendar-event')}<h2 id="h-hol">Upcoming Public Holidays in {E(city)}</h2></div>
   <ul class="cp-rows" id="ctHol">
{chr(10).join(holrow(h) for h in hol[:5])}
   </ul>
   <div class="cp-links"><a class="cp-btn" href="{hollink}">{ic('calendar')}{f'All holidays in {E(the)}' if holpage else 'World holiday calendar'}</a></div>
  </section>
  <section class="cp-box v" id="ctEvBox" aria-labelledby="h-ev"{'' if ev else ' hidden'}>
   <div class="cp-h">{ic('ticket')}<h2 id="h-ev">Upcoming Events in {E(city)}</h2></div>
   <ul class="cp-rows" id="ctEv">
{chr(10).join(evrow(e) for e in ev)}
   </ul>
   <div class="cp-links"><a class="cp-btn" href="/events/">{ic('ticket')}All events</a></div>
  </section>
  <section class="cp-box g" aria-labelledby="h-diff">
   <div class="cp-h">{ic('world')}<h2 id="h-diff">{E(city)} Time Difference</h2></div>
   <ul class="cp-rows">
{chr(10).join(tzrow(n) for n in comp)}
   </ul>
   <div class="cp-key"><span style="--k:#16996A">Office hours</span><span style="--k:#E8930C">Awake</span><span style="--k:#8A97AD">Night</span></div>
   <div class="cp-links"><a class="cp-btn pri" href="/time-difference-calculator?from={quote(tdcname)}">{ic('arrows-left-right')}Compare another city</a></div>
  </section>
 </div>

 <section class="cp-box" aria-labelledby="h-info">
  <div class="cp-h">{ic('compass')}<h2 id="h-info">Planning a Visit to {E(city)}</h2></div>
  <div class="ct-info">
   <div class="wide"><h3>{ic('calendar-heart')}Best time: {E(t['best'])}</h3><p>{E(t['why'])}</p><ol class="cp-months">{months}</ol><div class="cp-key">{key}</div></div>
   <div><h3>{ic('plane')}Airport</h3><p>{E(t['air'])}</p></div>
   <div><h3>{ic('train')}Getting around</h3><p>{E(t['move'])}</p></div>
   <div><h3>{ic('building-skyscraper')}Areas to know</h3><p>{E(t['stay'])}</p></div>
   <div><h3>{ic('tools-kitchen-2')}What to eat</h3><p>{E(t['eat'])}</p></div>
  </div>
 </section>

 <div class="cp-two ct-end">
  <section class="cp-box cp-faq" aria-labelledby="h-faq">
   <div class="cp-h">{ic('help-circle')}<h2 id="h-faq">{E(city)} FAQs</h2></div>
{faq}
  </section>
  <section class="cp-box" aria-labelledby="h-more">
   <div class="cp-h">{ic('apps')}<h2 id="h-more">Explore More on TimezoneBudy</h2></div>
   <nav class="cp-tools" aria-label="Tools">
    <a href="/world-clock/">{ic('clock')}World Clock</a>
    <a href="/converter">{ic('arrows-exchange')}Time Zone Converter</a>
    <a href="/converter#meeting">{ic('users')}Meeting Planner</a>
    <a href="{mapq}">{ic('map-2')}World Time Map</a>
    <a href="/sunmoon">{ic('sun-moon')}Sun &amp; Moon</a>
    <a href="/weather/">{ic('cloud')}Weather</a>
    <a href="/holiday/">{ic('calendar-event')}Holidays</a>
    <a href="/events/">{ic('ticket')}Events</a>
   </nav>
   {chips}
  </section>
 </div>
</div>
</main>
{chrome}
<script src="/nav.js?v=4"></script>
<script>window.CT_HOLIDAYS={json.dumps(hol, ensure_ascii=False, separators=(',', ':'))};</script>
<script src="/location/city.js?v={VER}"></script>
<script src="/pwa-install.js" defer></script>
</body>
</html>
'''

def main():
    only = set(sys.argv[1:]); s = rd(f'{LOC}/india/index.html'); chrome = s[s.index('<nav class="v2-dock"'):s.index('</nav>', s.index('<nav class="v2-dock"')) + 6] + '\n<footer class="site-footer"></footer>'  # same dock as the country pages; sync() adds the shared header and footer
    texts, photos, n = {}, {}, 0
    for r in ROWS:
        c = r['country_slug']
        if only and r['slug'] not in only: continue
        if c not in texts: texts[c], photos[c] = text_blocks(c), country_photos(c)
        if r['slug'] not in texts[c]: print('No text yet for', r['slug'], '- skipped'); continue
        d = f"{LOC}/{c}/{r['slug']}"; os.makedirs(d, exist_ok=True)
        open(f'{d}/index.html', 'w', encoding='utf-8', newline='\n').write(sync(build(r, texts[c], photos[c], chrome), f"/location/{c}/{r['slug']}/")); n += 1
    print(n, 'city pages built')

if __name__ == '__main__': main()

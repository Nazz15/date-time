#!/usr/bin/env python3
"""Author pages and bylines for the blog.

    python sync_authors.py

Run it from the repo folder after adding a blog article or changing a profile below.
It is safe to run as often as you like. It
  1. writes the byline, author box, meta tags and author schema into every article
  2. adds author names to the article cards and schema on /blog/
  3. rebuilds /author/<slug>/ for each author, with the list of their articles
  4. keeps the author pages in sitemap-blog.xml

New article? Add its folder name to one author's "articles" list, then run this.
Keep this file in the repo (it is not a one-off patch).
"""
import datetime, html, json, os, re, sys
from sync_header_footer import apply, read

ROOT = os.path.dirname(os.path.abspath(__file__))
SITE = 'https://timezonebudy.com'
CSS = '/blog/blog.css?v=4'

AUTHORS = {
    'jazz': {
        'name': 'Jazz',
        'role': 'Time Standards and Daylight Saving Writer',
        'title': 'Jazz, Time Standards & Daylight Saving Writer | TimezoneBuddy',
        'desc': 'Jazz writes TimezoneBuddy guides on UTC, GMT, daylight saving and time zone abbreviations. See topics covered and every article by Jazz.',
        'intro': 'Jazz writes about how clocks are set and named: UTC and GMT, daylight saving, and the abbreviations people mix up.',
        'short': 'Writes about UTC, GMT, daylight saving and time zone abbreviations.',
        'about': [
            'Jazz covers the basics that everything else on TimezoneBuddy rests on. What is UTC? Is 12 AM midnight or noon? Why does a meeting invite that says EST in July cause trouble? These guides give the short answer first, then explain the reason behind it.',
            'Jazz also looks after the daylight saving guides, including the <a href="/blog/daylight-saving-time-clock-change-dates/">clock change dates for 2027</a> and the <a href="/blog/which-us-states-dont-observe-dst/">US states that never change their clocks</a>.'],
        'expertise': ['UTC and GMT', 'Daylight saving time', 'Time zone abbreviations', 'UTC offsets', '12-hour and 24-hour time', 'Device time settings'],
        'topics': [
            ('Time standards', 'what <a href="/blog/what-is-utc/">UTC</a> is, and how <a href="/blog/utc-vs-gmt/">UTC and GMT</a> differ.'),
            ('Daylight saving', '<a href="/blog/daylight-saving-time-clock-change-dates/">when the clocks change</a> and who does not change them.'),
            ('Abbreviations', '<a href="/blog/est-vs-edt-vs-et/">EST, EDT and ET</a>, <a href="/blog/gmt-vs-bst/">GMT and BST</a>, and the three meanings of <a href="/blog/what-does-ist-mean/">IST</a>.'),
            ('Everyday basics', '<a href="/blog/what-is-a-time-zone/">how time zones work</a> and <a href="/blog/how-to-find-your-time-zone/">how to find yours</a>.')],
        'focus': 'Time standards, daylight saving, abbreviations',
        # Real background only: jobs, years, qualifications. One line each, shown under "Relevant experience".
        'experience': [],
        # Real profile links only, e.g. 'https://www.linkedin.com/in/...'. Shown on the page and added to the schema.
        'links': [],
        'tools': [('/world-clock/', 'World Clock'), ('/converter', 'Time Zone Converter'), ('/sunmoon', 'Sun &amp; Moon')],
        'articles': ['what-is-utc', 'utc-vs-gmt', 'what-is-a-time-zone', 'is-12-am-midnight-or-noon', 'how-to-find-your-time-zone',
                     'est-vs-edt-vs-et', 'gmt-vs-bst', 'what-does-ist-mean', 'which-us-states-dont-observe-dst',
                     'daylight-saving-time-clock-change-dates'],
    },
    'david': {
        'name': 'David',
        'role': 'World Time and Scheduling Writer',
        'title': 'David, World Time & Scheduling Writer | TimezoneBuddy',
        'desc': 'David writes TimezoneBuddy guides on country time zones, city time differences, conversions and meeting times. See topics and every article by David.',
        'intro': 'David writes about time around the world: how countries choose their zones, how far apart cities are, and how to schedule across them.',
        'short': 'Writes about country time zones, time conversions and scheduling across cities.',
        'about': [
            'David covers time zones as people meet them in real life: booking a call between London and Mumbai, landing in Dubai, or working out whether it is already tomorrow in Sydney. These guides lean on worked examples and conversion tables.',
            'David also writes the country explainers, such as <a href="/blog/why-china-has-one-time-zone/">why China has only one time zone</a> and <a href="/blog/why-india-has-a-30-minute-time-zone-offset/">why India sits on a half hour</a>.'],
        'expertise': ['Time zone conversion', 'City time differences', 'International meetings', 'Country time zones', 'International Date Line', 'Half-hour offsets'],
        'topics': [
            ('Conversions', '<a href="/blog/how-to-convert-time-zones/">converting between zones</a> and the common <a href="/blog/pst-to-est-time-zone-conversions/">PST, EST, GMT and IST</a> sums.'),
            ('Scheduling', '<a href="/blog/best-time-for-international-meeting/">meeting times</a> that work across cities, and the <a href="/blog/time-difference-between-major-cities/">gaps between major cities</a>.'),
            ('Countries', '<a href="/blog/how-many-time-zones-in-the-us/">the US</a>, <a href="/blog/why-china-has-one-time-zone/">China</a>, <a href="/blog/why-india-has-a-30-minute-time-zone-offset/">India</a> and <a href="/blog/what-time-zone-is-dubai-uae/">Dubai</a>.'),
            ('The world map', '<a href="/blog/how-many-time-zones-are-there-in-the-world/">how many zones there are</a> and <a href="/blog/international-date-line-explained/">where the date changes</a>.')],
        'focus': 'Countries, conversions, scheduling',
        'experience': [],
        'links': [],
        'tools': [('/time-difference-calculator', 'Time Difference Calculator'), ('/converter#meeting', 'Meeting Planner'), ('/world-time-map', 'World Time Map')],
        'articles': ['how-to-convert-time-zones', 'pst-to-est-time-zone-conversions', 'time-difference-between-major-cities',
                     'best-time-for-international-meeting', 'how-many-time-zones-are-there-in-the-world', 'how-many-time-zones-in-the-us',
                     'international-date-line-explained', 'why-china-has-one-time-zone', 'why-india-has-a-30-minute-time-zone-offset',
                     'what-time-zone-is-dubai-uae'],
    },
}

esc = lambda s: html.escape(s, quote=True)
LD = re.compile(r'(<script type="application/ld\+json">)(.*?)(</script>)', re.S)
BOX = re.compile(r'<div class="bl-author">.*?</div></div></div>\n?', re.S)
META = re.compile(r'<meta (?:name="author"|property="article:author")[^>]*>\n?')

def one(rx, repl, t, what):
    t, n = re.subn(rx, lambda m: repl(m) if callable(repl) else repl, t, count=1, flags=re.S)
    if not n: raise ValueError('could not find ' + what)
    return t

def write(p, t):
    old = read(p) if os.path.exists(p) else None
    if old == t: return 0
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, 'w', encoding='utf-8', newline='') as f: f.write(t)
    return 1

def person(slug):
    u = f'{SITE}/author/{slug}/'
    return {'@type': 'Person', '@id': u + '#person', 'name': AUTHORS[slug]['name'], 'url': u}

def dumps(d): return json.dumps(d, ensure_ascii=False).replace('</', '<\\/')

def nice(iso):
    d = datetime.date.fromisoformat(iso); return f'{d.day} {d:%b %Y}'

def article(t, slug):
    """Return article HTML with this author in place, plus the details used on cards."""
    a = AUTHORS[slug]; url = f'/author/{slug}/'; info = {}
    def ld(m):
        d = json.loads(m.group(2)); g = next(x for x in d['@graph'] if x['@type'] == 'BlogPosting')
        info.update(title=g['headline'], date=g['datePublished'], section=g['articleSection'], url=g['mainEntityOfPage'], img=g['image'])
        out = {}
        for k, v in g.items():
            if k == 'author': continue
            if k == 'publisher': out['author'] = person(slug)
            out[k] = v
        g.clear(); g.update(out); return m.group(1) + dumps(d) + m.group(3)
    t = LD.sub(ld, t, count=1)
    if not info: raise ValueError('no article schema')
    t = META.sub('', t)
    t = one(r'<meta property="article:published_time"[^>]*>\n', lambda m: m.group(0) + f'<meta property="article:author" content="{SITE}{url}">\n<meta name="author" content="{a["name"]}">\n', t, 'published_time tag')
    t = one(r'<div class="bl-byline">.*?<span>(?:· )?Updated',
            f'<div class="bl-byline"><span class="bl-av" aria-hidden="true">{a["name"][0]}</span><span>By <a class="bl-by" rel="author" href="{url}">{a["name"]}</a></span><span>· Updated', t, 'byline')
    t = BOX.sub('', t)
    box = (f'<div class="bl-author"><span class="bl-av" aria-hidden="true">{a["name"][0]}</span><div><b><a class="bl-by" rel="author" href="{url}">{a["name"]}</a></b>'
           f'<div class="bl-meta">{a["short"]} <a href="{url}">More from {a["name"]} →</a></div></div></div>\n')
    t = one(r'<div class="bl-tags">[^\n]*\n', lambda m: m.group(0) + box, t, 'tags')
    info['read'] = re.search(r'(\d+ min read)</span><button', t).group(1)
    return t.replace(re.search(r'/blog/blog\.css\?v=\d+', t).group(0), CSS), info

def hub(t, who):
    def ld(m):
        d = json.loads(m.group(2))
        for p in d['@graph'][0]['blogPost']:
            s = p['url'].rstrip('/').split('/')[-1]
            if s in who: p['author'] = person(who[s])
        return m.group(1) + dumps(d) + m.group(3)
    t = LD.sub(ld, t, count=1)
    def card(m):
        s = m.group(2)
        if s not in who: return m.group(0)
        return re.sub(r'<span class="bl-meta">(?:By [^·<]+ · )?', f'<span class="bl-meta">By {AUTHORS[who[s]]["name"]} · ', m.group(0), count=1)
    t = re.sub(r'(<a class="bl-card[^"]*" href="/blog/([^/"]+)/".*?</a>)', card, t, flags=re.S)
    return re.sub(r'/blog/blog\.css\?v=\d+', CSS, t)

def page(slug, arts):
    a = AUTHORS[slug]; n = a['name']; url = f'{SITE}/author/{slug}/'
    arts = sorted(arts, key=lambda x: x['date'], reverse=True); first = datetime.date.fromisoformat(arts[-1]['date'])
    count = f'{len(arts)} article' + ('' if len(arts) == 1 else 's')
    me = dict(person(slug), jobTitle=a['role'], description=a['intro'], knowsAbout=a['expertise'],
              worksFor={'@type': 'Organization', 'name': 'TimezoneBuddy', 'url': SITE})
    if a['links']: me['sameAs'] = a['links']
    ld = {'@context': 'https://schema.org', '@graph': [
        {'@type': 'ProfilePage', '@id': url, 'url': url, 'name': a['title'], 'description': a['desc'], 'inLanguage': 'en', 'mainEntity': me},
        {'@type': 'BreadcrumbList', 'itemListElement': [
            {'@type': 'ListItem', 'position': i, 'name': x, 'item': SITE + y} for i, (x, y) in enumerate([('Home', '/'), ('Blog', '/blog/'), (n, f'/author/{slug}/')], 1)]},
        {'@type': 'ItemList', 'name': f'Articles by {n}', 'numberOfItems': len(arts), 'itemListElement': [
            {'@type': 'ListItem', 'position': i, 'url': x['url'], 'name': x['title']} for i, x in enumerate(arts, 1)]}]}
    cards = ''.join(f'<a class="bl-card" href="{x["url"][len(SITE):]}"><div class="bl-img"><img src="{x["img"][len(SITE):]}" alt="" width="1200" height="630" loading="lazy"></div>'
                    f'<div class="b"><span class="bl-tag">{esc(x["section"])}</span><h3>{esc(x["title"])}</h3><span class="bl-meta">{x["read"]} · {nice(x["date"])}</span></div></a>' for x in arts)
    exp = ''.join(f'<li>{x}</li>' for x in a['experience'] + [
        f'{count} published on TimezoneBuddy since {first:%B %Y}.', f'Main subjects: {a["focus"][0].lower() + a["focus"][1:]}.'])
    links = ''.join(f'<a href="{esc(x)}" rel="me noopener" target="_blank">{esc(re.sub(r"^https?://(www.)?", "", x).split("/")[0])}</a>' for x in a['links'])
    home = read(os.path.join(ROOT, 'blog', 'index.html'))
    theme = re.search(r'<script>.*?</script>', home, re.S).group(0)
    t = f'''<!doctype html>
<html lang="en">
<head>
{theme}
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{esc(a["title"])}</title>
<meta name="description" content="{esc(a["desc"])}">
<link rel="canonical" href="{url}">
<meta name="robots" content="index,follow,max-image-preview:large">
<meta property="og:site_name" content="TimezoneBuddy">
<meta property="og:type" content="profile">
<meta property="og:title" content="{esc(a["title"])}">
<meta property="og:description" content="{esc(a["desc"])}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{SITE}/icons/icon-512.png">
<meta name="twitter:card" content="summary">
<script type="application/ld+json">{dumps(ld)}</script>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Merriweather:wght@400;700&display=swap">
<link rel="stylesheet" href="{CSS}">
</head>
<body>
<header></header>
<main>
<section class="bl-hubhero"><div class="bl-w bl-ahead"><span class="bl-av" aria-hidden="true">{n[0]}</span><div><div class="bl-crumb2"><a href="/">Home</a> › <a href="/blog/">Blog</a> › {n}</div><h1>{n}</h1><b>{a["role"]}</b><p>{a["intro"]}</p></div></div></section>
<div class="bl-w bl-agrid">
<div class="bl-body bl-amain">
<section><h2>About {n}</h2>{"".join(f"<p>{p}</p>" for p in a["about"])}</section>
<section><h2>Areas of expertise</h2><ul class="bl-tags">{"".join(f'<li class="bl-exp">{x}</li>' for x in a["expertise"])}</ul></section>
<section><h2>What {n} covers</h2><ul>{"".join(f"<li><b>{x}:</b> {y}</li>" for x, y in a["topics"])}</ul></section>
<section><h2>Relevant experience</h2><ul>{exp}</ul></section>
<section><h2>How the guides are put together</h2><p>Each guide opens with a quick answer, then moves on to examples, tables and common questions. Many also include live clocks, which use the time zone data in your own browser, so they stay right when the clocks change.</p></section>
<section><h2>Corrections</h2><p>Spotted something wrong or out of date? <a href="/contact">Send us a message</a> with the article name and we will look into it.</p></section>
</div>
<aside class="bl-aside">
<div class="bl-tools bl-glance"><b>AT A GLANCE</b><dl><dt>Role</dt><dd>{a["role"]}</dd><dt>Focus</dt><dd>{a["focus"]}</dd><dt>Published</dt><dd><a href="#articles">{count}</a></dd></dl>{links}</div>
<div class="bl-tools"><b>TOOLS FOR THESE TOPICS</b>{"".join(f'<a href="{u}">{x}</a>' for u, x in a["tools"])}</div>
<div class="bl-tools"><b>EXPLORE</b><a href="/blog/">All blog articles</a>{"".join(f'<a href="/author/{s}/">More from {b["name"]}</a>' for s, b in AUTHORS.items() if s != slug)}<a href="/about">About TimezoneBuddy</a></div>
</aside>
</div>
<section class="bl-more" id="articles"><div class="bl-w"><h2>Articles by {n} ({len(arts)})</h2><div class="bl-cards">{cards}</div></div></section>
</main>
<footer></footer>
</body>
</html>
'''
    return apply(t, f'/author/{slug}/')

def main():
    who = {}
    for s, a in AUTHORS.items():
        for x in a['articles']:
            if x in who: sys.exit(f'{x} is listed under two authors')
            who[x] = s
    blog = os.path.join(ROOT, 'blog')
    found = sorted(d for d in os.listdir(blog) if os.path.isfile(os.path.join(blog, d, 'index.html')))
    missing = [d for d in found if d not in who]; gone = [x for x in who if x not in found]
    if missing or gone:
        for x in missing: print('NO AUTHOR YET  ', x)
        for x in gone: print('NO SUCH ARTICLE', x)
        sys.exit('Nothing changed. Fix the "articles" lists in sync_authors.py and run it again.')
    # work everything out first, so an error leaves the site untouched
    out = []; arts = {s: [] for s in AUTHORS}
    for x in found:
        p = os.path.join(blog, x, 'index.html')
        try: t, info = article(read(p), who[x])
        except (ValueError, AttributeError, KeyError) as e: sys.exit(f'Nothing changed. {x}: {e}')
        out.append((p, t)); arts[who[x]].append(info)
    p = os.path.join(blog, 'index.html'); out.append((p, hub(read(p), who)))
    for s in AUTHORS: out.append((os.path.join(ROOT, 'author', s, 'index.html'), page(s, arts[s])))
    p = os.path.join(ROOT, 'sitemap-blog.xml'); t = read(p)
    for s in AUTHORS:
        loc = f'<loc>{SITE}/author/{s}/</loc>'; last = max(i['date'] for i in arts[s])
        t = re.sub(r'<url>' + re.escape(loc) + r'.*?</url>', '', t)
        t = t.replace('</urlset>', f'<url>{loc}<lastmod>{last}</lastmod></url></urlset>')
    out.append((p, t))
    print(sum(write(p, t) for p, t in out), 'files updated,', ', '.join(f'{AUTHORS[s]["name"]}: {len(v)} articles' for s, v in arts.items()))

if __name__ == '__main__': main()

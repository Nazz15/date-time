#!/usr/bin/env python3
"""Copies the homepage header, footer, favicon and analytics blocks into every page of the site.

index.html is the master copy. Change the header or footer there, then run
    python sync_header_footer.py
from the repo folder. It is safe to run as often as you like.

Also run it after adding a new page. Pages that still have an older header or
footer are converted. Keep this file in the repo (it is not a one-off patch).
"""
import os, re, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
SKIP_DIRS = {'.git', 'output', 'node_modules', '_build'}
SKIP = {'index.html', 'admin.html', 'theme-init-snippet.html'}
CSS, JS = '/shell.css?v=2', '/nav.js?v=5'

H = re.compile(r'<!-- SITE HEADER START.*?<!-- SITE HEADER END -->', re.S)
F = re.compile(r'<!-- SITE FOOTER START.*?<!-- SITE FOOTER END -->', re.S)
A = re.compile(r'<!-- ANALYTICS START.*?<!-- ANALYTICS END -->\n?', re.S)  # Tag Manager + consent
I = re.compile(r'<!-- ICONS START.*?<!-- ICONS END -->\n?', re.S)  # favicon links
OLD_I = re.compile(r'[ \t]*<link rel="(?:shortcut icon|icon|apple-touch-icon)" href="[^"]*"[^>]*>\r?\n?')
# older headers and footers, only used the first time a page is converted
OLD_H = re.compile(r'<nav class="topnav".*?</nav>|<div id="tzb-nav-mount"[^>]*></div>|<header id="tzb-nav"></header>|<header(?: class="bl-hd")?>.*?</header>', re.S)
OLD_F = re.compile(r'<footer(?: class="(?:site-footer|bl-ft|wx-footer|wa-footer)")?>.*?</footer>', re.S)

THEME = '''<script>
(function() {
  var saved = localStorage.getItem('wc_theme');
  var isDark = saved === 'dark' ||
    (!saved && matchMedia('(prefers-color-scheme:dark)').matches);
  document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
})();
</script>'''
LINKS = [('family=Inter', 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap'),
         ('flag-icons', 'https://cdn.jsdelivr.net/npm/flag-icons@7.2.3/css/flag-icons.min.css'),
         ('tabler-icons', 'https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@3.11.0/dist/tabler-icons.min.css')]
# which menu item is highlighted for each part of the site
SECTION = {'tools': '/tools', 'converter': '/tools', 'time-difference-calculator': '/tools', 'world-time-map': '/tools',
           'world-clock': '/world-clock/', 'location': '/world-clock/', 'sunmoon': '/sunmoon', 'weather': '/weather',
           'holiday': '/holiday/', 'events': '/events/', 'blog': '/blog/', 'author': '/blog/'}

def read(p):
    with open(p, encoding='utf-8', newline='') as f: return f.read()

def master():
    home = read(os.path.join(ROOT, 'index.html'))
    return H.search(home).group(0), F.search(home).group(0)

def analytics():
    m = A.search(read(os.path.join(ROOT, 'index.html')))
    return m.group(0).rstrip('\n') + '\n' if m else ''

def icons():
    m = I.search(read(os.path.join(ROOT, 'index.html')))
    return m.group(0).rstrip('\n') + '\n' if m else ''

def mark(header, url):
    """Highlight the current section and page in the menu."""
    top = SECTION.get(url.strip('/').split('/')[0])
    if top: header = re.sub(r'(<li>)<a href="%s">(?=[^<]*(?:<i class="ti ti-chevron-down"[^>]*></i>)?</a>)' % re.escape(top), r'\1<a class="cur" href="%s">' % top, header)
    def cur(m): return m.group(0) + ' aria-current="page"' if m.group(1).strip('/') == url.strip('/') and url != '/' else m.group(0)
    return re.sub(r'<a (?:class="cur" )?href="([^"#]*)"', cur, header)

def apply(t, url, parts=None):
    """Return page HTML t with the shared header, footer, styles and script in place."""
    head, foot = parts or master(); head = mark(head, url)
    rx = H if H.search(t) else OLD_H
    if not rx.search(t): raise ValueError('no header found')
    t = rx.sub(lambda m: head, t, count=1)
    rx = F if F.search(t) else OLD_F
    if rx.search(t):
        s = [m for m in rx.finditer(t)][-1]; t = t[:s.start()] + foot + t[s.end():]
    else: raise ValueError('no footer found')
    # head: theme first, then fonts and icons, shell.css last
    end = t.index('</head>'); h = t[:end]
    if 'data-theme' not in h: h = re.sub(r'<head>', lambda m: '<head>\n' + THEME, h, count=1)
    h = re.sub(r'[ \t]*<link rel="stylesheet" href="/(?:footer|shell)\.css[^"]*">\n?', '', h)
    ico = icons()
    if ico:
        # keep the block where it is; pages with older favicon links are converted
        if I.search(h): h = I.sub(lambda m: ico, h, count=1)
        else: h = OLD_I.sub('', h).rstrip('\n') + '\n' + ico
    add = [u for k, u in LINKS if k not in h] + [CSS]
    h = h.rstrip('\n') + '\n' + ''.join('<link rel="stylesheet" href="%s">\n' % u for u in add)
    t = h + t[end:]
    # analytics: right after the viewport tag, so the charset stays near the top
    block = analytics()
    if block:
        t = A.sub('', t); m = re.search(r'<meta name="viewport"[^>]*>\n?', t)
        if not m: raise ValueError('no viewport tag found')
        t = t[:m.end()].rstrip('\n') + '\n' + block + t[m.end():]
    # script
    if re.search(r'src="/nav\.js[^"]*"', t): t = re.sub(r'src="/nav\.js[^"]*"', 'src="%s"' % JS, t)
    else: t = t.replace(foot, foot + '\n<script src="%s" defer></script>' % JS, 1)
    return t

def main():
    parts = master(); changed = same = 0; bad = []
    for d, dirs, files in os.walk(ROOT):
        dirs[:] = sorted(x for x in dirs if x not in SKIP_DIRS)
        for f in sorted(files):
            p = os.path.join(d, f); rel = os.path.relpath(p, ROOT).replace(os.sep, '/')
            if not f.endswith('.html') or rel in SKIP: continue
            url = '/' + re.sub(r'(index)?\.html$', '', rel); old = read(p)
            try: new = apply(old, url, parts)
            except ValueError as e: bad.append(f'{rel}: {e}'); continue
            if new == old: same += 1; continue
            with open(p, 'w', encoding='utf-8', newline='') as o: o.write(new)
            changed += 1
    print(f'{changed} pages updated, {same} already up to date')
    for b in bad: print('NOT CHANGED', b)
    return 1 if bad else 0

if __name__ == '__main__': sys.exit(main())

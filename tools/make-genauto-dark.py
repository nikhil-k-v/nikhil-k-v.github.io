#!/usr/bin/env python3
"""
Writes pages/genauto-dark.html: the steering robot page with the dark theme.

It's the same HTML as pages/genauto.html with a class on <body> and one more
stylesheet (pages/genauto-dark.css), so the text can't drift between the two.
Diagram images are swapped for their background-free copies in
assets/GenAutoVids/slides/key/ (made by tools/ga-key-diagrams.py).
Re-run this after any change to pages/genauto.html.

    python3 tools/make-genauto-dark.py
"""
import os, re
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
src = open(os.path.join(ROOT, 'pages', 'genauto.html'), encoding='utf-8').read()

def once(s, a, b):
    assert s.count(a) == 1, 'expected exactly one %r' % a
    return s.replace(a, b)

out = once(src, '<body>', '<body class="ga-dm">')
out = once(out, '<link rel="stylesheet" href="genauto.css">',
           '<link rel="stylesheet" href="genauto.css">\n  <link rel="stylesheet" href="genauto-dark.css?v=2">')
out = once(out, '<meta charset="UTF-8">',
           '<meta charset="UTF-8">\n  <!-- generated from genauto.html by tools/make-genauto-dark.py: edit that page, not this one -->\n'
           '  <meta name="robots" content="noindex">\n  <link rel="canonical" href="https://nkve.dev/pages/genauto.html">')

# diagrams: use the copies with no white background (tools/ga-key-diagrams.py)
KEY = os.path.join(ROOT, 'assets', 'GenAutoVids', 'slides', 'key')
def keyed(m):
    name, ext, rest = m.group(1), m.group(2), m.group(3) or ''
    for e in ('.webp', '.svg'):
        if (ext == 'svg') == (e == '.svg') and os.path.exists(os.path.join(KEY, name + e)):
            return 'slides/key/' + name + e + rest
    return m.group(0)
out = re.sub(r'slides/([A-Za-z0-9_-]+)\.(jpg|svg)(\?v=\d+)?', keyed, out)
open(os.path.join(ROOT, 'pages', 'genauto-dark.html'), 'w', encoding='utf-8').write(out)
print('wrote pages/genauto-dark.html')

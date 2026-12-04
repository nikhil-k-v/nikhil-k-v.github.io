#!/usr/bin/env python3
"""
Writes pages/genauto-dark.html: the steering robot page with the dark theme.

It's the same HTML as pages/genauto.html with a class on <body> and one more
stylesheet (pages/genauto-dark.css), so the text can't drift between the two.
Re-run this after any change to pages/genauto.html.

    python3 tools/make-genauto-dark.py
"""
import os
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
src = open(os.path.join(ROOT, 'pages', 'genauto.html'), encoding='utf-8').read()

def once(s, a, b):
    assert s.count(a) == 1, 'expected exactly one %r' % a
    return s.replace(a, b)

out = once(src, '<body>', '<body class="ga-dm">')
out = once(out, '<link rel="stylesheet" href="genauto.css">',
           '<link rel="stylesheet" href="genauto.css">\n  <link rel="stylesheet" href="genauto-dark.css?v=1">')
out = once(out, '<meta charset="UTF-8">',
           '<meta charset="UTF-8">\n  <!-- generated from genauto.html by tools/make-genauto-dark.py: edit that page, not this one -->\n'
           '  <meta name="robots" content="noindex">\n  <link rel="canonical" href="https://nkve.dev/pages/genauto.html">')
open(os.path.join(ROOT, 'pages', 'genauto-dark.html'), 'w', encoding='utf-8').write(out)
print('wrote pages/genauto-dark.html')

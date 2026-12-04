#!/usr/bin/env python3
"""
Makes background-free copies of the steering page's diagrams for the dark
version: assets/GenAutoVids/slides/key/NAME.webp (and .svg).

The drawings are JPGs on white. Each pixel's alpha comes from how far it is
from white, and its colour is un-mixed from white, so ink and fills keep
their colours and the white simply isn't there. Photographs are skipped.
The two SVGs just lose their white <rect>.

    python3 tools/ga-key-diagrams.py        (needs numpy + Pillow)
"""
import glob, os, re
import numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
SRC = os.path.join(ROOT, 'assets', 'GenAutoVids', 'slides')
OUT = os.path.join(SRC, 'key')
PHOTOS = ('industry-floor', 'industry-windshield', 'clamp-parts')
LO, HI = 0.035, 0.22      # distance from white where alpha is 0 and 1

os.makedirs(OUT, exist_ok=True)
for f in sorted(glob.glob(os.path.join(SRC, '*.jpg'))):
    name = os.path.splitext(os.path.basename(f))[0]
    if name in PHOTOS:
        continue
    a = np.asarray(Image.open(f).convert('RGB')).astype(float) / 255
    d = np.sqrt(((1 - a) ** 2).sum(-1)) / np.sqrt(3)
    al = np.clip((d - LO) / (HI - LO), 0, 1)[..., None]
    rgb = np.where(al > 0.02, (a - (1 - al)) / np.maximum(al, 0.02), a)
    out = np.dstack([np.clip(rgb, 0, 1), al[..., 0]])
    Image.fromarray((out * 255).round().astype('uint8'), 'RGBA').save(
        os.path.join(OUT, name + '.webp'), quality=90, method=6)
    print('keyed', name)

for f in sorted(glob.glob(os.path.join(SRC, '*.svg'))):
    s = open(f, encoding='utf-8').read()
    head, rest = s[:700], s[700:]       # the backdrop is the first thing in the file
    head, n = re.subn(r'<rect x="-?[\d.]+" y="-?[\d.]+"[^>]*fill="#ffffff"/>\n?', '', head, count=1)
    s2 = head + rest
    if n != 1:
        continue          # no white backdrop to remove
    open(os.path.join(OUT, os.path.basename(f)), 'w', encoding='utf-8').write(s2)
    print('svg  ', os.path.basename(f))

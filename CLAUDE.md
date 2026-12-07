# nkve.dev — Nikhil Vijay's portfolio

Static site on GitHub Pages. Branch `master` is live at https://nkve.dev (see `CNAME`)
a minute or two after a push. No build step, no framework: plain HTML, CSS and JS.
Pushing straight to `master` is the normal workflow for this repo.

`nkve.dev` stays the main domain (resumes and links use it). `nkv.dev` is a second
domain that redirects to it through Cloudflare, outside this repo: don't change `CNAME`.

## Session setup, tools and skills

- `.claude/settings.json` pre-approves edits, shell, web search and fetch (force
  pushes and remote deletes are denied). It also runs `tools/session-setup.sh` at
  session start, which installs `shapely`, downloads Montserrat to
  `~/.cache/nkve-fonts` and says whether origin/master has moved.
- `tools/site-check.py`: `shots PAGE…` (phone + desktop screenshots, scrollWidth
  check), `overflow` (every page at 390 px), `record PAGE` (MP4 screen recording
  with the loading screen, to send Nikhil for anything that moves).
- Skills in `.claude/skills/`: `check-site`, `record`, `previews`, `project-page`
  (build or rebuild a project page), `add-media` (web copies of photos, videos and
  PDF figures), `ship` (rebase, bump versions, check, commit, push, report). Use
  them; they hold the details this file only points at.

## Workflow

- More than one Claude session works on this repo, sometimes at the same time.
  `git pull --rebase origin master` before starting and again right before pushing.
- **Cache busting:** shared files are linked with `?v=N` (`loader.js`, `home.js`,
  `home.css`, `app.js`, `styles.css`, `pages/project.css`, `halftone.js`, `home3.js`,
  `home3.css`, `halftone-lab.js`, `halftone-lab.css`, the steering shape SVGs,
  `tubaa-preview.mp4`). Bump N everywhere a file is linked whenever you change it, or
  phones keep the old copy (`grep -rn "loader.js?v=" --include=*.html .`).
- Big lists of changes: do all of them, push once, then report briefly what changed
  and what was assumed. Ask first when a change needs a fact that isn't on the site
  or from Nikhil (see "Unconfirmed" below).
- Source material for page content lives in the claude.ai Project, not the repo:
  `MIT_Maker_Documentation.pdf` (braille display, cycloid actuators/arm, toroidal
  propellers, ionic thruster), `Portfolio.pdf` (motion platform, arm, propellers),
  `BrailleVideo.mp4`, `ArmYtVideo.mp4`. Snip text and images from them rather than
  writing new claims. YouTube: `pa9qdXy_RqI` (cycloidal actuators video),
  `NxsyXVb6r7Q` (2023 maker portfolio video).

## Map

| Path | What it is |
|---|---|
| `index.html` | Home. Since Dec 2026 this is the drawing-sheet design that was prototyped as index4: it loads `home.css`, `home2.css`, `home4.css` and `home2.js`, `blend2.js`, `home4.js` (see the next rows for what each does). On portrait phones/tablets it's the split view (small carousel on top, dithered live preview of the selected project below). `index4.html` now only redirects to `/`. |
| `index1.html`, `home.js`, `home.css` | The home page as it was before that swap (not linked, `noindex`), kept for comparison. `home.css` is still the base stylesheet for every home page. |
| `index2.html`, `home2.js`, `home2.css`, `blend2.js` | Prototype home (not linked, `noindex`). Same as the home page on portrait phones. On desktop/landscape the open card (32vw, 20 % narrower than on index) becomes the top of its page: the animation grows and stays centred as on index but is drawn in front of the preview (its `.anim-wrap` uses the `#anim-key` SVG filter in index2.html: black keyed to transparent plus a soft dark halo, instead of the lighten blend), the card face fades to the page colour around a quarter (`--fc`, an `@property` in home2.css), and a dithered page preview (`.bpv`, also a link) fills the lower part down to the bottom edge, under the title and VIEW PROJECT button, which stay at the bottom as on index. The preview shows the phone version of the page: the 500 px render, full width. The preview is a child of the card, so it scrolls with the strip; two panes take turns so the old one can dither away while the new one comes in. `home2.js` is a fork of `home.js`; `blend2.js` is `blend.js` reading the colour from `.card`. Uses the same `assets/preview/` (the 500 px render). |
| `index3.html`, `home3.js`, `home3.css` | Prototype home (not linked, `noindex`): the old home (`index1.html`) with the card animations drawn as halftone dots. `home.js` runs unchanged; `home3.js` adds a canvas to each card (the video stays in place at opacity 0 and the canvas reads its position from it) and a small bar at the bottom left that switches behaviour: open card turns sharp cell by cell, a sharp patch under the pointer, coarser with distance from the open card, or everything dots with sharp patches drifting over the open card. Doesn't load `blend.js` (the canvas does the lighten blend). |
| `home4.js`, `home4.css` | The live home's layer on top of index2 (was the index4 prototype): each card drawn as a drawing sheet. `home2.js` runs unchanged; `index.html` is index2's markup with every card's labels, title and button moved into one `.tb` (title block) div, which is `display: contents` in the portrait split view so phones look like index. `home4.css` draws the frame, the centring marks (after ISO 5457 sheets), the ruled title block ("IV / XII", category, title, and a VIEW PROJECT cell on the open card) and turns the scrollbar into a ruler. On the open card the preview runs behind the title block to the card's bottom edge (`toBottom` in `home2.js`'s renderer, on only when `body.home4`); the block has just a light tint and the text a tight dark `text-shadow` halo. `home4.js` adds mouse drag on the strip (6 px of travel before a press is a drag, momentum on release, rubber-band past the ends, the click after a drag is swallowed so cards don't toggle), one tick per card on the ruler (click scrolls that card to the middle; the handle is as wide as the part of the strip on screen) and the sheet count. Touch scrolling is left to the browser. `home4.js` also draws the ring cursor (`.ring-cursor`, styles at the end of `home4.css`): a ring placed in the pointermove handler with no easing, filled in with the ring's own colour while pressed, squashed wide while dragging, larger over links, buttons and the ruler. The system cursor is hidden only by `body.has-ring`, which the script sets after a mouse moves, and it's skipped for touch, forced colours and `prefers-contrast: more`. It's only on the home page so far. |
| `halftone.js` | The dot renderer for the above: one WebGL fragment shader in a hidden canvas shared by all cards, copied into each card's 2D canvas. Doing it on the CPU like the home preview costs 10–30 ms a card, because video frames have to be read back from the GPU. Holds the settings schema, the presets and `load()`/`save()` (localStorage `nv-halftone`). |
| `halftone-lab.html`, `halftone-lab.js`, `halftone-lab.css` | Tool for tuning those dots (not linked, `noindex`, standalone CSS): sliders for every setting, shown live on a closed and an open card, with presets and copy/paste of the settings as JSON. It saves to localStorage, where `index3.html` reads them (live, if open in another tab). To make a look permanent, copy the JSON into the defaults in `halftone.js`. |
| `page-header.css` | The one header for the three nav pages: home (`body.home4`, loaded last in `index.html`), gallery and about (`body.sticky-head`). Title left, nav right (`min(40vw, 540px)`), stacked on phones/portrait tablets. All header sizing lives here so the header is pixel-for-pixel in the same place on all three (the tab divider takes no width, tabs are equal flex items, and `scrollbar-gutter: stable` stops the scrollbar shifting it): the tab-style transition in `loader.js` depends on that. On the home page `home4.css` turns the desktop layout into header + carousel column to fit it. For a new scrolling page put `sticky-head` on `<body>` and copy the header markup from `about.html`. |
| `about.html`, `about-page.css` | About page (header from `page-header.css`). |
| `updates.html`, `gallery-page.css` | Gallery: Videos section (lazy-played) then Photos, CSS-column masonry (`.gal-grid`): 4/6 columns, 3/4 at ≤1100 px, 2/3 at ≤760 px. Header from `page-header.css`. Doesn't load `phonestyles.css` or `about.css`. |
| `pages/*.html` | One page per project. `genauto.html` = steering robot (Gen Auto AI), `platform.html` = motion platform, `6dof.html` = desktop arm, `desmos.html` = cycloid generator, `cycloid.html` = cycloidal actuator, `braille.html` = braille display, `cufflink.html` = Cuff-Link (2023–2024), plus `controller`, `liq`, `sumo`, `propellers` (not linked from home). Old style (not yet rebuilt): `controller`, `liq`, `sumo`, `propellers`. `dynamicGif.html`, `platformGif.html` and `pages.js` are leftovers. See "Project page template" below. |
| `pages/page-styles.css` | Old global stylesheet every project page loads. Has sharp edges (see Gotchas). |
| `pages/genauto.css` | Components for the write-up style (`.ga-sec`, `.ga-h2/h3`, `.ga-fig`, `.ga-grid`, `.ga-label`, `.ga-calc`, `.ga-nav` …). Steering robot page puts them on a white sheet (`.ga-paper`). |
| `pages/project.css` | Same components on the navy background (`.ga-night`) plus media blocks: `.pj-grid/.pj-tile`, `.pj-split`, `.pj-wide`, `.pj-video`, `.pj-embed`, `.cyc-sim`, plus `.pj-white` (white panel for black-ink sketches), `.pj-code`, `.cy-bom`. Used by platform, 6dof, desmos, cycloid, braille. |
| `pages/genauto-nav.js` | Side section menu. Fades after 900 ms idle; on phones shows only ticks until tapped. |
| `pages/genauto-layout.js` | Sizes `.ga-fit` figure/text pairs; makes sections collapsible on phones (open by default: first section, or any with `data-open`). |
| `pages/project.js` | Lazy-plays `video[data-autoplay][data-src]` in view; `img[data-zoom]` opens the modal. |
| `pages/paper-edges.js` | Draws the scanline edges of the steering robot's white sheet (it mixes the page colour with whatever background colour `.ga-paper` has). A dark version of this page was tried in Dec 2026 and scrapped by Nikhil: dark-ink diagrams don't survive a dark sheet, inverted or not. |
| `pages/toggle-clamp.js`, `pages/cycloid-sim.js` | Small animated diagrams (four-bar toggle clamp; cycloidal disc sim). |
| `assets/anim/` | Card/hero animations rendered on black. Pages use the web copies `X-960.mp4` (≤1100 px screens) and `X-1280.mp4` via `<source media>`, poster `X-960.jpg`; width is pinned to 1920 px in CSS so layout matches the original renders. The TUBAA card keeps its original `tubaa.mp4`; its preview plays `tubaa-preview.mp4`, one seamless loop with both propellers (each trimmed to a blade period, joined with crossfades), about 3.3 s on each. |
| `loader.js` | The loading screen, all in one canvas sized from what it measures (100lvh tall, so it's never stretched and always reaches the bottom). Home pages: `<script src="loader.js">` (dithers out top to bottom; the home preview starts 1.5 s in). Project pages: `<script src="../loader.js" data-mode="page">` right after `<body>` (same screen, a bit shorter, dithers out from the bottom). Clicks on links into `/pages/` (and `window.nvGo(url)`) dither the screen in over the current page first, then navigate; the next page starts covered (sessionStorage `nv-cover`). The dither is fine halftone dots (3 px cells) with grain and a slow drifting noise: one wide gradient spreads across the screen thinning it to about half covered, then the whole pattern fades out, the start side slightly first. Scrambled letters change every 70 ms. Skipped under `html.is-preview` / `window.__nvPreview`. **Tab mode:** a click on a header link from one nav page to another (home, gallery, about; `NAV` in loader.js) doesn't use the full screen. The clicked tab is made the open one at once (`openTab`, which also moves the divider), a screen covers only the area under the header (`below`), and the next page starts with the same partial screen (sessionStorage `nv-cover` carries `tab: 1` and the header's bottom edge, since that page's header isn't parsed yet when its loader starts), LOADING centred in that area, then dithers into the page. First visits, typed addresses, the BACK button from a project and reduced motion get the normal behaviour. Two things stop a blank or half-drawn frame between the pages: `page-header.css` turns on a cross-document view transition with every animation off (the browser holds the old page until the new one can draw), and each nav page has a small render-blocking module script in its `<head>` that waits up to 0.4 s for the header's font. Keep both on any page added to the nav. |
| `blend.js` | Safari/iOS only: copies `video.anims` / `video.anim` into a canvas that does the `lighten` blend (WebKit doesn't blend video). `?blendfix` forces it on for testing. |
| `assets/web/` | Web copies of videos (≈960 px wide H.264, faststart) + JPG posters; `assets/web/img/` 1400 px photos; hand-made SVG diagrams. |
| `assets/GenAutoVids/`, `old-media/` | Originals. Large; don't link them from pages — make a web copy. |
| `assets/preview/` | Pre-rendered home previews (generated, see below). |
| `tools/make-previews.py` | Generates `assets/preview/` (image URLs carry `?v=<hash>`). Sets `window.__nvPreview` so the loading screen never ends up in the pictures. |
| `tools/ga-diagrams.py` | Sketch SVGs for the steering page: clamp four-bar, and the shape diagrams (`shape-solution.svg`, `shape-examples.svg`). Needs `shapely` (`pip install --break-system-packages shapely`). Wheel kinds `round`, `waisted`, `flat`, `long`; the top half is always the same semicircle. Each arm stops where its fixed red arc first leaves the wheel (`arm_hit`), minus `RAISE[kind]` degrees. When changing a wheel shape, check the arc crosses its edge exactly once. |
| `tools/platform-diagrams.py` | Inline sketches on the platform page, injected between `<!-- sketch:NAME -->` markers (Caveat labels). |

## Home page previews

The split-view preview does **not** load the project page. `tools/make-previews.py`
(Playwright + Chromium) renders the top of each `data-href` page at a phone width
(500 px) and a tablet width (1100 px) with the title, meta strip, back button and
section menu hidden and videos blanked, and writes `assets/preview/previews.json`
listing where each video sits. `home.js` dithers the picture and plays those videos
itself on top. Shows the card animation for ≥1.4 s (label reads LOADING, then unscrambles to
VIEW PROJECT), then a dither dissolve during which both pictures keep playing; the page's
header animation reuses the card's video so it never restarts. The pane is drawn at 90 %
opacity with a radial vignette (CSS mask) down to 50 % at the corners.

On the live home (`home2.js`, the preview inside the open card) the picture starts at
the page's first video (`data-preview-top="N"` on a card starts it N px lower; the 6DOF
card uses 35) and is cut to the page's content without its side padding. A white sheet
(the steering robot's) is darkened to a blue-grey rather than shown white, and
`data-preview-bright="1.35"` brightens a dark page's videos (cycloid generator). The
drifting clumps make the dots smaller and fainter instead of showing the page. Around the
pointer a patch draws each cell as four finer dots lit by edges, so bright parts stay
outlines instead of turning solid white; its numbers are `LENS_DEFAULTS` in `home2.js`,
tuned by Nikhil with a local lab (`lens-lab.js`, not in the repo; `?lens` loads it if
present). The open card's animation sits 4.5 % of the card's height higher (`home4.css`).

**Re-run it whenever the top of a project page changes** (hero, meta, first section):

```
PREVIEW_FONTS=/path/to/folder/with/Montserrat.ttf python3 tools/make-previews.py
```

Typekit is unreachable from the sandbox, so the script needs a local Montserrat.
It uses `~/.cache/nkve-fonts` (filled by `tools/session-setup.sh`) unless
`PREVIEW_FONTS` points somewhere else.

Cards with no page (TUBAA → tubaa.dev, coming-soon) show their card animation, or
`data-preview-src` if set. The label unscrambles to VIEW PROJECT over 1.6 s, finishing
before the 2.1 s dissolve does.

## Project page template

The rebuilt pages (`platform`, `6dof`, `desmos`, `cycloid`, `braille`) follow this
shape; `cycloid.html` is the cleanest example (`desmos` and `platform` skip step 4):

1. `<script src="../loader.js?v=N" data-mode="page">` right after `<body>`.
2. Hero: `<div id="arm-anim-container" class="img-container">` with the `.page-title`
   and the card's animation (`assets/anim/X-960/1280.mp4`). The preview renderer
   hides this id, the meta strip and the title.
3. `.project-meta` strip (Timeframe / Overview / Affiliation / Status).
4. `.pj-top` media grid (photos and `data-autoplay` videos). This is the first thing
   the home preview shows, so put real media here, not text or an iframe (iframes
   come out blank in previews).
5. `.ga-nav` section menu, then `<div class="ga-night">` with `section.ga-sec` blocks
   (`data-open` keeps them open on phones).
6. Scripts: `genauto-nav.js`, `genauto-layout.js`, `project.js`, `../blend.js`.

Black-ink sketches (like the braille figures) go on `.pj-white` panels. Tables use
`.pf-table`. Code uses `<pre class="pj-code">`.

## Unconfirmed (ask Nikhil before repeating or changing)

- Cycloid actuator ratio: the site says 28:1, but the maker portfolio PDFs say a
  "custom ratio (26:1)".
- Braille cost: the PDF says ($1.90/servo × 2) + $0.13 = $2.03 a cell, which doesn't
  add up ($3.93). The page uses $2.03 a cell, so $15.12 for 4 cells and $68.42 for 14.
- Whether the 2023 maker portfolio video (`NxsyXVb6r7Q`) actually covers the braille
  display and the actuators. Both pages embed it saying so.

- Cuff-Link (`cufflink.html`): text and numbers come from the final slides PDF,
  renders/videos Nikhil sent in chat, and his Drive folder "cufflink"
  (id 11lfV3uEIfvF81Bvx0cldTpNbdXUF-gHG; the Drive connector can't download files
  over 10 MB, so `IMG_1908.mov` and `IMG_2123.mov` from it aren't on the page). His
  instructions: don't say it was for school, nothing about who owned what, first
  person, and only one small note that he worked on it with a friend, Will Forte,
  linked to willcforte.com/robotics/cufflink/. No Affiliation box in the meta strip.
  No white tiles: CAD renders have their white background keyed out and are
  brightened so they read on navy (`.pj-tile.clear`, WebP with alpha); the line
  drawing is white lines. The pencil concept sketch was removed ("get rid of the
  drawn image": confirm it was the sketch he meant and not the line drawing).
  From Nikhil: the EMG sensor is the Gravity analog EMG sensor by OYMotion, used for
  clicking, analog pressing / virtual touchscreen / gestures, and dragging in CAD;
  the blue part in the tire video is a housing cut in half (a cross section) to show
  the TPU design survives being run over.
  Still open: the labelled render shows an 8Ω speaker while the cost slide lists a
  haptic motor (the prose mentions neither); the slide's "mean difference
  (trackpad - Cuff-Link) 126.54 ms" doesn't match its own tables (means 784 vs
  888 ms), so the page shows the tables and leaves the mean out; what the stasis
  and mode buttons do; what `IMG_1904` (cuff with a black wrist strap) shows.

## Conventions

**Writing (Nikhil's standing preferences)**
- Plain, first-person, specific. It must not read as AI-written: no hype, no
  "not just X but Y", no tidy triplets, no summary boxes.
- No stat/fact boxes or KPI tiles on project pages. Numbers go in sentences, tables
  or equations.
- Keep it concise. Don't invent specs, part names, mechanisms or comparisons — if a
  claim isn't in the existing page or from Nikhil, ask. Verify math numerically.
- External facts (companies, products, prices) get looked up before they go on a page.

**Design**
- Nikhil's bar for the whole site: the coolest website anybody has seen, and never
  AI-looking or padded with fluff or fake content. Every label and number on a
  page has to be real.
- Navy background (`--dark-primary` #051220), Montserrat via Typekit, STIX Two Text
  for math (`.ga-math`, italic variables).
- Diagrams: hand-made SVG in a light "sketchbook" style (slightly wobbly lines,
  hatched grounds, red/pink accents), generated by small Python scripts — not stock
  clip-art and not overly polished.
- Every page must work at 390×844 with no horizontal scroll
  (`document.documentElement.scrollWidth === 390`). Arrows between stacked columns
  point down on phones.
- Videos: `muted loop playsinline`, a `poster`, and `data-src` + `data-autoplay`
  on long pages (project.js loads them ~1.5 screens ahead and plays them in view). Animations on black use
  `mix-blend-mode: lighten`.
- New media: make a web copy, e.g.
  `ffmpeg -i in.mov -an -vf scale=960:-2 -c:v libx264 -crf 26 -preset slow -pix_fmt yuv420p -movflags +faststart out.mp4`
  and a poster with `ffmpeg -ss 0.5 -i out.mp4 -frames:v 1 -q:v 4 out.jpg`. iPhone HEVC `.mov` won't play in Chrome.

## Gotchas

- `phonestyles.css` (and the old fixed `#title`/`.navigation` in `nav.css`) treat every
  screen ≤1380 px wide as a phone: 1366×768 laptops got a 41 px nav font. New pages
  should use `page-header.css`, not those rules.
- Don't put `class="gallery"` on `<body>` or any wrapper: `styles.css` turns `.gallery`
  into a 6-column grid. The gallery page uses `gal-page` / `.gal-grid`.
- `page-styles.css` sets `overflow-x: hidden` on every element, makes every
  `figcaption` absolutely positioned and `nowrap`, and shrinks `p` with `!important`
  on phones. Components reset these locally; new components usually need to too.
- `genauto.html` sections are collapsed on phones; anything measured on load inside
  them needs a `resize` event after expanding (the layout script dispatches one).
- Splide (carousels) and GSAP load from CDNs.
- `home.css` `.see-more` (the button on the open home card) is sized from its own
  text (em padding). Its old `0.1vh` padding with `1.8vw` bold type made the label
  taller than its box.
- A global `figcaption` rule caused 1600 px overflow before — check scrollWidth after
  adding captions.
- `blog.html`, `pages/dynamicGif.html` and `pages/platformGif.html` aren't linked
  anywhere and scroll sideways on phones (no proper viewport). `site-check.py overflow`
  always lists them.

## Testing locally

```
python3 -m http.server 8765        # from the repo root
```
Usually you don't need this: `tools/site-check.py` serves the repo itself and
handles everything below. Playwright's Chromium is in `/opt/pw-browsers` (don't run
`playwright install`). Check 390×844 (mobile, dpr 2) and 1440×900, and
`scrollWidth`. Notes for writing your own Playwright script:

- Route `use.typekit.net` CSS to an `@font-face` pointing at the local Montserrat,
  abort other off-site requests (CDNs are blocked; stub GSAP).
- `add_init_script("window.__nvPreview = true")` skips the loading screen for page
  screenshots. To see the loader itself, record video or poll `performance.now() -
  window.__nvLoadStart` and screenshot in real time (Playwright's fake clock doesn't
  drive its rAF timestamps).
- On phones, `genauto-layout.js` collapses sections: remove `.is-collapsed` and
  dispatch `resize` before full-page shots.
- Playwright's Chromium has no H.264, so videos show their posters unless you route
  `.mp4` to VP9 `.webm` copies.
- The sandbox can't reach most sites (YouTube, Typekit, CDNs). WebFetch/WebSearch work
  for looking things up, but YouTube pages are often rate-limited; the oEmbed URL
  (`youtube.com/oembed?url=…`) still gives a video's title.

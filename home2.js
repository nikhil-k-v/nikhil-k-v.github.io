/* =====================================================================
   HOME 2 (prototype, index2.html) — carousel + previews
   A fork of home.js. Portrait phones/tablets behave exactly as on the
   home page (split view, preview pane under the strip). On desktop and
   compact layouts the open card holds the preview itself: its face fades
   out around a third of the way down (home2.css), and a dithered picture
   of the project page plays in the lower part, under the title and VIEW
   PROJECT button. The card animation grows and stays centred as before. The preview is a child of the card, so
   it scrolls with the strip. Two preview panes take turns, so the old
   card's preview can dither away while the new one comes in.
   Layout breakpoints must match home.css / home2.css.
   ===================================================================== */
(function () {
  'use strict';

  var track = document.querySelector('.track');
  if (!track) return;

  var boxes = Array.prototype.slice.call(track.querySelectorAll('.box'));
  var scrollbar = document.querySelector('.scrollbar');
  var handle = scrollbar ? scrollbar.querySelector('.handle') : null;

  var SPLIT_MQ = window.matchMedia('(orientation: portrait) and (max-width: 1100px)');
  var COMPACT_MQ = window.matchMedia('(max-width: 1380px), (max-height: 640px)');
  var REDUCED_MQ = window.matchMedia('(prefers-reduced-motion: reduce)');

  var WHEEL_GAIN = 0.4;       // same feel as the old window.scrollBy(deltaY * 0.4)
  var PREVIEW_DELAY = 1500;   // ms into the home loading screen that the preview starts

  function isSplit() { return SPLIT_MQ.matches; }
  function isCompact() { return COMPACT_MQ.matches; }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  /* smooth value noise in two dimensions plus time, 0 to 1: for the broken
     edge of the patch around the pointer */
  function lensHash(x, y, z) {
    var h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
    return h - Math.floor(h);
  }
  function lensNoise(x, y, z) {
    var xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    var xf = x - xi, yf = y - yi, zf = z - zi;
    xf = xf * xf * (3 - 2 * xf); yf = yf * yf * (3 - 2 * yf); zf = zf * zf * (3 - 2 * zf);
    function at(zz) {
      var a = lensHash(xi, yi, zz), b = lensHash(xi + 1, yi, zz), c = lensHash(xi, yi + 1, zz), d = lensHash(xi + 1, yi + 1, zz);
      return (a + (b - a) * xf) + ((c + (d - c) * xf) - (a + (b - a) * xf)) * yf;
    }
    var p = at(zi);
    return p + (at(zi + 1) - p) * zf;
  }

  /* the patch around the pointer: its settings (tuned by Nikhil in the lab,
     2026-12-07). lens-lab.js (a local tool,
     loaded only with ?lens on the address) replaces them live through
     window.NVLens; the site itself always uses these. */
  var LENS_DEFAULTS = {
    lensR: 120,          // radius, px
    lensFollow: 15,     // how fast it follows the pointer
    lensFade: 0.6,      // s to fade in / out
    lensAlpha: 0.76,     // how far the middle goes over to the fine dots
    rampIn: 0.5,        // clarity starts at the edge (0.5) ...
    rampOut: 0.89,      // ... and is full this far in (1 = at the pointer)
    lensGrain: 0.82,    // single-cell scatter on the edge
    clump: 0.15,        // clumpy scatter on the edge
    clumpSize: 2.1,       // cells
    clumpSpeed: 0.7,
    lensWobble: 0.74,
    lensEdge: 1.11,     // how far out the dots start to swell
    swell: 0.6,        // how much they swell
    outerBoost: 0.06,    // ordinary dots inside the patch, made this much larger
    edgeGain: 6.3,      // fine dots: how strongly an edge inside a quarter lights it
    outline: 1.6,       // ... a quarter brighter than its cell
    carry: 1.23,        // ... the cell's own detail
    flat: 0.34,         // ... flat brightness
    qGamma: 0.8,
    floor: 0.35,         // never less than the cell's own dot times this
    contrast: 0.74,     // 0 none, 1 an S-curve
    dotScale: 1.1,
    dotBias: -0.15,
    lift: 0.74,         // colour brightened where the ink is strong
    alphaMin: 1       // weakest fine dot's opacity
  };
  function hoverSettings() { return window.NVLens || LENS_DEFAULTS; }
  if (/[?&]lens\b/.test(location.search)) {
    window.NVLensDefaults = LENS_DEFAULTS;
    var labJs = document.createElement('script');
    labJs.src = 'lens-lab.js';
    document.head.appendChild(labJs);
  }
  function maxScroll() { return Math.max(0, track.scrollWidth - track.clientWidth); }

  /* ------------------------------------------------------------------
     Project data (from data-* attributes)
     ------------------------------------------------------------------ */
  function projectOf(box) {
    var labels = box.querySelectorAll('.index-label');
    var title = box.querySelector('.s-title');
    return {
      href: box.getAttribute('data-href'),
      external: box.getAttribute('data-external'),
      title: title ? title.textContent.trim() : '',
      index: labels[0] ? labels[0].textContent.trim() : '',
      category: labels[1] ? labels[1].textContent.trim().replace(/^\[|\]$/g, '') : ''
    };
  }

  function openProject(box) {
    var p = projectOf(box);
    if (p.href) { if (window.nvGo) window.nvGo(p.href); else window.location.href = p.href; }
    else if (p.external) window.open(p.external, '_blank', 'noopener');
  }

  /* ------------------------------------------------------------------
     Active state
     ------------------------------------------------------------------ */
  function activeBox() {
    for (var i = 0; i < boxes.length; i++) {
      if (boxes[i].classList.contains('active')) return boxes[i];
    }
    return null;
  }

  function setActive(box) {
    boxes.forEach(function (b) {
      var on = b === box;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function activate(box) {
    var wasActive = box.classList.contains('active');

    if (isSplit()) {
      // In split view a card is a selector only — it never navigates.
      if (wasActive) { Preview.nudge(); return; }
      setActive(box);
      Preview.show(box);
      followActive(box);
      return;
    }

    // Desktop / compact: a second click closes the card again.
    if (wasActive) { setActive(null); InBox.release(box); return; }
    var old = activeBox();
    setActive(box);
    if (old) InBox.release(old);
    InBox.mount(box);
    followActive(box);
  }

  /* ------------------------------------------------------------------
     Keep the expanding card centred while it animates
     ------------------------------------------------------------------ */
  var followRaf = 0;

  function transitionMs(el) {
    var d = getComputedStyle(el).transitionDuration.split(',')[0];
    var n = parseFloat(d) || 0;
    return d.indexOf('ms') > -1 ? n : n * 1000;
  }

  function cancelFollow() {
    if (followRaf) cancelAnimationFrame(followRaf);
    followRaf = 0;
  }

  function followActive(box) {
    cancelFollow();
    var duration = transitionMs(box) + 120;
    var start = performance.now();

    function step(now) {
      var target = clamp(
        box.offsetLeft + box.offsetWidth / 2 - track.clientWidth / 2,
        0, maxScroll()
      );
      var t = Math.min(1, (now - start) / Math.max(duration, 1));
      // eases toward the moving target, lands exactly on it at the end
      var k = REDUCED_MQ.matches ? 1 : 0.14 + 0.86 * t * t * t;
      track.scrollLeft += (target - track.scrollLeft) * k;
      followRaf = t < 1 ? requestAnimationFrame(step) : 0;
    }
    followRaf = requestAnimationFrame(step);
  }

  // Any manual scrolling takes over immediately
  track.addEventListener('touchstart', cancelFollow, { passive: true });
  track.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse') cancelFollow();
  });

  /* ------------------------------------------------------------------
     Card wiring
     ------------------------------------------------------------------ */
  boxes.forEach(function (box) {
    box.setAttribute('role', 'button');
    box.setAttribute('tabindex', '0');
    box.setAttribute('aria-pressed', box.classList.contains('active') ? 'true' : 'false');
    var p = projectOf(box);
    box.setAttribute('aria-label', p.title);

    box.addEventListener('click', function () { activate(box); });

    box.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (box.classList.contains('active') && !isSplit()) openProject(box);
        else activate(box);
      } else if (e.key === 'Escape' && box.classList.contains('active') && !isSplit()) {
        activate(box);
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        var i = boxes.indexOf(box) + (e.key === 'ArrowRight' ? 1 : -1);
        if (boxes[i]) { boxes[i].focus({ preventScroll: false }); }
      }
    });

    var btn = box.querySelector('.see-more');
    if (btn) {
      var linked = !!(p.href || p.external);
      if (!linked) btn.setAttribute('aria-disabled', 'true');
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        if (linked && box.classList.contains('active')) openProject(box);
      });
    }
  });

  /* ------------------------------------------------------------------
     Card animations further along the strip (data-lazy) only start
     downloading once they come close to the visible part of the track,
     so the first cards get the bandwidth
     ------------------------------------------------------------------ */
  function wake(v) {
    if (!v || v.getAttribute('data-awake')) return;
    v.setAttribute('data-awake', '1');
    v.preload = 'auto';
    v.autoplay = true;
    var pr = v.play();
    if (pr && pr.catch) pr.catch(function () {});
  }
  (function () {
    var lazy = Array.prototype.slice.call(track.querySelectorAll('video[data-lazy]'));
    if (!('IntersectionObserver' in window)) { lazy.forEach(wake); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { wake(e.target); io.unobserve(e.target); }
      });
    }, { root: track, rootMargin: '0px 75% 0px 75%' });
    lazy.forEach(function (v) { io.observe(v); });

    // only the cards in (or next to) view keep decoding; the rest pause,
    // which matters a lot on phones with a dozen clips in the strip
    var all = Array.prototype.slice.call(track.querySelectorAll('video.anims'));
    var vis = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        var v = e.target;
        if (e.isIntersecting) {
          if (!v.hasAttribute('data-lazy') || v.getAttribute('data-awake')) { var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); }
        } else if (!v.paused) v.pause();
      });
    }, { root: track, rootMargin: '0px 25% 0px 25%' });
    all.forEach(function (v) { vis.observe(v); });
  })();

  /* ------------------------------------------------------------------
     Wheel → horizontal scroll (track scrolls itself, never the page)
     ------------------------------------------------------------------ */
  document.addEventListener('wheel', function (e) {
    if (e.ctrlKey) return;  // pinch-zoom on trackpads

    var horizontal = Math.abs(e.deltaX) > Math.abs(e.deltaY);
    if (horizontal && track.contains(e.target)) { cancelFollow(); return; } // native

    var d = horizontal ? e.deltaX : e.deltaY;
    if (e.deltaMode === 1) d *= 16;
    else if (e.deltaMode === 2) d *= track.clientWidth;
    if (!d) return;

    cancelFollow();
    track.scrollLeft += horizontal ? d : d * WHEEL_GAIN;
    e.preventDefault();
  }, { passive: false });

  /* ------------------------------------------------------------------
     Custom scrollbar
     ------------------------------------------------------------------ */
  var dragging = false;
  var dragStartX = 0;
  var dragStartHandle = 0;

  function handleRange() {
    return Math.max(0, scrollbar.clientWidth - handle.offsetWidth);
  }

  function handleXForScroll() {
    var m = maxScroll();
    return m > 0 ? (track.scrollLeft / m) * handleRange() : 0;
  }

  function placeHandle(immediate) {
    if (!handle) return;
    var x = handleXForScroll();
    if (window.gsap) {
      if (immediate) gsap.set(handle, { x: x });
      else gsap.to(handle, { x: x, duration: 0.5, ease: 'power2', overwrite: true });
    } else {
      handle.style.transform = 'translateX(' + x + 'px)';
    }
  }

  if (handle) {
    handle.addEventListener('pointerdown', function (e) {
      dragging = true;
      cancelFollow();
      dragStartX = e.clientX;
      dragStartHandle = handleXForScroll();
      handle.setPointerCapture(e.pointerId);
      e.preventDefault();
    });

    handle.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      var range = handleRange();
      if (!range) return;
      var x = clamp(dragStartHandle + (e.clientX - dragStartX), 0, range);
      track.scrollLeft = (x / range) * maxScroll();
    });

    function endDrag(e) {
      if (!dragging) return;
      dragging = false;
      try { handle.releasePointerCapture(e.pointerId); } catch (_) {}
    }
    handle.addEventListener('pointerup', endDrag);
    handle.addEventListener('pointercancel', endDrag);

    track.addEventListener('scroll', function () { placeHandle(dragging); }, { passive: true });
    window.addEventListener('resize', function () { placeHandle(true); });
  }

  /* ------------------------------------------------------------------
     Dither renderer
     Draws a source image (a snapshot of the project page) as a grid of
     6px cells that is always moving. A slow wave field decides what each
     cell is:
       high  → a solid block: the page itself, crisp, clipped to the cell
       lower → a colour halftone square sized by the page's brightness
               there and by how close the field is to "block"
       low   → nothing
     The field drops off toward the pane's edges, and dot opacity steps
     down with it, so the content dissolves at the border.

     Modes:  'content' — source canvas is drawn (blocks + coloured dots)
             'mask'    — no pixels available (cross-origin page): a live
                         iframe sits underneath and the dots are holes
                         in a navy cover instead
             'empty'   — no page: faint drifting dots only
     level:  0 = normal, -1 = fully dissolved (used to swap sources)
     ------------------------------------------------------------------ */
  function createRenderer(canvas, stage, ropts) {
    ropts = ropts || {};
    var C = 4;              // cell size, css px
    var K = 4;              // sub-pixels per cell edge (1 css px each) → dot sizes 1..3
    var TH = 0.9;           // field value above which a cell becomes a block (kept rare)
    var SPEED = 1.8;        // overall animation speed
    // blobs: [x speed, phase, phase2, y speed, phase3, size]
    var BLOBS = [
      [0.23, 0.0, 1.7, 0.19, 2.1, 1.0],
      [0.17, 2.4, 0.3, 0.26, 4.0, 0.85],
      [0.29, 4.1, 2.9, 0.15, 0.7, 0.7],
      [0.13, 1.2, 5.2, 0.21, 3.3, 0.9],
      [0.31, 5.5, 3.8, 0.27, 5.6, 0.6]
    ];
    var FPS_GAP = 31;       // ~30 fps is plenty for this and kind to batteries
    var BUSY_GAP = 125;     // ~8 fps while a snapshot is being taken, to leave it the CPU
    var busy = false;
    var BG = [5, 18, 32];   // --dark-primary: the page colour, so empty page blends in
    var EMPTY_RGB = [52, 92, 132], EMPTY_L = 0.34;
    var BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    for (var b = 0; b < 16; b++) BAYER4[b] = (BAYER4[b] + 0.5) / 16;

    var ctx = canvas.getContext('2d');
    var dots = document.createElement('canvas'), dctx = dots.getContext('2d');
    var mask = document.createElement('canvas'), mctx = mask.getContext('2d');

    var W = 0, H = 0, dpr = 1, cols = 0, rows = 0, dImg = null, mImg = null;
    // cross-dissolve: cells switch from the previous picture to the new one in
    // this order. Both pictures keep playing their media while it happens.
    var trans = null, order = null;
    var mask2 = document.createElement('canvas'), m2ctx = mask2.getContext('2d'), m2Img = null;
    var blk = document.createElement('canvas'), blkCtx = blk.getContext('2d');

    /* a picture: a still base, optional live media painted over it, and the
       per-cell colour/ink sampled from the result. cur is on screen; prev is
       the one being dissolved away (only meaningful while trans is set) */
    function makeLayer() {
      var cv = document.createElement('canvas');
      return { cv: cv, cx: cv.getContext('2d'), base: null, live: null, mode: 'empty', src: null, rgb: null, lum: null, level: 0 };
    }
    var cur = makeLayer(), prev = makeLayer();
    var level = -1, tween = null, waiters = [];
    /* a patch around the pointer. Normally the dots there are sized by
       the picture's own brightness, up to a full cell, and take its true
       colours, so it reads much closer to the page while staying a dither
       (the lab's "Preview patch clarity" says how far it goes). With
       ropts.front (a second canvas, placed in front of the card's animation)
       nothing changes here; the patch is a copy of this canvas's own dots,
       drawn in the front canvas. */
    var lens = { x: 0, y: 0, tx: 0, ty: 0, cx: 0, cy: 0, s: 0, to: 0, snap: false };
    var front = ropts.front || null, fctx = front ? front.getContext('2d') : null;
    var lmask = document.createElement('canvas'), lmctx = lmask.getContext('2d'), lmImg = null;
    var raf = 0, running = false, last = 0, clock = 0, prevNow = 0;

    function smoothstep(a, b, x) {
      var t = (x - a) / (b - a);
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      return t * t * (3 - 2 * t);
    }

    function resize() {
      var w = stage.clientWidth, h = stage.clientHeight;
      if (!w || !h) return;
      W = w; H = h;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      cols = Math.ceil(W / C); rows = Math.ceil(H / C);
      dots.width = cols * K; dots.height = rows * K;
      mask.width = cols; mask.height = rows;
      mask2.width = cols; mask2.height = rows;
      dImg = dctx.createImageData(dots.width, dots.height);
      mImg = mctx.createImageData(cols, rows);
      lmask.width = cols; lmask.height = rows;
      lmImg = lmctx.createImageData(cols, rows);
      if (front) { front.width = canvas.width; front.height = canvas.height; }
      m2Img = m2ctx.createImageData(cols, rows);
      // cells switch from the middle outward, grainy rather than as a ring
      order = new Float32Array(cols * rows);
      for (var oy = 0; oy < rows; oy++) for (var ox = 0; ox < cols; ox++) {
        var hsh = Math.sin(ox * 12.9898 + oy * 78.233) * 43758.5453; hsh -= Math.floor(hsh);
        var ou = (ox + 0.5) / cols - 0.5, ov = (oy + 0.5) / rows - 0.5;
        order[oy * cols + ox] = Math.min(0.999, 0.6 * hsh + 0.55 * Math.sqrt(ou * ou + ov * ov) * 1.4);
      }
      trans = null;
      if (cur.live) compose(cur);
      sample(cur);
      if (!running) draw(prevNow || performance.now());
    }

    /* Per-cell colour and "ink" amount. Each cell is sampled 3x3 so thin
       things (text strokes, wireframe lines) still register; detail inside
       the cell drives the dot size and flat fills (a big white sheet, a soft
       glow) are toned down, so the page's features carry the picture: the
       bright parts come out as outlines. L.q holds the same "ink" for each
       corner of the cell (the 2x2 samples in that corner of the 3x3; they
       overlap in the middle), which the patch around the pointer draws as
       four small dots. */
    var sampCv = document.createElement('canvas'), sampCtx = sampCv.getContext('2d', { willReadFrequently: true });
    function sample(L) {
      if (!L.src || !cols) { L.rgb = L.lum = null; return; }
      var S = 3, sw = cols * S, sh = rows * S;
      if (sampCv.width !== sw || sampCv.height !== sh) { sampCv.width = sw; sampCv.height = sh; }
      var t = sampCtx;
      t.imageSmoothingEnabled = true;
      t.imageSmoothingQuality = 'high';
      t.fillStyle = 'rgb(' + BG + ')';
      t.fillRect(0, 0, sw, sh);
      t.drawImage(L.src, 0, 0, W * S / C, H * S / C);
      var d;
      try { d = t.getImageData(0, 0, sw, sh).data; } catch (_) { L.rgb = L.lum = null; return; }
      var n = cols * rows;
      if (!L.rgb || L.rgb.length !== n * 3) { L.rgb = new Uint8ClampedArray(n * 3); L.lum = new Float32Array(n); L.q = new Float32Array(n * 4); }
      var rgb = L.rgb, lum = L.lum, quarter = L.q, ls = new Float32Array(S * S);

      function bright(r, g, b) {
        var y = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
        var mx = Math.max(r, g, b) / 255;
        return Math.max(0, Math.max((y - 0.08) / 0.92, (mx - 0.14) * 0.8));
      }

      for (var cy = 0; cy < rows; cy++) {
        for (var cx = 0; cx < cols; cx++) {
          var sum = 0, mx = 0, mn = 1, wr = 0, wg = 0, wb = 0, wsum = 0;
          for (var yy = 0; yy < S; yy++) {
            var row = ((cy * S + yy) * sw + cx * S) * 4;
            for (var xx = 0; xx < S; xx++) {
              var o = row + xx * 4;
              var r = d[o], g = d[o + 1], b = d[o + 2];
              var l = bright(r, g, b);
              ls[yy * S + xx] = l;
              sum += l;
              if (l > mx) mx = l;
              if (l < mn) mn = l;
              var w = 0.05 + l;                     // colour leans to the bright part
              wr += r * w; wg += g * w; wb += b * w; wsum += w;
            }
          }
          var avg = sum / (S * S);
          var detail = Math.min(1, (mx - mn) * 2.5), HQ = hoverSettings();
          // ink: brightness, pulled up toward the peak where there's detail,
          // pushed down where the cell is one flat colour
          var ink = mx * 0.9 * detail + avg * 0.12;
          ink = Math.pow(Math.min(1, ink), 0.75);
          var ci = cy * cols + cx;
          lum[ci] = ink;
          // the quarters: an edge running through one lights it; a quarter
          // that's all one flat colour stays dim, even inside a bright part
          for (var qi = 0; qi < 4; qi++) {
            var qo = (qi >> 1) * S + (qi & 1);
            var a0 = ls[qo], a1 = ls[qo + 1], a2 = ls[qo + S], a3 = ls[qo + S + 1];
            var qmx = Math.max(a0, a1, a2, a3), qmn = Math.min(a0, a1, a2, a3);
            // a quarter on the cell's own edge also counts what's next to it in the cell
            var qd = Math.min(1, (qmx - qmn) * HQ.edgeGain + Math.max(0, qmx - avg) * HQ.outline + detail * HQ.carry);
            var qink = qmx * qd + (a0 + a1 + a2 + a3) * 0.25 * HQ.flat;
            quarter[ci * 4 + qi] = Math.pow(Math.min(1, qink), HQ.qGamma);
          }
          rgb[ci * 3]     = Math.min(255, (wr / wsum) * 1.12 + 20);
          rgb[ci * 3 + 1] = Math.min(255, (wg / wsum) * 1.12 + 20);
          rgb[ci * 3 + 2] = Math.min(255, (wb / wsum) * 1.12 + 20);
        }
      }
    }

    /* base: a still picture of the page (or null for plain navy)
       live: optional fn(ctx, w, h) that paints moving media (videos, GIFs)
             over the base each refresh, so the preview isn't frozen */
    var liveAt = 0;
    var LIVE_GAP = 90;      // refresh moving media ~11 times a second

    function compose(L) {
      var w = Math.round(W * dpr), h = Math.round(H * dpr), x = L.cx;
      if (L.cv.width !== w || L.cv.height !== h) { L.cv.width = w; L.cv.height = h; }
      x.globalCompositeOperation = 'source-over';
      x.globalAlpha = 1;
      x.filter = 'none';
      x.fillStyle = 'rgb(' + BG + ')';
      x.fillRect(0, 0, w, h);
      if (L.base) x.drawImage(L.base, 0, 0, w, h);
      try { L.live(x, w, h); } catch (_) {}
      x.filter = 'none';
      x.globalAlpha = 1;
      x.globalCompositeOperation = 'source-over';
      L.src = L.cv;
    }

    function setSource(canvasOrNull, m, liveFn) {
      cur.base = canvasOrNull;
      cur.live = liveFn || null;
      cur.mode = m;
      if (cur.live && W) compose(cur); else cur.src = cur.base;
      sample(cur);
      if (cur.mode === 'content' && !cur.rgb) cur.mode = 'empty';   // tainted or empty source
    }

    function setLive(liveFn) {
      cur.live = liveFn || null;
      if (cur.mode !== 'content') return;
      if (cur.live && W) compose(cur); else cur.src = cur.base;
      sample(cur);
    }

    /* swap to a new picture through a dither dissolve: cell by cell, the old
       picture gives way to the new one. The old picture keeps playing its
       media until its last cell is gone, so nothing freezes mid-dissolve. */
    function crossTo(canvasOrNull, m, liveFn, opts) {
      opts = opts || {};
      var dur = REDUCED_MQ.matches ? 1 : (opts.dur || 900);
      var to = opts.level === undefined ? 0 : opts.level;
      if (level > -0.95 && W && (cur.mode !== 'content' || cur.rgb)) {
        var t = prev; prev = cur; cur = t;            // the old layer keeps its canvas
        prev.level = level;
        if (prev.mode === 'mask') prev.mode = 'empty';
        cur.base = null; cur.live = null; cur.src = null;
        trans = { t0: performance.now(), dur: dur, ease: opts.ease === 'linear' ? function (v) { return v; } : easeInOut };
        tween = null;
        level = to;
        setSource(canvasOrNull, m, liveFn);
        kick();
        if (!running) draw(performance.now() + dur);
      } else {
        trans = null;
        setSource(canvasOrNull, m, liveFn);
        animate(to, dur, easeOut);
      }
    }

    function write(d, DW, x0, y0, s, r, g, bl, a) {
      for (var yy = 0; yy < s; yy++) {
        var idx = ((y0 + yy) * DW + x0) * 4;
        for (var xx = 0; xx < s; xx++, idx += 4) {
          d[idx] = r; d[idx + 1] = g; d[idx + 2] = bl; d[idx + 3] = a;
        }
      }
    }

    function draw(now) {
      if (!dImg || !cols) return;

      if (!REDUCED_MQ.matches) clock += SPEED * Math.min(now - prevNow, 100) / 1000;
      // the patch fades in and out and trails the pointer
      var HS = hoverSettings(), ldt = Math.min(now - prevNow, 100) / 1000;
      if (lens.to) {                                 // the pane can move under a still pointer
        var lsr = stage.getBoundingClientRect();
        lens.tx = lens.cx - lsr.left; lens.ty = lens.cy - lsr.top;
        if (lens.snap) { lens.x = lens.tx; lens.y = lens.ty; lens.snap = false; }
      }
      lens.s += (lens.to - lens.s) * (1 - Math.exp(-ldt / Math.max(0.01, HS.lensFade / 3)));
      if (lens.s < 0.004 && !lens.to) lens.s = 0;
      lens.x += (lens.tx - lens.x) * Math.min(1, ldt * HS.lensFollow);
      lens.y += (lens.ty - lens.y) * Math.min(1, ldt * HS.lensFollow);
      var lr2 = Math.pow(HS.lensR * lens.s, 2), lensOn = lr2 > 1, lensAny = false;
      var lmD = lmImg ? lmImg.data : null;
      if (fctx && lmD) lmD.fill(0);
      prevNow = now;
      var t = clock;

      if (tween) {
        var k = Math.min(1, (now - tween.t0) / tween.dur);
        level = tween.from + (tween.to - tween.from) * tween.ease(k);
        if (k >= 1) {
          tween = null;
          if (level <= -0.999) { var w = waiters; waiters = []; w.forEach(function (f) { f(); }); }
        }
      }

      if (trans && now - trans.t0 >= trans.dur) { trans = null; prev.live = null; prev.base = null; }

      if (!busy && now - liveAt >= LIVE_GAP) {
        var refreshed = false;
        if (cur.live && cur.mode === 'content') {
          compose(cur); sample(cur); refreshed = true;
          if (!cur.rgb) { cur.mode = 'empty'; cur.live = null; }
        }
        if (trans && prev.live && prev.mode === 'content') {
          compose(prev); sample(prev); refreshed = true;
          if (!prev.rgb) prev.mode = 'empty';
        }
        if (refreshed) liveAt = now;
      }

      var mode = cur.mode, rgb = cur.rgb, lum = cur.lum, src = cur.src;
      var vis = level < -1 ? 0 : level > 0 ? 1 : 1 + level;
      var d = dImg.data, m = mImg.data, m2 = m2Img.data, DW = cols * K;
      d.fill(0);
      m.fill(0);
      var tp = 2, oldVis = 0, oldLevel = 0, old = null;
      if (trans) {
        tp = trans.ease((now - trans.t0) / trans.dur);
        m2.fill(0);
        old = prev;
        oldLevel = old.level;
        oldVis = oldLevel < -1 ? 0 : oldLevel > 0 ? 1 : 1 + oldLevel;
      }

      // whole pane drifts between "a few solid clumps" and "all dots"
      var breathe = 0.5 + 0.5 * Math.sin(t * 0.31);
      var gain = 0.8 + 0.2 * breathe;
      var FALL = Math.min(52, Math.min(W, H) * 0.16);      // width of the edge drop-off
      var SIDE = ropts.side != null ? Math.min(FALL, ropts.side) : FALL;   // in a card the page runs to its sides
      var hx = W / 2, hy = H / 2;

      // floating blobs: each wanders on two mixed sine paths (reads as noise,
      // never repeats quickly) and breathes its radius in and out
      var R0 = Math.min(W, H) * 0.19;
      var blobs = [];
      for (var bi = 0; bi < BLOBS.length; bi++) {
        var B = BLOBS[bi];
        blobs.push({
          x: hx + hx * (0.5 * Math.sin(t * B[0] + B[1]) + 0.16 * Math.sin(t * B[0] * 2.3 + B[2])),
          y: hy + hy * (0.5 * Math.sin(t * B[3] + B[4]) + 0.16 * Math.sin(t * B[3] * 1.9 + B[1])),
          r2: Math.pow(R0 * B[5] * (0.75 + 0.25 * Math.sin(t * 0.5 + B[2])), 2)
        });
      }

      for (var cy = 0; cy < rows; cy++) {
        var py = (cy + 0.5) * C;
        // ropts.toBottom (the live home): the page runs on down to the pane's bottom edge
        var ey = smoothstep(0, FALL, ropts.toBottom ? py : Math.min(py, H - py));
        var eb = ropts.toBottom ? 1 : smoothstep(H * 0.05, H * 0.32, H - py);    // otherwise it fades out well before the bottom
        var by = (cy & 3) << 2;
        for (var cx = 0; cx < cols; cx++) {
          var px = (cx + 0.5) * C;
          var e = Math.min(ey, smoothstep(0, SIDE, Math.min(px, W - px)), eb);
          var ci = cy * cols + cx;
          var useOld = tp < 2 && order[ci] >= tp;
          var cm = useOld ? old.mode : mode;
          var cvis = useOld ? oldVis : vis;

          // metaball sum: 1 at a blob's centre, 0.5 at its radius, tails merge
          var sum = 0;
          for (var k = 0; k < blobs.length; k++) {
            var dx = px - blobs[k].x, dy = py - blobs[k].y;
            sum += blobs[k].r2 / (dx * dx + dy * dy + blobs[k].r2);
          }
          var ripple = 0.08 * Math.sin(px * 0.07 + t * 1.1) * Math.sin(py * 0.06 - t * 0.9);
          var field = sum * 0.62 + ripple - 0.08;   // block only where blobs overlap
          field = field < 0 ? 0 : field > 1 ? 1 : field;

          var u = (px - hx) / hx, v = (py - hy) / hy;
          var r = Math.sqrt(u * u + v * v);
          var centre = 1 - smoothstep(0.1, 1.05, r);     // outer ring stays less blocky
          var f = (field * 0.78 + centre * 0.18 + 0.06) * gain * e + (useOld ? oldLevel : level);

          var x0 = cx * K, y0 = cy * K;
          var block = f >= TH && e > 0.55 && r < 0.75;
          var inLens = false, lensK = 0;
          if (lensOn && !useOld && cm === 'content') {
            var ldx = px - lens.x, ldy = py - lens.y;
            var lh = (((cx * 73856093) ^ (cy * 19349663)) & 255) / 255;
            // the edge is broken up at three scales: single cells, clumps of
            // about three cells that slowly change, and a slow wobble
            var cl = lensNoise(cx / HS.clumpSize, cy / HS.clumpSize, t * HS.clumpSpeed) + 0.6 * lensNoise(cx / 1.4 + 31, cy / 1.4 + 17, t * 1.3);
            var lf = lr2 / (ldx * ldx + ldy * ldy + lr2) + (lh - 0.5) * HS.lensGrain * 0.34 +
              (cl / 1.6 - 0.5) * HS.clump +
              HS.lensWobble * 0.12 * Math.sin(px * 0.09 + t * 1.2) * Math.sin(py * 0.08 - t);
            if (lf > 0.5) {
              inLens = true;
              // how clear: from the edge in, reaching full clarity about
              // halfway to the pointer (lf 0.5 is the edge, 1 the pointer)
              lensK = smoothstep(HS.rampIn, Math.max(HS.rampIn + 0.01, HS.rampOut), lf);
              if (fctx) { lmD[ci * 4 + 3] = 255; lensAny = true; }
            } else {
              f += smoothstep(0.499 - 0.34 * HS.lensEdge, 0.5, lf) * HS.swell;      // dots swell toward the patch
            }
          }
          var q = f / TH; q = q < 0 ? 0 : q > 1 ? 1 : q;
          var bayer = BAYER4[by | (cx & 3)];

          if (cm === 'mask') {
            if (block) continue;                       // live page shows through
            var hole = Math.floor(q * (K - 1) + bayer - 0.25);
            if (hole < 0) hole = 0;
            if (hole > K - 1) hole = K - 1;
            write(d, DW, x0, y0, K, BG[0], BG[1], BG[2], 255);
            if (hole) {
              var o = (K - hole) >> 1;
              write(d, DW, x0 + o, y0 + o, hole, 0, 0, 0, 0);
            }
            continue;
          }

          // the drifting patches don't show the page itself: inside one the
          // dots are smaller and fainter. dim: how far inside this cell is (0 to 1)
          var dim = (cm === 'content' && !inLens && r < 0.95) ? smoothstep(TH * 0.8, TH * 1.04, f) * smoothstep(0.3, 0.6, e) : 0;

          var L, r, g, bl;
          if (cm === 'content') {
            var A = useOld ? old.rgb : rgb, Lm = useOld ? old.lum : lum;
            L = Lm[ci]; r = A[ci * 3]; g = A[ci * 3 + 1]; bl = A[ci * 3 + 2];
          } else {
            L = EMPTY_L; r = EMPTY_RGB[0]; g = EMPTY_RGB[1]; bl = EMPTY_RGB[2];
            if (block) q = 1;
          }

          // size follows the field first (clumps → empty), brightness second
          // the page's brightness sets the dot size everywhere, so it stays
          // readable; blobs swell the dots (and add faint texture in the dark)
          var qd = q * (1 - dim);
          var size = (L * (0.62 + 0.5 * qd) + 0.1 * qd - 0.03) * (1 - 0.5 * dim);
          var sMax = K - 1;
          if (inLens && !fctx) {
            /* around the pointer the picture isn't shown as it is (the arm
               would just be white): the same outline look as the rest of the
               preview, at twice the resolution and with more contrast. Each
               quarter of the cell gets its own dot, sized by its own "ink",
               so edges come out as fine bright lines and flat areas, bright
               or dark, stay dim. Cells near the edge of the patch go over to
               this at random, so the edge is scattered. */
            var clear = HS.lensAlpha * lensK;
            var hq = ((((cx * 2654435761) ^ (cy * 40503)) >>> 0) % 997) / 997;
            var Q = useOld ? old.q : cur.q;
            if (Q && hq < clear * 1.25) {
              var la = Math.min(1, e * 1.3) * cvis, qb = ci * 4;
              // a touch brighter in colour where the ink is strong
              for (var qi2 = 0; qi2 < 4; qi2++) {
                // never emptier than the cell's own dot outside the patch, so
                // the faint texture between the outlines stays
                var qv = Math.max(Q[qb + qi2], L * HS.floor);
                qv += (qv * qv * (3 - 2 * qv) - qv) * HS.contrast;      // more contrast
                var qs = Math.floor(qv * HS.dotScale + BAYER4[((cy * 2 + (qi2 >> 1)) & 3) << 2 | ((cx * 2 + (qi2 & 1)) & 3)] * 0.9 + HS.dotBias);
                if (qs <= 0) continue;
                if (qs > 2) qs = 2;
                var lift = 1 + HS.lift * qv;
                write(d, DW, x0 + (qi2 & 1) * 2, y0 + (qi2 >> 1) * 2, qs,
                  Math.min(255, r * lift), Math.min(255, g * lift), Math.min(255, bl * lift),
                  255 * la * (HS.alphaMin + (1 - HS.alphaMin) * qv));
              }
              continue;
            }
            // the cells not yet over: the usual dot, a little stronger
            size *= 1 + HS.outerBoost * clear;
          }
          var s = Math.floor(size * (K - 1) + bayer);
          if (s <= 0) continue;
          if (s > sMax) s = sMax;

          var a = (0.55 + 0.45 * q) * (1 - 0.5 * dim) * Math.min(1, e * 1.3) * cvis;
          a = Math.ceil(a * 4) / 4;                   // stepped, like the paper edges
          if (a <= 0) continue;

          var off = (K - s) >> 1;
          write(d, DW, x0 + off, y0 + off, s, r, g, bl, 255 * a);
        }
      }

      var cw = canvas.width, ch = canvas.height;
      var gw = cols * C * dpr, gh = rows * C * dpr;
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, cw, ch);
      ctx.imageSmoothingEnabled = false;

      var oldBlocks = tp < 2 && old.mode === 'content' && old.src;
      if (oldBlocks) {
        // old blocks go through a scratch canvas so the new ones can follow
        if (blk.width !== cw || blk.height !== ch) { blk.width = cw; blk.height = ch; }
        m2ctx.putImageData(m2Img, 0, 0);
        blkCtx.globalCompositeOperation = 'source-over';
        blkCtx.clearRect(0, 0, cw, ch);
        blkCtx.imageSmoothingEnabled = false;
        blkCtx.drawImage(mask2, 0, 0, gw, gh);
        blkCtx.globalCompositeOperation = 'source-in';
        blkCtx.imageSmoothingEnabled = true;
        blkCtx.drawImage(old.src, 0, 0, W * dpr, H * dpr);
        blkCtx.globalCompositeOperation = 'source-over';
      }
      if (mode === 'content' && src) {
        mctx.putImageData(mImg, 0, 0);
        ctx.drawImage(mask, 0, 0, gw, gh);
        ctx.globalCompositeOperation = 'source-in';
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(src, 0, 0, W * dpr, H * dpr);
        ctx.globalCompositeOperation = 'source-over';
        ctx.imageSmoothingEnabled = false;
      }
      if (oldBlocks) ctx.drawImage(blk, 0, 0);

      dctx.putImageData(dImg, 0, 0);
      ctx.drawImage(dots, 0, 0, gw, gh);

      if (fctx) {                                    // the patch, in front
        fctx.globalCompositeOperation = 'source-over';
        fctx.clearRect(0, 0, front.width, front.height);
        if (lensAny) {
          lmctx.putImageData(lmImg, 0, 0);
          fctx.imageSmoothingEnabled = false;
          fctx.drawImage(lmask, 0, 0, gw, gh);
          fctx.globalCompositeOperation = 'source-in';
          fctx.drawImage(canvas, 0, 0);              // the dithered picture just drawn
          fctx.globalCompositeOperation = 'source-over';
        }
      }
    }

    function loop(now) {
      raf = 0;
      if (!running) return;
      if (now - last >= (busy ? BUSY_GAP : FPS_GAP) || ((tween || trans) && !busy)) { last = now; draw(now); }
      if (REDUCED_MQ.matches && !tween && !trans) { draw(now); return; }   // one still frame
      raf = requestAnimationFrame(loop);
    }

    function start() {
      if (running) return;
      running = true;
      prevNow = performance.now();
      if (!raf) raf = requestAnimationFrame(loop);
    }
    function stop() {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    }
    function kick() { if (running && !raf) raf = requestAnimationFrame(loop); }

    var easeInOut = function (x) { return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; };
    var easeOut = function (x) { return 1 - Math.pow(1 - x, 3); };

    function animate(to, dur, ease) {
      if (REDUCED_MQ.matches || !running) dur = 1;
      tween = { from: level, to: to, t0: performance.now(), dur: dur, ease: ease };
      kick();
      if (!running) draw(performance.now() + dur);
    }

    /* dissolve everything, then run fn */
    function cover(fn) {
      if (fn) waiters.push(fn);
      if (!tween && level <= -0.999) {
        var w = waiters; waiters = []; w.forEach(function (f) { f(); });
        return;
      }
      if (tween && tween.to <= -1) return;
      animate(-1, 380 * Math.max(0.25, level + 1), easeInOut);
    }

    function reveal(to) {
      animate(to === undefined ? 0 : to, 900, easeOut);
    }

    function hold() { tween = null; trans = null; prev.live = null; waiters = []; level = -1; draw(performance.now()); }

    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(stage);
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { if (raf) cancelAnimationFrame(raf); raf = 0; }
      else { prevNow = performance.now(); kick(); }
    });
    resize();

    return {
      setBusy: function (b) { busy = !!b; },
      setLens: function (clientX, clientY, on) {     // where the pointer is, in window coordinates
        if (on) { lens.cx = clientX; lens.cy = clientY; if (lens.s < 0.02 && !lens.to) lens.snap = true; }
        lens.to = on ? 1 : 0;
        kick();
      },
      setLive: setLive,
      setSource: setSource, crossTo: crossTo, cover: cover, reveal: reveal, hold: hold,
      start: start, stop: stop, resize: resize,
      size: function () { return { w: W, h: H, dpr: dpr }; }
    };
  }

  /* ------------------------------------------------------------------
     Split-view preview
     Each project page has a pre-rendered picture of its top (made by
     tools/make-previews.py, at a phone and a tablet width) plus a list of
     where its videos sit. The renderer dithers the picture and the videos
     are played here and painted over it, so nothing of the project page
     itself has to load. Projects without a page show their card's
     animation instead.
     ------------------------------------------------------------------ */
  /* opts.inBox: the pane sits in the lower half of an open card on
     desktop. Its loading state is faint drifting dots rather than the
     card's animation (that's already showing just above), it always uses
     the phone render of the page (the narrowest one), full width, and it's
     quicker, since the card is opening at the same time. */
  function makePreview(pane, opts) {
    opts = opts || {};
    var noop = { show: function () {}, nudge: function () {}, unload: function () {}, resume: function () {}, cover: function (f) { if (f) f(); }, pause: function () {} };
    if (!pane) return noop;

    var stage = pane.querySelector(opts.inBox ? '.bpv-stage' : '.preview-stage');
    var link = pane.querySelector(opts.inBox ? '.bpv-open' : '.preview-open');
    var ctaEl = pane.querySelector(opts.inBox ? '.bpv-cta' : '.preview-cta');
    var R = createRenderer(pane.querySelector(opts.inBox ? '.bpv-dither' : '.preview-dither'), stage, opts.inBox ? { side: 6, toBottom: document.body.classList.contains('home4') } : null);

    /* the patch follows the pointer while it's over the pane (tracked on
       the window, so the title and button lying over the pane don't interrupt it) */
    window.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch' || !pane.isConnected) return;
      var pr = pane.getBoundingClientRect();
      var inside = pr.width > 0 && e.clientX >= pr.left && e.clientX <= pr.right && e.clientY >= pr.top && e.clientY <= pr.bottom;
      R.setLens(e.clientX, e.clientY, inside);
    });
    document.documentElement.addEventListener('pointerleave', function () { R.setLens(0, 0, false); });

    var PS = 0.72;          // how far the page is zoomed out in the pane
    var MIN_LOAD = opts.inBox ? 900 : 1400;    // the loading animation always gets this long
    var DISSOLVE = opts.inBox ? 1700 : 2100;
    var UNSCRAMBLE = opts.inBox ? 1300 : 1600; // VIEW PROJECT settles a little before the dissolve ends
    var TICK = 70;          // ms between scrambled-letter changes
    var CROP_W = 700;       // in-box: most page px shown across, centred (the 500 px phone render fits whole)

    var manifest = null;
    var manifestP = fetch('assets/preview/previews.json', { cache: 'no-cache' })
      .then(function (r) { return r.ok ? r.json() : {}; })
      .catch(function () { return {}; })
      .then(function (j) { manifest = j; return j; });

    // videos play in here, under the navy cover, and are copied into the canvas
    var holder = document.createElement('div');
    holder.className = opts.inBox ? 'bpv-media' : 'preview-media';
    holder.setAttribute('aria-hidden', 'true');
    stage.insertBefore(holder, stage.firstChild);

    var token = 0, current = null, cycleTimer = 0, loadTimer = 0;
    var playing = [];
    var images = {};

    function loadImage(url) {
      if (!images[url]) {
        images[url] = new Promise(function (resolve, reject) {
          var im = new Image();
          im.decoding = 'async';
          im.onload = function () { resolve(im); };
          im.onerror = function () { delete images[url]; reject(new Error('img')); };
          im.src = url;
        });
      }
      return images[url];
    }

    function makeVideo(src) {
      var v = document.createElement('video');
      v.muted = true; v.defaultMuted = true; v.loop = true; v.playsInline = true;
      v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
      v.preload = 'auto';
      v.src = src;
      holder.appendChild(v);
      playing.push(v);
      var pr = v.play();
      if (pr && pr.catch) pr.catch(function () {});
      return v;
    }

    function clearMedia() {
      playing.forEach(function (v) {
        try { v.pause(); v.removeAttribute('src'); v.load(); } catch (_) {}
        if (v.parentNode) v.parentNode.removeChild(v);
      });
      playing = [];
    }

    function setState(s) { pane.setAttribute('data-state', s); }

    function setLink(p) {
      link.removeAttribute('target');
      link.removeAttribute('rel');
      link.removeAttribute('aria-disabled');
      if (p.href) {
        link.setAttribute('href', p.href);
        link.setAttribute('aria-label', 'Open ' + p.title);
        label('LOADING');            // becomes VIEW PROJECT when the page is in
      } else if (p.external) {
        link.setAttribute('href', p.external);
        link.setAttribute('target', '_blank');
        link.setAttribute('rel', 'noopener');
        link.setAttribute('aria-label', 'Open ' + p.title + ' in a new tab');
        label('VISIT ' + new URL(p.external).host.toUpperCase());
      } else {
        link.removeAttribute('href');
        link.setAttribute('aria-disabled', 'true');
        link.setAttribute('aria-label', p.title + ', coming soon');
        label('COMING SOON');
      }
    }

    /* the label in the middle of the pane. With scramble, the new text
       resolves left to right out of random characters. */
    var labelTimer = 0;
    var GLYPHS = '!@#$%^&*()_+?><:{}[]';
    function label(text, ms) {
      clearInterval(labelTimer);
      if (!ms || REDUCED_MQ.matches) { ctaEl.textContent = text; return; }
      var n = text.length, t0 = performance.now();
      // letters settle one after another, the last one exactly at ms;
      // the unsettled ones change every TICK
      var shownTick = -1, shownFixed = -1, tail = '';
      labelTimer = setInterval(function () {
        var el = performance.now() - t0, p = el / ms, tk = Math.floor(el / TICK);
        var fixed = Math.min(n, Math.floor(p * n));
        if (p < 1 && tk === shownTick && fixed === shownFixed) return;
        if (tk !== shownTick || !tail) {              // new random letters only once per tick
          tail = '';
          for (var k = 0; k < n; k++) tail += text.charAt(k) === ' ' ? ' ' : GLYPHS.charAt(Math.floor(Math.random() * GLYPHS.length));
        }
        shownTick = tk; shownFixed = fixed;
        ctaEl.textContent = text.substring(0, fixed) + tail.substring(fixed);
        if (p >= 1) { clearInterval(labelTimer); ctaEl.textContent = text; }
      }, 30);
    }

    /* the pre-rendered width closest to how wide the page is in this pane;
       in a card, always the narrowest: the phone version of the page */
    function pickVariant(entry) {
      var want = (stage.clientWidth || 360) / PS, best = null;
      Object.keys(entry).forEach(function (k) {
        var v = entry[k];
        if (opts.inBox) { if (!best || v.w < best.w) best = v; return; }
        if (!best || Math.abs(v.w - want) < Math.abs(best.w - want)) best = v;
      });
      return best;
    }

    /* the part of the page across the pane, in page px: the full width
       (in a card, no more than the middle CROP_W) */
    function viewOf(v) {
      var w = opts.inBox ? Math.min(v.w, CROP_W) : v.w;
      return { x: (v.w - w) / 2, w: w };
    }

    /* how far down the render the preview starts (page px): at the page's
       first video, a little above it, so section headings and the like
       above the main media are skipped. Pages without videos start at the
       top. data-preview-top on a card starts its preview that much further
       down. */
    function contentTop(v) {
      var ys = (v.media || []).map(function (m) { return m.r[1]; });
      if (!ys.length) return v.shift || 0;
      var first = Math.min.apply(null, ys);
      // a first video that's far down the page isn't the page's main media:
      // the pictures above it are, so start at the top
      return (first > v.w * 0.6 ? 0 : Math.max(0, first - 8)) + (v.shift || 0);
    }

    /* a page drawn on a white sheet (the steering robot's) keeps the sheet,
       but darker: the near-white that reaches the picture's edges is found
       working inward from the edges (whites enclosed inside photos are left
       alone), widened by a few px to take in the soft edges of the ink, and
       every grey pixel in it is darkened by the same factor. White becomes
       a dark blue-grey, black ink stays black, and coloured media isn't
       touched (videos are painted over it afterwards). */
    var SHEET = [0.36, 0.4, 0.47];       // what's left of red, green and blue
    function dimSheet(x, w, h) {
      var im;
      try { im = x.getImageData(0, 0, w, h); } catch (_) { return; }
      var d = im.data, seen = new Uint8Array(w * h), stack = [];
      function white(i) {
        var o = i * 4, r = d[o], g = d[o + 1], b = d[o + 2];
        return r > 226 && g > 226 && b > 226 && Math.max(r, g, b) - Math.min(r, g, b) < 16;
      }
      function seed(i) { if (!seen[i] && white(i)) { seen[i] = 1; stack.push(i); } }
      var edge = Math.max(2, Math.round(w * 0.02)), X, Y, i, o;
      for (Y = 0; Y < h; Y++) for (X = 0; X < edge; X++) { seed(Y * w + X); seed(Y * w + w - 1 - X); }
      for (X = 0; X < w; X++) { seed(X); seed((h - 1) * w + X); }
      if (!stack.length) return;
      while (stack.length) {
        i = stack.pop(); var px = i % w;
        if (px > 0) seed(i - 1);
        if (px < w - 1) seed(i + 1);
        if (i >= w) seed(i - w);
        if (i < w * (h - 1)) seed(i + w);
      }
      // widen by 4 px (a pass across, then a pass down)
      var GROW = 4, wide = new Uint8Array(w * h), run;
      for (Y = 0; Y < h; Y++) {
        run = 0;
        for (X = 0; X < w; X++) { i = Y * w + X; if (seen[i]) run = GROW + 1; if (run > 0) { wide[i] = 1; run--; } }
        run = 0;
        for (X = w - 1; X >= 0; X--) { i = Y * w + X; if (seen[i]) run = GROW + 1; if (run > 0) { wide[i] = 1; run--; } }
      }
      for (X = 0; X < w; X++) {
        run = 0;
        for (Y = 0; Y < h; Y++) { i = Y * w + X; if (wide[i]) run = GROW + 1; if (run > 0) { seen[i] = 1; run--; } }
        run = 0;
        for (Y = h - 1; Y >= 0; Y--) { i = Y * w + X; if (wide[i]) run = GROW + 1; if (run > 0) { seen[i] = 1; run--; } }
      }
      for (i = 0; i < w * h; i++) {
        if (!seen[i]) continue;
        o = i * 4;
        var r = d[o], g = d[o + 1], b = d[o + 2];
        if (Math.max(r, g, b) - Math.min(r, g, b) > 28) continue;      // coloured: not sheet or ink
        d[o] = r * SHEET[0]; d[o + 1] = g * SHEET[1]; d[o + 2] = b * SHEET[2];
      }
      x.putImageData(im, 0, 0);
    }

    /* how much plain page colour there is down each side of the picture
       (picture px), the same on both sides: the page's own side padding. The
       videos' places are blank in the picture, so they're counted from the list. */
    function sideMargin(x, w, h, v, top, s, ox) {
      var im, lo = w, hi = -1, X, Y;
      try { im = x.getImageData(0, 0, w, h); } catch (_) { return 0; }
      var d = im.data, hits = new Uint16Array(w);
      for (Y = 0; Y < h; Y++) {
        for (X = 0; X < w; X++) {
          var o = (Y * w + X) * 4;
          if (Math.abs(d[o] - 5) + Math.abs(d[o + 1] - 18) + Math.abs(d[o + 2] - 32) > 40) hits[X]++;
        }
      }
      for (X = 0; X < w; X++) if (hits[X] > 3) { if (X < lo) lo = X; hi = X; }
      (v.media || []).forEach(function (m) {
        if ((m.r[1] - top) * s >= h) return;
        lo = Math.min(lo, Math.max(0, Math.floor((m.r[0] - ox) * s)));
        hi = Math.max(hi, Math.min(w, Math.ceil((m.r[0] - ox + m.r[2]) * s)) - 1);
      });
      if (hi < lo) return 0;
      return clamp(Math.min(lo, w - 1 - hi), 0, Math.round(w * 0.12));
    }

    /* the picture, cut to the pane's shape: from contentTop down and, across,
       only the page's content without its side padding, so the content
       reaches the pane's sides. A white sheet under the page is darkened.
       Leaves what it cut on v (x0 and cw, page px) for the videos painted
       over it. */
    function crop(img, v) {
      var view = viewOf(v), s = img.naturalWidth / v.w, top = contentTop(v);
      var aspect = (stage.clientHeight || 1) / (stage.clientWidth || 1);
      var fw = Math.round(view.w * s), fh = Math.round(fw * aspect);
      var full = document.createElement('canvas');
      full.width = fw; full.height = fh;
      var x = full.getContext('2d', { willReadFrequently: true });
      x.fillStyle = '#051220';
      x.fillRect(0, 0, fw, fh);
      x.drawImage(img, -Math.round(view.x * s), -Math.round(top * s));
      dimSheet(x, fw, fh);
      var mg = sideMargin(x, fw, fh, v, top, s, view.x);
      v.x0 = view.x + mg / s;
      v.cw = view.w - 2 * mg / s;
      if (!mg) return full;
      var c = document.createElement('canvas');
      c.width = fw - 2 * mg; c.height = Math.round(c.width * aspect);
      c.getContext('2d').drawImage(full, -mg, 0);
      return c;
    }

    var BLENDS = { lighten: 1, screen: 1, multiply: 1, darken: 1, overlay: 1, 'color-dodge': 1, difference: 1 };

    /* paints the page's videos (or their stills, until they play) where
       they sit on the page */
    /* 'assets/anim/steeringAnim-960.mp4' -> 'steeringAnim' */
    function animKey(url) {
      return String(url || '').split('?')[0].split('/').pop().replace(/(-960|-1280)?\.(mp4|webm)$/i, '');
    }

    function pageLayer(v, box) {
      // the page's header animation is the same clip as the card's, so the
      // card's own (already playing) video is drawn there: the loading
      // animation carries straight on into the page instead of restarting
      var cardVid = box && box.querySelector('video.anims');
      var cardKey = cardVid ? animKey(cardVid.currentSrc || cardVid.getAttribute('src')) : null;
      // only the media that's actually inside the pane, and the small phone
      // copies of the clips (the pane shows them a few hundred px wide)
      var view = v.cw ? { x: v.x0, w: v.cw } : viewOf(v);      // see crop()
      var top = contentTop(v);
      var shownH = view.w * (stage.clientHeight || 1) / (stage.clientWidth || 1);
      var small = (stage.clientWidth || 0) < 700;
      var items = (v.media || []).filter(function (m) { return m.r[1] - top < shownH; }).map(function (m) {
        var same = cardKey && animKey(m.src) === cardKey;
        var src = small ? m.src.replace(/^assets\/web\/([^/]+\.mp4)$/, 'assets/web/sm/$1') : m.src;
        var it = { m: m, vid: same ? cardVid : makeVideo(src), still: null };
        if (m.poster) loadImage(m.poster).then(function (im) { it.still = im; }, function () {});
        return it;
      });
      return function paint(ctx, w) {
        var k = w / view.w, ox = view.x;
        for (var i = 0; i < items.length; i++) {
          var it = items[i], m = it.m, el = null, nw, nh;
          if (it.vid.readyState >= 2 && it.vid.videoWidth) { el = it.vid; nw = el.videoWidth; nh = el.videoHeight; }
          else if (it.still) { el = it.still; nw = el.naturalWidth; nh = el.naturalHeight; }
          if (!el || !nw || !nh) continue;
          var dx = m.r[0] - ox, dy = m.r[1] - top, dw = m.r[2], dh = m.r[3];
          var sx = 0, sy = 0, sw = nw, sh = nh, sc;
          if (m.fit === 'cover') {
            sc = Math.max(dw / nw, dh / nh); sw = dw / sc; sh = dh / sc; sx = (nw - sw) / 2; sy = (nh - sh) / 2;
          } else if (m.fit !== 'fill') {      // contain (and the default for video)
            sc = Math.min(dw / nw, dh / nh); dx += (dw - nw * sc) / 2; dy += (dh - nh * sc) / 2; dw = nw * sc; dh = nh * sc;
          }
          ctx.save();
          ctx.beginPath();
          ctx.rect((m.clip[0] - ox) * k, (m.clip[1] - top) * k, m.clip[2] * k, m.clip[3] * k);
          ctx.clip();
          ctx.globalAlpha = Math.min(1, m.op);
          // data-preview-bright on a card: for a page whose videos are dark
          var flt = (m.filter && m.filter !== 'none' ? m.filter + ' ' : '') + (v.bright && v.bright !== 1 ? 'brightness(' + v.bright + ')' : '');
          if (flt) ctx.filter = flt;
          ctx.globalCompositeOperation = BLENDS[m.blend] ? m.blend : 'source-over';
          try { ctx.drawImage(el, sx, sy, sw, sh, dx * k, dy * k, dw * k, dh * k); } catch (_) {}
          ctx.restore();
        }
      };
    }

    /* a card's animation, centred and enlarged (black drops out) */
    function cardLayer(box, el, zoom) {
      el = el || box.querySelector('.anims');
      if (!el) return null;
      var isVideo = el.tagName === 'VIDEO';
      zoom = zoom || parseFloat(box.getAttribute('data-preview-zoom')) || 2.3;
      return function paint(ctx, w, h) {
        var nw = isVideo ? el.videoWidth : el.naturalWidth, nh = isVideo ? el.videoHeight : el.naturalHeight;
        if (isVideo ? el.readyState < 2 : !el.complete) return;
        if (!nw || !nh) return;
        // most card renders have wide empty margins, so scale up past 'contain'
        var k = Math.min(w / nw, h / nh) * zoom;
        var dw = nw * k, dh = nh * k;
        ctx.globalCompositeOperation = 'lighten';
        try { ctx.drawImage(el, (w - dw) / 2, (h - dh) / 2, dw, dh); } catch (_) {}
        ctx.globalCompositeOperation = 'source-over';
      };
    }

    function show(box) {
      var p = projectOf(box);
      var my = ++token;
      current = box;
      clearTimeout(cycleTimer);
      clearTimeout(loadTimer);
      clearMedia();
      setLink(p);
      link.classList.remove('nudge');
      R.start();

      wake(box.querySelector('video[data-lazy]'));
      var card = opts.inBox ? null : cardLayer(box);

      // no page of ours: the card's own animation, live, or a longer clip
      // made just for the preview (TUBAA: both propellers in one loop)
      if (!p.href) {
        setState('static');
        var own = box.getAttribute('data-preview-src');
        if (own) card = cardLayer(box, makeVideo(own));
        R.crossTo(null, card ? 'content' : 'empty', card, { dur: DISSOLVE });
        return;
      }

      // the loading animation (the card's animation, dimmed) plays for a
      // moment, then the page dissolves in over it
      setState('loading');
      R.crossTo(null, card ? 'content' : 'empty', card, { dur: 700, level: card ? -0.15 : (opts.inBox ? -0.45 : -0.3) });
      var t0 = performance.now();

      manifestP.then(function () {
        if (my !== token) return null;
        var entry = manifest && manifest[p.href];
        if (!entry) throw new Error('no preview');
        var v = pickVariant(entry);
        v.shift = parseFloat(box.getAttribute('data-preview-top')) || 0;
        v.bright = parseFloat(box.getAttribute('data-preview-bright')) || 1;
        return loadImage(v.img).then(function (img) {
          if (my !== token) return;
          var base = crop(img, v);
          var live = pageLayer(v, box); // videos start now, so they're ready for the reveal
          loadTimer = setTimeout(function () {
            if (my !== token) return;
            setState('frame');
            // the label unscrambles while the page dithers in, done just before it
            label('VIEW PROJECT', UNSCRAMBLE);
            R.crossTo(base, 'content', live, { dur: DISSOLVE, ease: 'linear' });
          }, Math.max(0, MIN_LOAD - (performance.now() - t0)));
        });
      }).catch(function () {
        if (my !== token) return;
        setState('static');
        label('VIEW PROJECT', 600);
        R.reveal(0);
      });
    }

    function nudge() {
      link.classList.remove('nudge');
      void link.offsetWidth;        // restart the animation
      link.classList.add('nudge');
    }

    function unload() {
      token++;
      current = null;
      clearTimeout(cycleTimer);
      clearTimeout(loadTimer);
      clearMedia();
      R.stop();
      R.hold();
      setState('loading');
    }

    var paused = false;
    function resume() {
      if (!current || paused) return;
      R.start();
      playing.forEach(function (v) { var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); });
    }

    /* off screen (scrolled away along the strip): stop drawing and decoding */
    function pause(off) {
      paused = !!off;
      if (!current) return;
      if (paused) { R.stop(); playing.forEach(function (v) { if (!v.paused) v.pause(); }); }
      else resume();
    }

    /* dither the picture away, then run fn (the pane is then dropped) */
    function cover(fn) {
      token++;
      clearTimeout(cycleTimer);
      clearTimeout(loadTimer);
      R.cover(fn);
    }

    // phones pause background video when the tab is hidden
    document.addEventListener('visibilitychange', function () { if (!document.hidden) resume(); });

    return { show: show, nudge: nudge, unload: unload, resume: resume, pause: pause, cover: cover, box: function () { return current; } };
  }

  var Preview = makePreview(document.getElementById('preview'));

  /* ------------------------------------------------------------------
     Desktop: the preview inside the open card
     Two panes take turns. Opening a card takes a free pane (or the one
     still fading out of the last card, cut short), moves it into the
     card and starts it; closing one dithers its picture away while the
     card shrinks, then puts the pane back.
     ------------------------------------------------------------------ */
  var InBox = (function () {
    var slots = [0, 1].map(function () {
      var el = document.createElement('div');
      el.className = 'bpv';
      el.setAttribute('data-state', 'loading');
      el.innerHTML =
        '<div class="bpv-stage">' +
          '<canvas class="bpv-dither" aria-hidden="true"></canvas>' +
          '<a class="bpv-open" href="#" tabindex="-1" aria-hidden="true"><span class="bpv-cta">LOADING</span></a>' +
        '</div>';
      var s = { el: el, box: null, leaving: false, timer: 0, P: null };
      s.P = makePreview(el, { inBox: true });
      // the pane is the way into the project; keep the click off the card
      // (which would close it) and go through the loading screen
      el.querySelector('.bpv-open').addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (s.box && !s.leaving && s.box.classList.contains('active')) openProject(s.box);
      });
      el.addEventListener('click', function (e) { e.stopPropagation(); });
      return s;
    });

    // pause the pane while its card is scrolled out of view
    var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        slots.forEach(function (s) { if (s.el === e.target && !s.leaving) s.P.pause(!e.isIntersecting); });
      });
    }, { root: track, rootMargin: '0px 10% 0px 10%' }) : null;

    function drop(s) {
      clearTimeout(s.timer);
      if (io) io.unobserve(s.el);
      s.P.unload();
      if (s.el.parentNode) s.el.parentNode.removeChild(s.el);
      s.box = null;
      s.leaving = false;
    }

    function slotFor(box) {
      for (var i = 0; i < slots.length; i++) if (slots[i].box === box) return slots[i];
      return null;
    }

    function mount(box, delay) {
      var s = slotFor(box);
      if (s && !s.leaving) return;
      if (s) drop(s);                      // reopened while it was closing: start over
      s = slots.filter(function (x) { return !x.box; })[0] ||
          slots.filter(function (x) { return x.leaving; })[0] || slots[0];
      if (s.box) drop(s);
      s.box = box;
      s.el.setAttribute('data-state', 'loading');
      box.appendChild(s.el);
      if (io) io.observe(s.el);
      s.P.pause(false);
      clearTimeout(s.timer);
      s.timer = setTimeout(function () { if (s.box === box && !s.leaving) s.P.show(box); }, delay || 120);
    }

    function release(box) {
      var s = slotFor(box);
      if (!s || s.leaving) return;
      s.leaving = true;
      clearTimeout(s.timer);
      s.P.cover(function () {
        // let the card finish closing over it before the pane goes
        s.timer = setTimeout(function () { if (s.leaving) drop(s); }, 500);
      });
      // a safety net in case the renderer was paused off screen
      setTimeout(function () { if (s.leaving && s.box === box) drop(s); }, 2500);
    }

    function clear() { slots.forEach(drop); }

    function resume() { slots.forEach(function (s) { if (s.box && !s.leaving) s.P.resume(); }); }

    return { mount: mount, release: release, clear: clear, resume: resume };
  })();

  /* ------------------------------------------------------------------
     Layout changes (rotate phone, resize window)
     ------------------------------------------------------------------ */
  function enterLayout() {
    if (isSplit()) {
      InBox.clear();
      var box = activeBox() || boxes[0];
      setActive(box);
      // on first load the preview starts 1.5 s into the loading screen:
      // late enough that its loading animation is still showing when the
      // screen dithers away, early enough that the page dissolves in soon after
      if (window.__nvLoading && !window.__nvLoaded) {
        var wait = PREVIEW_DELAY - (performance.now() - (window.__nvLoadStart || 0));
        setTimeout(function () { if (isSplit() && activeBox() === box) Preview.show(box); }, Math.max(0, wait));
      } else {
        Preview.show(box);
      }
      // centre without animating on first paint
      track.scrollLeft = clamp(box.offsetLeft + box.offsetWidth / 2 - track.clientWidth / 2, 0, maxScroll());
    } else {
      Preview.unload();
      var open = activeBox();
      if (open) {
        var first = window.__nvLoading && !window.__nvLoaded;
        InBox.mount(open, first ? Math.max(120, PREVIEW_DELAY - (performance.now() - (window.__nvLoadStart || 0))) : 120);
      }
    }
    placeHandle(true);
  }

  function onMQChange() { cancelFollow(); enterLayout(); }
  if (SPLIT_MQ.addEventListener) SPLIT_MQ.addEventListener('change', onMQChange);
  else if (SPLIT_MQ.addListener) SPLIT_MQ.addListener(onMQChange);

  // Coming back via the browser back button restores this page from bfcache;
  // make sure the preview is still populated.
  window.addEventListener('pageshow', function (e) {
    if (!e.persisted) return;
    var box = activeBox();
    if (!box) return;
    if (isSplit()) Preview.show(box);
    else { InBox.clear(); InBox.mount(box); }
  });

  enterLayout();
})();

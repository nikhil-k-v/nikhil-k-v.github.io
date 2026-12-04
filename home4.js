/* =====================================================================
   HOME 4 (prototype, index4.html) — runs after home2.js, which it
   leaves alone. Adds:

   1. Mouse drag on the strip, like a finger on a touchscreen: the strip
      follows the pointer, keeps its momentum when let go, and stretches
      a little past either end before springing back. A press that moves
      less than DRAG_START px is still a click, so cards open and close
      as before; a real drag swallows the click that follows it.
   2. The ruler: one tick per card on the scrollbar, the handle sized to
      the part of the strip that's on screen. A tick scrolls its card to
      the middle.
   3. "IV / XII": tells each sheet number how many sheets there are.

   Touch is left to the browser's own scrolling. Nothing here runs in the
   portrait split view.
   ===================================================================== */
(function () {
  'use strict';

  var track = document.querySelector('.track');
  if (!track || !document.body.classList.contains('home4')) return;

  var boxes = Array.prototype.slice.call(track.querySelectorAll('.box'));
  var bar = document.querySelector('.scrollbar');
  var handle = bar ? bar.querySelector('.handle') : null;
  var SPLIT_MQ = window.matchMedia('(orientation: portrait) and (max-width: 1100px)');
  var REDUCED_MQ = window.matchMedia('(prefers-reduced-motion: reduce)');

  var DRAG_START = 6;        // px of travel before a press becomes a drag
  var FRICTION = 0.9965;     // velocity kept per ms while gliding
  var MIN_SPEED = 0.02;      // px/ms: the glide stops below this
  var STOP_TAP_SPEED = 0.3;  // a press that halts a glide faster than this isn't a click

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function maxScroll() { return Math.max(0, track.scrollWidth - track.clientWidth); }
  function firstLabel(box) { return box.querySelector('.index-label:not(.cat)'); }

  /* ---- sheet count ---- */
  (function () {
    var last = boxes.length ? firstLabel(boxes[boxes.length - 1]) : null;
    var of = last ? last.textContent.trim() : '';
    if (!of) return;
    boxes.forEach(function (b) { var l = firstLabel(b); if (l) l.setAttribute('data-of', of); });
  })();

  /* ------------------------------------------------------------------
     Drag
     ------------------------------------------------------------------ */
  var press = null;       // the pointer that's down, if any
  var speed = 0;          // px/ms, positive = strip moving left (scrollLeft growing)
  var glideRaf = 0;
  var swallowClick = false;
  var settleTimer = 0;

  // stretch past an end: follows the pointer less and less the further it goes
  function rubber(over) {
    var d = track.clientWidth || 1;
    var a = Math.abs(over);
    return (over < 0 ? -1 : 1) * (1 - 1 / (a * 0.55 / d + 1)) * d * 0.5;
  }
  var pulled = false;
  function setPull(px) {
    pulled = !!px;
    track.style.transform = px ? 'translateX(' + (-px).toFixed(1) + 'px)' : '';
  }
  function settle() {
    clearTimeout(settleTimer);
    if (!pulled) return;
    pulled = false;
    track.classList.add('is-settling');
    track.style.transform = 'translateX(0px)';
    settleTimer = setTimeout(function () {
      track.classList.remove('is-settling');
      track.style.transform = '';
    }, 600);
  }
  function stopGlide() {
    if (glideRaf) cancelAnimationFrame(glideRaf);
    glideRaf = 0;
  }
  function glide() {
    stopGlide();
    if (REDUCED_MQ.matches || Math.abs(speed) < MIN_SPEED) { speed = 0; return; }
    var last = performance.now();
    var pos = track.scrollLeft;     // kept here: scrollLeft reads back rounded
    function step(now) {
      var dt = Math.min(48, now - last); last = now;
      pos += speed * dt;
      var max = maxScroll();
      var hitEnd = pos < 0 || pos > max;
      pos = clamp(pos, 0, max);
      track.scrollLeft = pos;
      speed *= Math.pow(FRICTION, dt);
      if (hitEnd) {
        // ran into an end with speed left: a small bump out and back
        clearTimeout(settleTimer);
        track.classList.remove('is-settling');
        setPull(clamp(speed * 55, -70, 70));
        requestAnimationFrame(function () { requestAnimationFrame(settle); });
        speed = 0;
      }
      glideRaf = (Math.abs(speed) >= MIN_SPEED) ? requestAnimationFrame(step) : 0;
    }
    glideRaf = requestAnimationFrame(step);
  }

  function ignores(target) {
    // the ruler has its own handle drag and tick buttons
    return !!(bar && bar.contains(target));
  }

  track.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'touch' || e.button !== 0 || SPLIT_MQ.matches || ignores(e.target)) return;
    var wasGliding = glideRaf && Math.abs(speed) > STOP_TAP_SPEED;
    stopGlide();
    clearTimeout(settleTimer);
    track.classList.remove('is-settling');
    press = {
      id: e.pointerId, x0: e.clientX, scroll0: track.scrollLeft,
      dragging: false, halted: wasGliding,
      samples: [[e.timeStamp, e.clientX]]
    };
    speed = 0;
  });

  window.addEventListener('pointermove', function (e) {
    if (!press || e.pointerId !== press.id) return;
    var dx = e.clientX - press.x0;
    if (!press.dragging) {
      if (Math.abs(dx) < DRAG_START) return;
      press.dragging = true;
      press.x0 += dx > 0 ? DRAG_START : -DRAG_START;   // no jump when the drag starts
      dx = e.clientX - press.x0;
      document.body.classList.add('is-dragging');
      try { track.setPointerCapture(press.id); } catch (_) {}
    }
    var want = press.scroll0 - dx;
    var got = clamp(want, 0, maxScroll());
    track.scrollLeft = got;
    setPull(want === got ? 0 : rubber(want - got));
    press.samples.push([e.timeStamp, e.clientX]);
    while (press.samples.length > 2 && e.timeStamp - press.samples[0][0] > 110) press.samples.shift();
    e.preventDefault();
  });

  function release(e) {
    if (!press || e.pointerId !== press.id) return;
    var p = press; press = null;
    if (!p.dragging) {
      if (p.halted) armSwallow();
      return;
    }
    document.body.classList.remove('is-dragging');
    try { track.releasePointerCapture(p.id); } catch (_) {}
    armSwallow();
    var wasPulled = pulled;
    settle();
    var a = p.samples[0], b = p.samples[p.samples.length - 1];
    var dt = b[0] - a[0];
    // a pause before letting go means no throw
    speed = (!wasPulled && dt > 8 && e.timeStamp - b[0] < 100) ? -(b[1] - a[1]) / dt : 0;
    speed = clamp(speed, -6, 6);
    glide();
  }
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);

  // the click that ends a drag (or halts a glide) mustn't open or close a card
  function armSwallow() {
    swallowClick = true;
    setTimeout(function () { swallowClick = false; }, 60);
  }
  window.addEventListener('click', function (e) {
    if (!swallowClick) return;
    swallowClick = false;
    e.stopPropagation();
    e.preventDefault();
  }, true);

  track.addEventListener('dragstart', function (e) { e.preventDefault(); });
  document.addEventListener('wheel', function () { stopGlide(); speed = 0; }, { passive: true });
  window.addEventListener('keydown', function () { stopGlide(); speed = 0; });

  /* ------------------------------------------------------------------
     Ruler
     ------------------------------------------------------------------ */
  if (bar && handle) {
    var ticks = boxes.map(function (box) {
      var t = document.createElement('button');
      var l = firstLabel(box);
      var title = box.querySelector('.s-title');
      t.type = 'button';
      t.className = 'tick';
      t.setAttribute('aria-label', 'Scroll to ' + (title ? title.textContent.trim() : 'project'));
      t.appendChild(document.createElement('i'));
      var s = document.createElement('span');
      s.textContent = l ? l.textContent.trim() : '';
      t.appendChild(s);
      t.addEventListener('click', function () { scrollToBox(box); });
      bar.appendChild(t);
      return t;
    });

    var place = function () {
      var sw = track.scrollWidth || 1;
      handle.style.width = clamp(track.clientWidth / sw * 100, 4, 100) + '%';
      for (var i = 0; i < boxes.length; i++) {
        ticks[i].style.left = ((boxes[i].offsetLeft + boxes[i].offsetWidth / 2) / sw * 100) + '%';
        ticks[i].classList.toggle('on', boxes[i].classList.contains('active'));
      }
    };

    // cards change width for a while after one opens or closes: follow them
    var until = 0, placeRaf = 0;
    var follow = function (ms) {
      until = Math.max(until, performance.now() + ms);
      if (placeRaf) return;
      (function loop() {
        place();
        // home2.js reads the handle's width to place it, so nudge it to re-place
        track.dispatchEvent(new Event('scroll'));
        placeRaf = performance.now() < until ? requestAnimationFrame(loop) : 0;
      })();
    };
    if ('MutationObserver' in window) {
      var mo = new MutationObserver(function () { follow(1900); });
      boxes.forEach(function (b) { mo.observe(b, { attributes: true, attributeFilter: ['class'] }); });
    }
    window.addEventListener('resize', function () { follow(300); });
    window.addEventListener('load', function () { follow(300); });
    follow(300);

    var scrollRaf = 0;
    var scrollToBox = function (box) {
      stopGlide(); speed = 0;
      if (scrollRaf) cancelAnimationFrame(scrollRaf);
      var from = track.scrollLeft;
      var to = clamp(box.offsetLeft + box.offsetWidth / 2 - track.clientWidth / 2, 0, maxScroll());
      if (REDUCED_MQ.matches) { track.scrollLeft = to; return; }
      var t0 = performance.now(), dur = clamp(Math.abs(to - from) * 0.45, 280, 900);
      (function step(now) {
        var t = Math.min(1, ((now || performance.now()) - t0) / dur);
        var k = 1 - Math.pow(1 - t, 3);
        track.scrollLeft = from + (to - from) * k;
        scrollRaf = t < 1 ? requestAnimationFrame(step) : 0;
      })();
    };
    track.addEventListener('pointerdown', function () { if (scrollRaf) { cancelAnimationFrame(scrollRaf); scrollRaf = 0; } });
  }
})();

/* =====================================================================
   The cursor: a ring drawn where the pointer is, in place of the system
   arrow. It sits exactly on the pointer (moved in the pointermove handler,
   no easing, so it never trails), shrinks and fills while a button is held,
   widens while the strip is being dragged, and grows over things that do
   something when clicked (links, buttons, the ruler).

   Only for a mouse or trackpad. Touch, forced colours, and "more contrast"
   keep the system's own cursor, and so does everything if this script
   doesn't run: the arrow is only hidden by the class set here.
   ===================================================================== */
(function () {
  'use strict';
  if (!document.body.classList.contains('home4')) return;
  var FINE = window.matchMedia('(hover: hover) and (pointer: fine)');
  var PLAIN = window.matchMedia('(forced-colors: active), (prefers-contrast: more)');
  if (!FINE.matches || PLAIN.matches) return;

  var ring = document.createElement('div');
  ring.className = 'ring-cursor';
  ring.setAttribute('aria-hidden', 'true');
  ring.appendChild(document.createElement('i'));
  document.documentElement.appendChild(ring);

  var ACTS = 'a[href], button, .handle, .tick, [role="link"]';
  var shown = false;

  function show(on) {
    if (on === shown) return;
    shown = on;
    ring.classList.toggle('is-on', on);
    document.body.classList.toggle('has-ring', on);
  }

  window.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') { show(false); return; }
    ring.style.transform = 'translate3d(' + e.clientX + 'px,' + e.clientY + 'px,0)';
    var t = e.target;
    var act = !!(t && t.closest && t.closest(ACTS)) && !document.body.classList.contains('is-dragging');
    ring.classList.toggle('is-act', act);
    show(true);
  }, true);
  window.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'touch') { show(false); return; }
    ring.classList.add('is-down');
  }, true);
  function up() { ring.classList.remove('is-down'); }
  window.addEventListener('pointerup', up, true);
  window.addEventListener('pointercancel', up, true);
  document.documentElement.addEventListener('pointerleave', function () { show(false); });
  window.addEventListener('blur', function () { show(false); up(); });
})();

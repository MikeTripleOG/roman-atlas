/*!
 * Roma: The Roman Atlas — motion helpers (dependency-free, ~ES2019)
 * Load after motion-tokens.css. Exposes window.RomaMotion.
 *
 *   RomaMotion.playIntroOnce({ overlay, emblem, wordmark, map, onDone })
 *   RomaMotion.flyToDuration(from, to, viewport)           -> ms
 *   RomaMotion.flyTo(cam, target, { apply, viewport, onDone }) -> cancel()
 *   RomaMotion.createSheet(sheetEl, { peek, half, full, onChange })
 *   RomaMotion.BorderMorph                                 -> precompute + interpolate rings
 *   RomaMotion.runBattleSequence(items, hooks, opts)       -> cancel()
 *   RomaMotion.Spring, RomaMotion.tween, RomaMotion.reducedMotion()
 */
(function (global) {
  "use strict";

  var INTRO_KEY = "roma.introSeen.v2";

  function reducedMotion() {
    return !!(global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }

  /* Easing functions matching the CSS tokens. */
  var Ease = {
    // cubic-bezier solver (Newton + bisection), same math browsers use
    cubicBezier: function (x1, y1, x2, y2) {
      function A(a, b) { return 1 - 3 * b + 3 * a; }
      function B(a, b) { return 3 * b - 6 * a; }
      function C(a) { return 3 * a; }
      function calc(t, a, b) { return ((A(a, b) * t + B(a, b)) * t + C(a)) * t; }
      function slope(t, a, b) { return 3 * A(a, b) * t * t + 2 * B(a, b) * t + C(a); }
      function tForX(x) {
        var t = x;
        for (var i = 0; i < 6; i++) {
          var s = slope(t, x1, x2);
          if (s === 0) break;
          t -= (calc(t, x1, x2) - x) / s;
        }
        return t;
      }
      return function (x) { return x <= 0 ? 0 : x >= 1 ? 1 : calc(tForX(x), y1, y2); };
    }
  };
  Ease.standard = Ease.cubicBezier(0.2, 0, 0, 1);
  Ease.exit = Ease.cubicBezier(0.3, 0, 1, 1);
  Ease.inOut = Ease.cubicBezier(0.65, 0, 0.35, 1);
  Ease.glide = Ease.cubicBezier(0.4, 0, 0.2, 1);
  // "fly-to" camera curve from van Wijk & Nuij style: slow-fast-slow
  Ease.camera = Ease.cubicBezier(0.5, 0, 0.2, 1);

  /* ------------------------------------------------------------------
   * tween: rAF-driven 0→1 progress. Returns cancel().
   * onUpdate runs inside rAF, so callers should only write transform/opacity
   * or push canvas state; never read layout (offsetWidth etc.) here.
   * ------------------------------------------------------------------ */
  function tween(duration, ease, onUpdate, onDone) {
    var t0 = null, raf = 0, cancelled = false;
    if (duration <= 0) {
      onUpdate(1);
      if (onDone) onDone(false);
      return function () {};
    }
    function frame(now) {
      if (cancelled) return;
      if (t0 === null) t0 = now;
      var t = clamp((now - t0) / duration, 0, 1);
      onUpdate(ease ? ease(t) : t, t);
      if (t < 1) raf = requestAnimationFrame(frame);
      else if (onDone) onDone(false);
    }
    raf = requestAnimationFrame(frame);
    return function () { cancelled = true; cancelAnimationFrame(raf); if (onDone) onDone(true); };
  }

  /* ------------------------------------------------------------------
   * Spring: critically-ish damped spring integrated with fixed substeps.
   * step(dtMs) advances and returns position. Done when |v| and |x-target| small.
   * ------------------------------------------------------------------ */
  function Spring(opts) {
    opts = opts || {};
    this.k = opts.stiffness || 380;
    this.c = opts.damping || 34;
    this.m = opts.mass || 1;
    this.x = opts.from || 0;
    this.v = opts.velocity || 0;
    this.target = opts.target != null ? opts.target : this.x;
    this.restDelta = opts.restDelta || 0.3;   // px
    this.restSpeed = opts.restSpeed || 8;     // px/s
  }
  Spring.prototype.step = function (dtMs) {
    var dt = Math.min(dtMs, 64) / 1000;       // clamp after tab switches
    var steps = Math.max(1, Math.ceil(dt / 0.004));
    var h = dt / steps;
    for (var i = 0; i < steps; i++) {
      var a = (-this.k * (this.x - this.target) - this.c * this.v) / this.m;
      this.v += a * h;
      this.x += this.v * h;
    }
    return this.x;
  };
  Spring.prototype.done = function () {
    return Math.abs(this.v) < this.restSpeed && Math.abs(this.x - this.target) < this.restDelta;
  };

  /* ------------------------------------------------------------------
   * 1. Title flourish — plays once per browser, tap to skip.
   * overlay:  .intro element containing .intro-emblem and .intro-backdrop
   * emblem:   the .intro-emblem element (large centred emblem)
   * wordmark: the small .topbar-wordmark in the top bar (landing target)
   * ------------------------------------------------------------------ */
  function playIntroOnce(o) {
    var overlay = o.overlay, emblem = o.emblem, wordmark = o.wordmark;
    var seen = false;
    try { seen = global.localStorage.getItem(INTRO_KEY) === "1"; } catch (e) {}
    if (o.force) seen = false;

    function finish() {
      if (overlay) { overlay.classList.add("is-done"); overlay.classList.remove("is-playing", "is-skipping"); }
      if (wordmark) wordmark.style.opacity = "";
      try { global.localStorage.setItem(INTRO_KEY, "1"); } catch (e) {}
      if (o.onDone) o.onDone();
    }

    if (!overlay || seen) {
      if (overlay) overlay.classList.add("is-done");
      document.documentElement.classList.add("intro-returning");
      if (o.onDone) o.onDone();
      return { skipped: true };
    }

    // Measure once, before animating: where the emblem must travel to land on the wordmark.
    if (wordmark) wordmark.style.opacity = "0";
    var a = emblem.getBoundingClientRect();
    var b = wordmark ? wordmark.getBoundingClientRect() : { left: 16, top: 14, width: a.width * 0.12, height: a.height * 0.12 };
    var dx = (b.left + b.width / 2) - (a.left + a.width / 2);
    var dy = (b.top + b.height / 2) - (a.top + a.height / 2);
    var s = b.width / a.width;
    emblem.style.setProperty("--intro-dx", dx.toFixed(1) + "px");
    emblem.style.setProperty("--intro-dy", dy.toFixed(1) + "px");
    emblem.style.setProperty("--intro-s", s.toFixed(4));

    var done = false, timer = 0, skipping = false;
    function end() {
      if (done) return;
      done = true;
      clearTimeout(timer);
      overlay.removeEventListener("pointerdown", skip);
      global.removeEventListener("keydown", onKey);
      if (wordmark) wordmark.style.opacity = "";
      finish();
    }
    function skip() {
      if (done || skipping) return;
      skipping = true;
      overlay.classList.add("is-skipping");
      clearTimeout(timer);
      timer = setTimeout(end, 160);
    }
    function onKey(e) { if (e.key === "Escape" || e.key === "Enter" || e.key === " ") skip(); }

    overlay.addEventListener("pointerdown", skip);
    global.addEventListener("keydown", onKey);
    overlay.classList.add("is-playing");
    var total = reducedMotion() ? 400 : 1100;
    // hand-off: reveal the real wordmark just as the flying emblem arrives
    setTimeout(function () { if (!skipping && wordmark) wordmark.style.opacity = ""; }, total - 40);
    timer = setTimeout(end, total + 20);
    return { skipped: false, skip: skip };
  }

  /* ------------------------------------------------------------------
   * 2. Camera fly-to
   * cam / target: { lon, lat, scale }  (scale = px per degree, as in the app)
   * Duration grows with travel distance and zoom change, clamped 450–1100ms.
   * ------------------------------------------------------------------ */
  function flyToDuration(from, to, viewport) {
    var vp = viewport || { w: global.innerWidth || 390, h: global.innerHeight || 844 };
    var dxPx = (to.lon - from.lon) * from.scale;
    var dyPx = (to.lat - from.lat) * from.scale;
    var distScreens = Math.hypot(dxPx, dyPx) / Math.hypot(vp.w, vp.h);
    var zoomOctaves = Math.abs(Math.log2(to.scale / from.scale));
    var d = 450 + 380 * Math.min(distScreens, 1.5) / 1.5 + 220 * Math.min(zoomOctaves, 2) / 2;
    return Math.round(clamp(d, 450, 1100));
  }

  /**
   * flyTo animates cam toward target. Max zoom delta per flight: 2 octaves (4×);
   * bigger jumps are split by the caller (e.g. pull back, then dive).
   * A new flyTo, or a user pan/pinch, must call the returned cancel().
   * apply(cam) should update state and schedule ONE canvas redraw per frame.
   */
  function flyTo(cam, target, o) {
    o = o || {};
    var from = { lon: cam.lon, lat: cam.lat, scale: cam.scale };
    var to = { lon: target.lon, lat: target.lat, scale: target.scale != null ? target.scale : cam.scale };
    var maxRatio = 4;
    if (to.scale / from.scale > maxRatio) to.scale = from.scale * maxRatio;
    if (from.scale / to.scale > maxRatio) to.scale = from.scale / maxRatio;
    var dur = o.duration || flyToDuration(from, to, o.viewport);
    if (reducedMotion()) dur = Math.min(dur, 250);
    var z0 = Math.log(from.scale), z1 = Math.log(to.scale);
    return tween(dur, reducedMotion() ? Ease.standard : Ease.camera, function (k) {
      cam.lon = lerp(from.lon, to.lon, k);
      cam.lat = lerp(from.lat, to.lat, k);
      cam.scale = Math.exp(lerp(z0, z1, k));   // zoom interpolates in log space (constant perceived speed)
      if (o.apply) o.apply(cam);
    }, function (cancelled) { if (!cancelled && o.onDone) o.onDone(); });
  }

  /* ------------------------------------------------------------------
   * 3. Bottom sheet with detents: peek / half / full. Drag + velocity flick.
   * The sheet element is full height; translateY moves it down.
   * detents are visible heights in px, e.g. { peek: 132, half: 420, full: 760 }.
   * ------------------------------------------------------------------ */
  function createSheet(el, o) {
    o = o || {};
    var order = ["peek", "half", "full"];
    var det = { peek: o.peek || 132, half: o.half || Math.round(global.innerHeight * 0.5), full: o.full || Math.round(global.innerHeight - 60) };
    var current = o.initial || "peek";
    var H = el.offsetHeight;            // read once + on resize, never during drag
    var y = 0, spring = null, raf = 0, lastT = 0;
    var dragging = false, startY = 0, startSheetY = 0, samples = [];
    var FLICK = 0.5;                    // px/ms — faster than this moves one detent in flick direction
    var body = el.querySelector(".sheet-body");

    function yFor(name) { return Math.max(0, H - det[name]); }
    function setY(v) {
      y = v;
      el.style.setProperty("--sheet-y", v.toFixed(2) + "px");
    }
    function measure() { H = el.offsetHeight; setY(yFor(current)); }
    function stopSpring() { if (raf) cancelAnimationFrame(raf); raf = 0; spring = null; el.classList.remove("is-settling"); }

    function settle(name, velocity) {
      stopSpring();
      current = name;
      el.dataset.detent = name;
      if (o.onChange) o.onChange(name);
      if (reducedMotion()) { setY(yFor(name)); return; }
      spring = new Spring({ from: y, velocity: velocity || 0, target: yFor(name), stiffness: 380, damping: 34, mass: 1 });
      el.classList.add("is-settling");
      lastT = 0;
      raf = requestAnimationFrame(function tick(now) {
        if (!spring) return;
        var dt = lastT ? now - lastT : 16.7;
        lastT = now;
        setY(spring.step(dt));
        if (spring.done()) { setY(spring.target); stopSpring(); return; }
        raf = requestAnimationFrame(tick);
      });
    }

    function pickTarget(vy) {
      var idx = order.indexOf(current);
      if (Math.abs(vy) > FLICK) {
        // flick up (vy < 0) → next detent up; flick down → next down. A very fast downward flick from half goes to peek.
        var dir = vy < 0 ? 1 : -1;
        if (vy > 1.6 && idx === 2) return "peek";
        return order[clamp(idx + dir, 0, 2)];
      }
      // otherwise nearest detent, projecting 120ms of momentum
      var projected = y + vy * 120;
      var best = order[0], bd = Infinity;
      order.forEach(function (n) { var d = Math.abs(yFor(n) - projected); if (d < bd) { bd = d; best = n; } });
      return best;
    }

    function onDown(e) {
      if (e.target.closest && e.target.closest("button, a, input, .scrubber")) return;
      // when content is scrolled, drags inside the body scroll the content instead
      if (body && body.contains(e.target) && body.scrollTop > 0) return;
      dragging = true;
      stopSpring();
      startY = e.clientY; startSheetY = y;
      samples = [{ y: e.clientY, t: e.timeStamp }];
      el.classList.add("is-dragging");
      el.setPointerCapture && el.setPointerCapture(e.pointerId);
    }
    function onMove(e) {
      if (!dragging) return;
      var dy = e.clientY - startY;
      var v = startSheetY + dy;
      var top = yFor("full"), bottom = yFor("peek");
      if (v < top) v = top - (top - v) * 0.25;          // rubber-band past full
      if (v > bottom) v = bottom + (v - bottom) * 0.25; // rubber-band past peek
      setY(v);
      samples.push({ y: e.clientY, t: e.timeStamp });
      if (samples.length > 6) samples.shift();
    }
    function onUp(e) {
      if (!dragging) return;
      dragging = false;
      el.classList.remove("is-dragging");
      var vy = 0;
      if (samples.length > 1) {
        var a = samples[0], b = samples[samples.length - 1];
        vy = (b.y - a.y) / Math.max(1, b.t - a.t);
      }
      // tap on the handle cycles peek → half → full → peek
      if (Math.abs(e.clientY - startY) < 4 && e.target.closest && e.target.closest(".sheet-handle")) {
        settle(order[(order.indexOf(current) + 1) % 3], 0);
        return;
      }
      settle(pickTarget(vy), vy * 1000);
    }

    el.addEventListener("pointerdown", onDown);
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerup", onUp);
    el.addEventListener("pointercancel", onUp);
    global.addEventListener("resize", measure);
    el.dataset.detent = current;
    measure();

    return {
      snapTo: function (name, velocity) { settle(name, velocity || 0); },
      detent: function () { return current; },
      setDetents: function (d) { Object.assign(det, d); measure(); },
      destroy: function () {
        stopSpring();
        el.removeEventListener("pointerdown", onDown);
        el.removeEventListener("pointermove", onMove);
        el.removeEventListener("pointerup", onUp);
        el.removeEventListener("pointercancel", onUp);
        global.removeEventListener("resize", measure);
      }
    };
  }

  /* ------------------------------------------------------------------
   * 4. Border morph
   * The current app already morphs on canvas: rings are rotated to start at the
   * westernmost vertex, resampled to n = max(24, len) points by arc length, then
   * lerped (resample / lerpRing / regionsAt in index.html). These helpers keep
   * that approach but precompute the resampling once per keyframe pair so a
   * drag only does the lerp. Works on [lon, lat] rings.
   * ------------------------------------------------------------------ */
  var BorderMorph = {
    ringLength: function (r) {
      var L = 0;
      for (var i = 0; i < r.length; i++) { var a = r[i], b = r[(i + 1) % r.length]; L += Math.hypot(b[0] - a[0], b[1] - a[1]); }
      return L;
    },
    startWest: function (pts) {
      var best = 0, bestX = Infinity;
      for (var i = 0; i < pts.length; i++) if (pts[i][0] < bestX) { bestX = pts[i][0]; best = i; }
      return pts.slice(best).concat(pts.slice(0, best));
    },
    resample: function (pts, n) {
      if (!pts || pts.length < 2) return pts ? pts.slice() : [];
      var src = BorderMorph.startWest(pts);
      // drop duplicated closing vertex if present
      if (src.length > 2 && src[0][0] === src[src.length - 1][0] && src[0][1] === src[src.length - 1][1]) src = src.slice(0, -1);
      var total = BorderMorph.ringLength(src) || 1, out = [[src[0][0], src[0][1]]];
      var step = total / n, acc = 0, i = 0;
      for (var k = 1; k < n; k++) {
        var target = k * step;
        while (i < src.length) {
          var a = src[i], b = src[(i + 1) % src.length];
          var seg = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-9;
          if (acc + seg >= target) { var t = (target - acc) / seg; out.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t)]); break; }
          acc += seg; i++;
        }
      }
      while (out.length < n) out.push([src[0][0], src[0][1]]);
      return out;
    },
    centroid: function (r) {
      var x = 0, y = 0;
      for (var i = 0; i < r.length; i++) { x += r[i][0]; y += r[i][1]; }
      return [x / r.length, y / r.length];
    },
    /** Precompute a matched pair of rings (flat Float64Arrays for speed). */
    prepareRing: function (a, b) {
      var n = Math.max(48, Math.max(a ? a.length : 0, b ? b.length : 0));
      var A, B;
      if (a && b) { A = BorderMorph.resample(a, n); B = BorderMorph.resample(b, n); }
      else if (a) { // disappearing: shrink toward centroid
        A = BorderMorph.resample(a, n); var c = BorderMorph.centroid(a);
        B = A.map(function (p) { return [c[0], c[1]]; });
      } else {      // appearing: grow from centroid
        B = BorderMorph.resample(b, n); var c2 = BorderMorph.centroid(b);
        A = B.map(function (p) { return [c2[0], c2[1]]; });
      }
      var fa = new Float64Array(n * 2), fb = new Float64Array(n * 2);
      for (var i = 0; i < n; i++) { fa[i * 2] = A[i][0]; fa[i * 2 + 1] = A[i][1]; fb[i * 2] = B[i][0]; fb[i * 2 + 1] = B[i][1]; }
      return { n: n, a: fa, b: fb, out: new Float64Array(n * 2) };
    },
    /** Interpolate into the cached output buffer (no allocation per frame). */
    interpRing: function (p, t) {
      var o = p.out;
      for (var i = 0; i < p.n * 2; i++) o[i] = p.a[i] + (p.b[i] - p.a[i]) * t;
      return o;
    },
    /**
     * Prepare all region pairs between two border keyframes ({regions:[{id, rings, color}]}).
     * Rings are matched by index within a region id (same convention as the app).
     */
    prepareKeyframes: function (A, B) {
      var pairs = [], ids = {};
      A.regions.forEach(function (r) { ids[r.id] = { a: r }; });
      B.regions.forEach(function (r) { ids[r.id] = ids[r.id] || {}; ids[r.id].b = r; });
      Object.keys(ids).forEach(function (id) {
        var ra = ids[id].a, rb = ids[id].b;
        var ringsA = ra ? ra.rings : [], ringsB = rb ? rb.rings : [];
        var count = Math.max(ringsA.length, ringsB.length), rings = [];
        for (var i = 0; i < count; i++) {
          var ga = ringsA[i] || (ra ? ringsA[ringsA.length - 1] : null);
          var gb = ringsB[i] || (rb ? ringsB[ringsB.length - 1] : null);
          if (!ra) rings.push(BorderMorph.prepareRing(null, gb));
          else if (!rb) rings.push(BorderMorph.prepareRing(ga, null));
          else rings.push(BorderMorph.prepareRing(ga, gb));
        }
        pairs.push({ id: id, a: ra, b: rb, rings: rings, appear: !ra, disappear: !rb });
      });
      return pairs;
    },
    /** Regions at eased t (0..1) between the prepared pair. alpha fades appearing/disappearing factions. */
    regionsAtT: function (pairs, t) {
      return pairs.map(function (p) {
        var src = p.a || p.b;
        return {
          id: p.id,
          color: src.color,
          alpha: p.appear ? t : p.disappear ? 1 - t : 1,
          rings: p.rings.map(function (r) { return BorderMorph.interpRing(r, t); }),
          n: p.rings.map(function (r) { return r.n; })
        };
      });
    },
    /**
     * Drag driver: call setTarget(t) on every scrubber input. The displayed t
     * follows with a short critically damped spring (no lag > ~80ms) and the
     * draw callback runs at most once per animation frame.
     * On release call release(t) to settle exactly on the target.
     */
    createDragFollower: function (draw, opts) {
      opts = opts || {};
      var shown = 0, target = 0, v = 0, raf = 0, last = 0, running = false;
      var k = opts.stiffness || 520, c = opts.damping || 46;
      function loop(now) {
        var dt = Math.min(last ? now - last : 16.7, 50) / 1000; last = now;
        var steps = Math.max(1, Math.ceil(dt / 0.004)), h = dt / steps;
        for (var i = 0; i < steps; i++) { var a = -k * (shown - target) - c * v; v += a * h; shown += v * h; }
        if (Math.abs(shown - target) < 0.0008 && Math.abs(v) < 0.01) { shown = target; running = false; raf = 0; draw(shown); return; }
        draw(shown);
        raf = requestAnimationFrame(loop);
      }
      function kick() { if (!running) { running = true; last = 0; raf = requestAnimationFrame(loop); } }
      return {
        setTarget: function (t) { target = t; if (reducedMotion()) { shown = t; draw(t); return; } kick(); },
        release: function (t) { if (t != null) target = t; kick(); },
        jump: function (t) { shown = target = t; v = 0; draw(t); },
        value: function () { return shown; },
        stop: function () { if (raf) cancelAnimationFrame(raf); running = false; }
      };
    }
  };

  /* ------------------------------------------------------------------
   * 5. Battle sequence runner
   * items: [{ id, kind: "route"|"marker"|"outcome"|"card", ... }] in play order.
   * hooks: { route(item, done), marker(item, done), outcome(item, done), card(item, done), camera(item, done) }
   *        each hook starts its animation and calls done() when finished (or the runner times it out).
   * Timing: camera 0 → route draws 700ms → marker drops 280ms (starts 120ms before route ends)
   *         → pulse 900ms + outcome colour 200ms → card 180ms.
   * Several battles: stagger starts by 240ms, cap the whole run at 2600ms (compress staggers to fit).
   * ------------------------------------------------------------------ */
  var BATTLE = { route: 700, marker: 280, markerLead: 120, pulse: 900, outcome: 200, card: 180, stagger: 240, maxTotal: 2600 };

  function runBattleSequence(battles, hooks, opts) {
    opts = opts || {};
    var timers = [], cancelled = false;
    var n = battles.length;
    var reduced = reducedMotion();
    var stagger = BATTLE.stagger;
    var perBattle = BATTLE.route + BATTLE.marker - BATTLE.markerLead + BATTLE.pulse;
    if (n > 1 && (n - 1) * stagger + perBattle > BATTLE.maxTotal) stagger = Math.max(80, (BATTLE.maxTotal - perBattle) / (n - 1));
    if (reduced) stagger = 0;

    function at(ms, fn) { timers.push(setTimeout(function () { if (!cancelled) fn(); }, reduced ? Math.min(ms, 120) : ms)); }
    function call(name, item) { if (hooks[name]) hooks[name](item); }

    battles.forEach(function (b, i) {
      var t = i * stagger;
      if (i === 0 && b.camera) { call("camera", b); }
      if (b.route) { at(t, function () { call("route", b); }); t += reduced ? 0 : BATTLE.route - BATTLE.markerLead; }
      at(t, function () { call("marker", b); });
      t += reduced ? 120 : BATTLE.marker;
      at(t, function () { call("outcome", b); });
      if (i === n - 1) {
        at(t + (reduced ? 120 : BATTLE.pulse * 0.5), function () { call("card", b); if (opts.onDone) opts.onDone(); });
      }
    });
    return function cancel() { cancelled = true; timers.forEach(clearTimeout); if (opts.onSkip) opts.onSkip(); };
  }

  /* ------------------------------------------------------------------
   * 6. Scrubber snap helper: returns the snap year if within threshold.
   * snaps: [{ year, label }], threshold in years (default 12) — convert px→years if you prefer a px threshold (12px).
   * ------------------------------------------------------------------ */
  function nearestSnap(year, snaps, thresholdYears) {
    var th = thresholdYears == null ? 12 : thresholdYears, best = null, bd = th;
    snaps.forEach(function (s) { var d = Math.abs(s.year - year); if (d <= bd) { bd = d; best = s; } });
    return best;
  }

  global.RomaMotion = {
    INTRO_KEY: INTRO_KEY,
    reducedMotion: reducedMotion,
    Ease: Ease,
    tween: tween,
    Spring: Spring,
    playIntroOnce: playIntroOnce,
    flyToDuration: flyToDuration,
    flyTo: flyTo,
    createSheet: createSheet,
    BorderMorph: BorderMorph,
    runBattleSequence: runBattleSequence,
    BATTLE: BATTLE,
    nearestSnap: nearestSnap
  };
})(typeof window !== "undefined" ? window : this);

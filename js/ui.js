/* Roma atlas UI layer: motion flourish, sheet, scrubber, captions. */
(function () {
  "use strict";

  var ERA_CHIPS = [
    { id: "kingdom", label: "Kingdom", year: -753 },
    { id: "early-republic", label: "Republic", year: -509 },
    { id: "principate", label: "Principate", year: -27 },
    { id: "crisis", label: "Crisis", year: 235 },
    { id: "tetrarchy-constantine", label: "Tetrarchy", year: 284 },
    { id: "western-fall", label: "Western collapse", year: 395 },
    { id: "justinian", label: "Byzantine", year: 476 }
  ];
  var SNAPS = [
    { year: -753, label: "Kingdom" },
    { year: -509, label: "Republic" },
    { year: -27, label: "Principate" },
    { year: 235, label: "Crisis" },
    { year: 284, label: "Tetrarchy" },
    { year: 395, label: "West" },
    { year: 476, label: "Byzantine" }
  ];

  var captionsOn = true;
  var audioSpeed = 1;
  var sheetApi = null;
  var manifest = null;
  var resumeArmed = false;
  var follower = null;
  var dragging = false;
  var lastLegendKey = "";
  var lastEraLabel = "";

  function $(s, r) { return (r || document).querySelector(s); }
  function $all(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  function fmtYear(y) {
    if (window.RomeAtlas && RomeAtlas.formatYear) return RomeAtlas.formatYear(y);
    y = y | 0;
    return y < 0 ? Math.abs(y) + " BC" : "AD " + y;
  }
  function yearToIndex(y) {
    if (window.RomeAtlas && RomeAtlas.yearToIndex) return RomeAtlas.yearToIndex(y);
    y = y | 0; if (y === 0) y = 1;
    return y < 0 ? y + 753 : (y - 1) + 753;
  }
  function indexToYear(i) {
    if (window.RomeAtlas && RomeAtlas.indexToYear) return RomeAtlas.indexToYear(i);
    i = i | 0;
    return i < 753 ? -753 + i : i - 753 + 1;
  }
  var INDEX_MAX = yearToIndex(1453);

  function stopNarrationForNav() {
    try { if (window.RomeAtlas && RomeAtlas.pauseAutoplay) RomeAtlas.pauseAutoplay(); } catch (e) {}
    try { if (window.RomeAtlas && RomeAtlas.stopNarrationSync) RomeAtlas.stopNarrationSync(); } catch (e) {}
    var a = $("#voiceAudio");
    if (a) { try { a.pause(); } catch (e) {} }
    var st = window.RomeAtlas && RomeAtlas.getState && RomeAtlas.getState();
    if (st) st.syncYear = null;
  }

  function activeAudio() {
    var poi = $("#poiAudio");
    if (poi && poi.getAttribute("src") && !poi.paused) return poi;
    return $("#voiceAudio");
  }
  function clipKeyFromSrc(src) {
    if (!src) return "";
    return String(src).split("/").pop().replace(/\.mp3$/i, "");
  }
  function findClip(key) {
    if (!manifest || !manifest.clips) return null;
    for (var i = 0; i < manifest.clips.length; i++) {
      var c = manifest.clips[i];
      if (clipKeyFromSrc(c.audio) === key || c.id === key) return c;
    }
    return null;
  }
  function wordsFor(key) {
    var clip = findClip(key);
    if (clip && clip.words && clip.words.length) return clip.words;
    var vt = window.RomeAtlas && RomeAtlas.voiceTimings && RomeAtlas.voiceTimings();
    var bag = vt && (vt.clips || vt);
    if (bag && bag[key] && bag[key].words) return bag[key].words;
    return [];
  }

  function setSheet(mode) {
    var sheet = $("#sheet");
    if (!sheet) return;
    sheet.classList.toggle("half", mode === "half" || mode === "full");
    sheet.classList.toggle("full", mode === "full");
    sheet.dataset.detent = mode;
    if (sheetApi) sheetApi.snapTo(mode);
    var more = $("#btnMore");
    if (more) more.setAttribute("aria-expanded", mode === "peek" ? "false" : "true");
  }

  function legendItems(year) {
    var items = [{ c: "#8E3B46", t: "Roman Empire" }];
    if (year >= 260 && year <= 274) {
      items.push({ c: "#4F7A5E", t: "Gallic Empire" });
      items.push({ c: "#B39A4A", t: "Palmyrene Empire" });
    }
    if (year >= 395) {
      items = [
        { c: "#B8703F", t: "Western Empire" },
        { c: "#5B3A7A", t: "Eastern / Byzantine" }
      ];
    }
    if (year >= 1204 && year < 1261) {
      items.push({ c: "#8A8680", t: "Latin Empire", hatch: true });
      items.push({ c: "#4A4A8E", t: "Nicaea and successors" });
    }
    return items;
  }

  function iconUse(id, color) {
    return "<svg class='legend-ico' viewBox='0 0 24 24' style='color:" + color + "' aria-hidden='true'><use href='#" + id + "'/></svg>";
  }

  function renderLegend(year) {
    var host = $("#pane-legend");
    if (!host) return;
    var items = legendItems(year);
    var key = items.map(function (it) { return it.t; }).join("|") + "|" + year;
    if (key === lastLegendKey) return;
    lastLegendKey = key;
    var html = "<div class='legend-head'><strong>LEGEND</strong><span>Only factions in " + fmtYear(year) + "</span></div>";
    html += items.map(function (it) {
      return "<div class='legend-item is-entering'><span class='swatch" + (it.hatch ? " hatch" : "") + "' style='background:" + it.c + "'></span>" + it.t + "</div>";
    }).join("");
    html += "<div class='legend-item'>" + iconUse("i-battle-victory", "#C9A24E") + " Victory</div>";
    html += "<div class='legend-item'>" + iconUse("i-battle-defeat", "#B23A3A") + " Defeat</div>";
    html += "<div class='legend-item'>" + iconUse("i-battle-inconclusive", "#8C8A86") + " Civil war / inconclusive</div>";
    html += "<div class='legend-item'>" + iconUse("i-route", "#3B2352") + " Route</div>";
    html += "<p class='legend-note'>Swipe up for battles, routes and sources · borders are approximate</p>";
    host.innerHTML = html;
    var body = $("#legendBody");
    if (body) body.innerHTML = html;
  }

  function renderChapters() {
    var host = $("#pane-chapters");
    if (!host) return;
    var clips = (manifest && manifest.clips) || [];
    var rows = clips.filter(function (c) { return c.kind === "era" || c.kind === "battle" || c.kind === "spotlight"; });
    if (!rows.length) {
      host.innerHTML = "<p>Chapters load with the narration manifest.</p>";
      return;
    }
    host.innerHTML = rows.map(function (c) {
      var dur = c.duration != null ? Math.round(c.duration) + "s" : "";
      return "<button type='button' class='chapter' data-clip='" + c.id + "' data-year='" + (c.year != null ? c.year : "") + "' data-era='" + (c.era || "") + "'><span>" + (c.title || c.id) + "</span><small>" + dur + "</small></button>";
    }).join("");
    $all(".chapter", host).forEach(function (btn) {
      btn.addEventListener("click", function () {
        stopNarrationForNav();
        var year = btn.getAttribute("data-year");
        var era = btn.getAttribute("data-era");
        if (year) RomeAtlas.setYear(+year);
        else if (era) {
          var chip = ERA_CHIPS.find(function (c) { return c.id === era; });
          if (chip) RomeAtlas.setYear(chip.year);
        }
        setSheet("peek");
      });
    });
  }

  function renderSearch(q) {
    var host = $("#searchResults");
    if (!host) return;
    q = String(q || "").trim().toLowerCase();
    var pois = (window.RomeAtlas && RomeAtlas.pois && RomeAtlas.pois()) || [];
    var hits = pois.filter(function (p) {
      if (!q) return p.imp >= 3;
      var blob = [p.la, p.en, p.gr, p.id].join(" ").toLowerCase();
      return blob.indexOf(q) >= 0;
    }).slice(0, 24);
    host.innerHTML = hits.map(function (p) {
      var period = p.la || p.en || p.id;
      var modern = p.en && p.en !== p.la ? p.en : "";
      return "<button type='button' class='search-hit' data-id='" + p.id + "'><b>" + period + "</b><span>" + (modern ? modern : "Place") + "</span></button>";
    }).join("") || "<p>No places match.</p>";
    $all(".search-hit", host).forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-id");
        if (RomeAtlas.openPOI) RomeAtlas.openPOI(id);
        setSheet("peek");
      });
    });
  }

  function moveSettings() {
    var pane = $("#pane-settings");
    var src = $("#settings .body");
    if (pane && src && !pane.dataset.ready) {
      pane.appendChild(src);
      pane.dataset.ready = "1";
    }
  }

  function updateCaptions() {
    var box = $("#liveCaptions");
    var player = $("#miniPlayer");
    var audio = activeAudio();
    if (!player || !box) return;
    var src = audio && audio.getAttribute("src");
    player.hidden = !(audio && src);
    if (!src) { box.innerHTML = ""; return; }
    var key = clipKeyFromSrc(src);
    var clip = findClip(key);
    var title = $("#npTitle");
    if (title) title.textContent = (clip && clip.title) || key.replace(/_/g, " ");
    var scrub = $("#npScrub");
    if (scrub && audio.duration) scrub.value = String(Math.round((audio.currentTime / audio.duration) * 1000));
    var play = $("#npPlay");
    if (play) {
      play.setAttribute("aria-label", audio.paused ? "Play narration" : "Pause narration");
      play.innerHTML = "<svg viewBox='0 0 24 24'><use href='#" + (audio.paused ? "i-play" : "i-pause") + "'/></svg>";
    }
    if (!captionsOn) { box.hidden = true; return; }
    box.hidden = false;
    var words = wordsFor(key);
    if (!words.length) {
      box.textContent = (clip && clip.script) || "";
      return;
    }
    var t = audio.currentTime || 0;
    var idx = 0;
    for (var i = 0; i < words.length; i++) { if (words[i].t <= t) idx = i; else break; }
    var start = Math.max(0, idx - 8);
    var end = Math.min(words.length, idx + 10);
    var html = "";
    for (var j = start; j < end; j++) html += "<span class='w" + (j === idx ? " on" : "") + "'>" + words[j].w + "</span> ";
    box.innerHTML = html;
  }

  function bindPlayer() {
    var back = $("#npBack"), fwd = $("#npFwd"), play = $("#npPlay"), scrub = $("#npScrub"), cc = $("#npCaptions");
    if (back) back.addEventListener("click", function () { var a = activeAudio(); if (a) a.currentTime = Math.max(0, a.currentTime - 10); });
    if (fwd) fwd.addEventListener("click", function () { var a = activeAudio(); if (a) a.currentTime = Math.min(a.duration || 0, a.currentTime + 10); });
    if (play) play.addEventListener("click", function () {
      var a = activeAudio();
      if (!a) return;
      if (a.paused) a.play().catch(function () {});
      else a.pause();
    });
    if (scrub) scrub.addEventListener("input", function () {
      var a = activeAudio();
      if (a && a.duration) a.currentTime = (scrub.value / 1000) * a.duration;
    });
    if (cc) cc.addEventListener("click", function () {
      captionsOn = !captionsOn;
      cc.setAttribute("aria-pressed", captionsOn ? "true" : "false");
      updateCaptions();
    });
    $all("[data-aspeed]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        audioSpeed = +btn.getAttribute("data-aspeed") || 1;
        $all("[data-aspeed]").forEach(function (b) { b.classList.toggle("active", b === btn); });
        ["voiceAudio", "poiAudio", "latinAudio"].forEach(function (id) {
          var a = document.getElementById(id);
          if (a) try { a.playbackRate = audioSpeed; } catch (e) {}
        });
      });
    });
    ["voiceAudio", "poiAudio"].forEach(function (id) {
      var a = document.getElementById(id);
      if (!a) return;
      a.addEventListener("play", function () { try { a.playbackRate = audioSpeed; } catch (e) {} updateCaptions(); });
      a.addEventListener("timeupdate", updateCaptions);
      a.addEventListener("pause", updateCaptions);
      a.addEventListener("ended", updateCaptions);
    });
  }

  function applyYearIndex(idx, fromSlider) {
    idx = Math.max(0, Math.min(INDEX_MAX, Math.round(idx)));
    var year = indexToYear(idx);
    var range = $("#scrubber");
    if (range) {
      range.value = String(idx);
      range.dispatchEvent(new Event("input", { bubbles: true }));
    } else if (window.RomeAtlas) {
      RomeAtlas.setYear(year);
    }
    paintScrubber(idx);
    if (!fromSlider) syncChrome();
  }

  function paintScrubber(idx) {
    var bar = $("#yearScrubber");
    var thumb = $("#scrubThumb");
    if (!bar || !thumb) return;
    var w = bar._w || bar.clientWidth || 1;
    bar._w = w;
    var p = idx / INDEX_MAX;
    bar.style.setProperty("--p", String(p));
    thumb.style.setProperty("--thumb-x", (p * w).toFixed(1) + "px");
    $all(".scrubber-tick", bar).forEach(function (tick) {
      var ty = +tick.dataset.year;
      var ti = yearToIndex(ty);
      tick.classList.toggle("is-passed", ti <= idx);
      tick.classList.toggle("is-active", Math.abs(ti - idx) <= 2);
      tick.style.left = ((ti / INDEX_MAX) * 100) + "%";
    });
  }

  function bindScrubber() {
    var bar = $("#yearScrubber");
    var ticks = $("#scrubTicks");
    if (!bar || !ticks) return;
    ticks.innerHTML = SNAPS.map(function (s) {
      return "<i class='scrubber-tick' data-year='" + s.year + "' title='" + s.label + "'></i>";
    }).join("");
    var queued = 0, queuedIdx = 0, lastDrawn = -1;
    function drawIndex(idx) {
      if (!dragging && !bar.classList.contains("is-snapping") && !bar._settle) return;
      queuedIdx = idx;
      if (queued) return;
      queued = requestAnimationFrame(function () {
        queued = 0;
        if (!dragging && !bar.classList.contains("is-snapping") && !bar._settle) return;
        var i = Math.round(queuedIdx);
        paintScrubber(queuedIdx);
        if (i === lastDrawn) return;
        lastDrawn = i;
        applyYearIndex(i, true);
      });
    }
    if (window.RomaMotion) {
      follower = RomaMotion.BorderMorph.createDragFollower(drawIndex);
    }
    function idxFromEvent(e) {
      var r = bar.getBoundingClientRect();
      var x = Math.max(0, Math.min(r.width, e.clientX - r.left));
      return (x / Math.max(1, r.width)) * INDEX_MAX;
    }
    bar.addEventListener("pointerdown", function (e) {
      dragging = true;
      bar._settle = true;
      stopNarrationForNav();
      var st = RomeAtlas.getState && RomeAtlas.getState();
      if (st) st.fastScrub = true;
      bar._w = bar.clientWidth;
      bar.classList.add("is-dragging");
      document.body.classList.add("is-live-motion");
      bar.setPointerCapture && bar.setPointerCapture(e.pointerId);
      var idx = idxFromEvent(e);
      paintScrubber(idx);
      if (follower) {
        follower.jump(yearToIndex(RomeAtlas.getState().year));
        follower.setTarget(idx);
      } else drawIndex(idx);
    });
    bar.addEventListener("pointermove", function (e) {
      if (!dragging) return;
      var idx = idxFromEvent(e);
      paintScrubber(idx);
      if (follower) follower.setTarget(idx);
      else drawIndex(idx);
    });
    function endDrag(e) {
      if (!dragging) return;
      dragging = false;
      bar.classList.remove("is-dragging");
      document.body.classList.remove("is-live-motion");
      setTimeout(function () {
        bar._settle = false;
        var st2 = RomeAtlas.getState && RomeAtlas.getState();
        if (st2) st2.fastScrub = false;
        if (window.RomeAtlas && RomeAtlas.setYear) RomeAtlas.setYear(RomeAtlas.getState().year);
      }, 240);
      var idx = idxFromEvent(e);
      var year = indexToYear(Math.round(idx));
      var snap = window.RomaMotion ? RomaMotion.nearestSnap(year, SNAPS, 14) : null;
      if (snap) {
        idx = yearToIndex(snap.year);
        bar.classList.add("is-snapping");
        try { if (navigator.vibrate) navigator.vibrate(8); } catch (err) {}
        setTimeout(function () { bar.classList.remove("is-snapping"); }, 220);
      }
      if (follower) follower.release(idx);
      else applyYearIndex(idx, true);
      applyYearIndex(idx, true);
    }
    bar.addEventListener("pointerup", endDrag);
    bar.addEventListener("pointercancel", endDrag);
  }

  function bindSheet() {
    var sheet = $("#sheet");
    if (sheet && window.RomaMotion) {
      var peek = 268;
      sheetApi = RomaMotion.createSheet(sheet, {
        peek: peek,
        half: Math.round(window.innerHeight * 0.52),
        full: Math.round(window.innerHeight - 64),
        initial: "peek",
        onChange: function (name) {
          sheet.classList.toggle("half", name === "half" || name === "full");
          sheet.classList.toggle("full", name === "full");
          var more = $("#btnMore");
          if (more) more.setAttribute("aria-expanded", name === "peek" ? "false" : "true");
        }
      });
    }
    var more = $("#btnMore");
    if (more) more.addEventListener("click", function () {
      var cur = sheetApi ? sheetApi.detent() : "peek";
      setSheet(cur === "peek" ? "half" : "peek");
    });
    $all("#sheetTabs button").forEach(function (btn) {
      btn.addEventListener("click", function () {
        $all("#sheetTabs button").forEach(function (b) { b.classList.toggle("on", b === btn); });
        $all(".pane").forEach(function (p) { p.classList.toggle("on", p.id === "pane-" + btn.getAttribute("data-pane")); });
        if (btn.getAttribute("data-pane") === "search") renderSearch($("#placeSearch") && $("#placeSearch").value);
        if (btn.getAttribute("data-pane") === "chapters") renderChapters();
        if (btn.getAttribute("data-pane") === "scenes" && window.RomaArt) {
          var year = (window.RomeAtlas && RomeAtlas.getState && RomeAtlas.getState().year) || 117;
          RomaArt.renderScenes($("#pane-scenes"), year);
        }
        if (btn.getAttribute("data-pane") === "pass" && window.RomaPass) RomaPass.render($("#pane-pass"));
        if (btn.getAttribute("data-pane") === "settings") {
          moveSettings();
          if (window.RomaPass) RomaPass.mountSettings();
        }
        var body = $(".sheet-body");
        if (body) {
          body.classList.remove("is-swapping");
          void body.offsetWidth;
          body.classList.add("sheet-content", "is-swapping");
        }
      });
    });
    var searchBtn = $("#btnSearch");
    if (searchBtn) searchBtn.addEventListener("click", function () {
      setSheet("half");
      $all("#sheetTabs button").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-pane") === "search"); });
      $all(".pane").forEach(function (p) { p.classList.toggle("on", p.id === "pane-search"); });
      renderSearch("");
      var inp = $("#placeSearch");
      if (inp) inp.focus();
    });
    var inp = $("#placeSearch");
    if (inp) inp.addEventListener("input", function () { renderSearch(inp.value); });
  }

  function bindChips() {
    var host = $("#eraChips");
    if (!host) return;
    host.innerHTML = ERA_CHIPS.map(function (c) {
      return "<button type='button' class='chip' data-year='" + c.year + "' data-era='" + c.id + "'>" + c.label + "</button>";
    }).join("");
    $all(".chip", host).forEach(function (btn) {
      btn.addEventListener("click", function () {
        stopNarrationForNav();
        if (follower) follower.stop();
        var scrubBar = $("#yearScrubber");
        if (scrubBar) scrubBar._settle = false;
        var st = RomeAtlas.getState && RomeAtlas.getState();
        if (st) st.fastScrub = false;
        var year = +btn.getAttribute("data-year");
        var from = RomeAtlas.getState().year;
        var dist = Math.abs(yearToIndex(year) - yearToIndex(from));
        var dur = dist > 150 ? 400 : 260;
        if (window.RomaMotion && !RomaMotion.reducedMotion()) {
          RomaMotion.tween(dur, RomaMotion.Ease.inOut, function (k) {
            var idx = yearToIndex(from) + (yearToIndex(year) - yearToIndex(from)) * k;
            applyYearIndex(idx, true);
          });
        } else {
          RomeAtlas.setYear(year);
        }
      });
    });
  }

  function syncPlayIcon() {
    var btn = $("#playBtn");
    if (!btn || !window.RomeAtlas) return;
    var playing = !!(RomeAtlas.getState() && RomeAtlas.getState().playing);
    btn.innerHTML = "<svg viewBox='0 0 24 24'><use href='#" + (playing ? "i-pause" : "i-play") + "'/></svg>";
    btn.setAttribute("aria-label", playing ? "Pause" : "Play");
  }

  function syncChrome() {
    var st = window.RomeAtlas && RomeAtlas.getState && RomeAtlas.getState();
    if (!st) return;
    var y = $("#sheetYear"), e = $("#sheetEra");
    var shown = ($("#yearReadout") && $("#yearReadout").textContent) || fmtYear(st.year);
    if (y) y.textContent = shown;
    var eraName = ($("#eraName") && $("#eraName").textContent) || "";
    if (e && eraName !== lastEraLabel) {
      e.classList.remove("era-in");
      void e.offsetWidth;
      e.textContent = eraName;
      e.classList.add("era-in");
      lastEraLabel = eraName;
    } else if (e) e.textContent = eraName;
    $all("#eraChips .chip").forEach(function (btn) {
      var on = eraName.toLowerCase().indexOf(btn.textContent.toLowerCase().split(" ")[0]) >= 0;
      btn.classList.toggle("on", on);
    });
    renderLegend(st.year);
    paintScrubber(yearToIndex(st.year));
    syncPlayIcon();
    var music = $("#btnMusic");
    if (music && st.musicOn != null) music.setAttribute("aria-pressed", st.musicOn ? "true" : "false");
  }

  function bindPoiResume() {
    var panel = $("#poiPanel");
    var chip = $("#resumeChip");
    if (!panel || !chip) return;
    var obs = new MutationObserver(function () {
      var open = panel.classList.contains("on");
      if (open) {
        if (panel.classList.contains("is-leaving")) panel.classList.remove("is-leaving");
        if (!panel.classList.contains("is-entering")) panel.classList.add("is-entering");
      }
      var voice = $("#voiceAudio");
      if (open && voice && voice.getAttribute("src") && !voice.ended) {
        resumeArmed = true;
        try { voice.pause(); } catch (e) {}
      }
      if (!open && resumeArmed) chip.classList.add("on");
    });
    obs.observe(panel, { attributes: true, attributeFilter: ["class"] });
    var skip = $("#skipBtn");
    if (skip) new MutationObserver(function () {
      if (skip.classList.contains("on")) setSheet("peek");
    }).observe(skip, { attributes: true, attributeFilter: ["class"] });
    chip.addEventListener("click", function () {
      chip.classList.remove("on");
      resumeArmed = false;
      var voice = $("#voiceAudio");
      if (voice && voice.getAttribute("src")) voice.play().catch(function () {});
      if (RomeAtlas.resumeAutoplay) RomeAtlas.resumeAutoplay();
    });
  }

  function playIntro() {
    if (playIntro.started) return;
    playIntro.started = true;
    var overlay = $("#intro");
    if (!overlay || !window.RomaMotion) {
      if (window.RomeAtlas && RomeAtlas.finishTitle) RomeAtlas.finishTitle();
      return;
    }
    overlay.hidden = false;
    var introSeen = false;
    try { introSeen = localStorage.getItem("roma.introSeen.v2") === "1"; } catch (e) {}
    if (!introSeen) {
      requestAnimationFrame(function () {
        var img = new Image();
        img.onload = function () {
          var backdrop = overlay.querySelector(".intro-backdrop");
          if (!backdrop || overlay.hidden) return;
          backdrop.style.backgroundImage = "url('art/keyart.webp')";
          backdrop.classList.add("has-keyart");
        };
        img.src = "art/keyart.webp";
      });
    }
    RomaMotion.playIntroOnce({
      overlay: overlay,
      emblem: $("#introEmblem"),
      wordmark: $("#topWordmark"),
      onDone: function () {
        overlay.hidden = true;
        document.body.classList.remove("title-mode", "title-flying");
        try { localStorage.setItem("roma-atlas-visited", "1"); } catch (e) {}
        if (window.RomeAtlas && RomeAtlas.finishTitle) RomeAtlas.finishTitle();
      }
    });
  }

  function preloadNext() {
    var st = window.RomeAtlas && RomeAtlas.getState && RomeAtlas.getState();
    if (!st || !st.stops || !manifest) return;
    var next = st.stops[(st.stopIndex | 0) + 1];
    if (!next) return;
    var era = next.era && next.era.id;
    var clip = ((manifest.clips || []).find(function (c) { return c.kind === "era" && c.era === era; }));
    if (!clip || !clip.audio) return;
    if (preloadNext._src === clip.audio) return;
    try {
      var a = new Audio();
      a.preload = "auto";
      a.src = clip.audio;
      preloadNext._src = clip.audio;
      preloadNext._a = a;
    } catch (e) {}
  }

  function boot() {
    bindSheet();
    bindScrubber();
    bindChips();
    bindPlayer();
    bindPoiResume();
    moveSettings();
    fetch("narration-manifest.json").then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      manifest = j;
      renderChapters();
    }).catch(function () {});
    window.addEventListener("roma-intro-ready", playIntro);
    window.addEventListener("roma-atlas-ready", function () {
      syncChrome();
      renderSearch("");
      if (document.body.classList.contains("title-mode") && $("#intro") && $("#intro").hidden) playIntro();
    });
    setInterval(function () {
      syncChrome();
      updateCaptions();
      preloadNext();
    }, 200);
    var sheetEl = $("#sheet");
    if (sheetEl && window.MutationObserver) {
      new MutationObserver(function () {
        document.body.classList.toggle("is-live-motion", sheetEl.classList.contains("is-dragging") || !!($("#yearScrubber") && $("#yearScrubber").classList.contains("is-dragging")));
      }).observe(sheetEl, { attributes: true, attributeFilter: ["class"] });
    }
  }

  window.RomaUI = {
    openPane: function (name) {
      setSheet("half");
      $all("#sheetTabs button").forEach(function (b) { b.classList.toggle("on", b.getAttribute("data-pane") === name); });
      $all(".pane").forEach(function (p) { p.classList.toggle("on", p.id === "pane-" + name); });
      if (name === "pass" && window.RomaPass) RomaPass.render($("#pane-pass"));
      if (name === "scenes" && window.RomaArt) {
        var year = (window.RomeAtlas && RomeAtlas.getState && RomeAtlas.getState().year) || 117;
        RomaArt.renderScenes($("#pane-scenes"), year);
      }
      if (name === "settings") {
        moveSettings();
        if (window.RomaPass) RomaPass.mountSettings();
      }
    }
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();

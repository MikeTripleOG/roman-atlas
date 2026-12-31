/* Roma atlas UI layer: sheet, search, mini-player, captions. Engine stays in atlas.js. */
(function () {
  "use strict";

  var ERA_CHIPS = [
    { id: "kingdom", label: "Kingdom", year: -753 },
    { id: "early-republic", label: "Republic", year: -509 },
    { id: "principate", label: "Principate", year: -27 },
    { id: "crisis", label: "Crisis", year: 235 },
    { id: "tetrarchy-constantine", label: "Tetrarchy", year: 284 },
    { id: "western-fall", label: "Western collapse", year: 395 },
    { id: "justinian", label: "Byzantine", year: 527 }
  ];

  var captionsOn = true;
  var audioSpeed = 1;
  var sheetMode = "peek";
  var manifest = null;
  var lastClipKey = "";
  var resumeArmed = false;

  function $(s, r) { return (r || document).querySelector(s); }
  function $all(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  function fmtYear(y) {
    if (window.RomeAtlas && RomeAtlas.formatYear) return RomeAtlas.formatYear(y);
    y = y | 0;
    return y < 0 ? Math.abs(y) + " BC" : "AD " + y;
  }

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
    sheetMode = mode;
    var sheet = $("#sheet");
    if (!sheet) return;
    sheet.classList.toggle("half", mode === "half" || mode === "full");
    sheet.classList.toggle("full", mode === "full");
    var more = $("#btnMore");
    if (more) more.setAttribute("aria-expanded", mode === "peek" ? "false" : "true");
  }

  function renderLegend(year) {
    var host = $("#pane-legend");
    if (!host) return;
    var items = [{ c: "#9b2c2c", t: "Roman territory" }];
    if (year >= 260 && year <= 274) {
      items.push({ c: "#2f6b4f", t: "Gallic Empire" });
      items.push({ c: "#c4a035", t: "Palmyrene Empire" });
    }
    if (year >= 395) {
      items = [
        { c: "#c45c26", t: "Western Empire" },
        { c: "#6b2d8b", t: "Eastern / Byzantine" }
      ];
    }
    if (year >= 1204 && year < 1261) {
      items.push({ c: "#9a9690", t: "Latin Empire", hatch: true });
      items.push({ c: "#4a3d9e", t: "Nicaea and successors" });
    }
    var html = items.map(function (it) {
      return "<div class='legend-item'><span class='swatch" + (it.hatch ? " hatch" : "") + "' style='background:" + it.c + "'></span>" + it.t + "</div>";
    }).join("");
    html += "<div class='legend-item'><span class='swatch' style='background:#8a6232'></span> Battle</div>";
    html += "<div class='legend-item'><span class='swatch' style='background:#6d6258'></span> Route</div>";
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
    var playing = !!(audio && src && !audio.ended);
    player.hidden = !playing && !(audio && src);
    if (!src) { box.innerHTML = ""; return; }
    var key = clipKeyFromSrc(src);
    var clip = findClip(key);
    var title = $("#npTitle");
    if (title) title.textContent = (clip && clip.title) || key.replace(/_/g, " ");
    var scrub = $("#npScrub");
    if (scrub && audio.duration) scrub.value = String(Math.round((audio.currentTime / audio.duration) * 1000));
    var play = $("#npPlay");
    if (play) play.textContent = audio.paused ? "Play" : "Pause";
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
    for (var j = start; j < end; j++) {
      html += "<span class='w" + (j === idx ? " on" : "") + "'>" + words[j].w + "</span> ";
    }
    box.innerHTML = html;
    lastClipKey = key;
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

  function bindSheet() {
    var handle = $("#sheetHandle");
    var startY = 0, startMode = "peek";
    function onStart(e) {
      startY = (e.touches ? e.touches[0].clientY : e.clientY);
      startMode = sheetMode;
    }
    function onEnd(e) {
      var y = (e.changedTouches ? e.changedTouches[0].clientY : e.clientY);
      var dy = y - startY;
      if (dy < -28) setSheet(startMode === "peek" ? "half" : "full");
      else if (dy > 28) setSheet(startMode === "full" ? "half" : "peek");
    }
    if (handle) {
      handle.addEventListener("pointerdown", onStart);
      handle.addEventListener("pointerup", onEnd);
    }
    var more = $("#btnMore");
    if (more) more.addEventListener("click", function () { setSheet(sheetMode === "peek" ? "half" : "peek"); });
    $all("#sheetTabs button").forEach(function (btn) {
      btn.addEventListener("click", function () {
        $all("#sheetTabs button").forEach(function (b) { b.classList.toggle("on", b === btn); });
        $all(".pane").forEach(function (p) { p.classList.toggle("on", p.id === "pane-" + btn.getAttribute("data-pane")); });
        if (btn.getAttribute("data-pane") === "search") renderSearch($("#placeSearch") && $("#placeSearch").value);
        if (btn.getAttribute("data-pane") === "chapters") renderChapters();
        if (btn.getAttribute("data-pane") === "settings") moveSettings();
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
        RomeAtlas.setYear(+btn.getAttribute("data-year"));
      });
    });
    var scrub = $("#scrubber");
    if (scrub) scrub.addEventListener("pointerdown", stopNarrationForNav);
  }

  function syncChrome() {
    var st = window.RomeAtlas && RomeAtlas.getState && RomeAtlas.getState();
    if (!st) return;
    var y = $("#sheetYear"), e = $("#sheetEra");
    var shown = ($("#yearReadout") && $("#yearReadout").textContent) || fmtYear(st.year);
    if (y) y.textContent = shown;
    if (e) e.textContent = ($("#eraName") && $("#eraName").textContent) || "";
    $all("#eraChips .chip").forEach(function (btn) {
      var era = btn.getAttribute("data-era");
      var on = ($("#eraName") && $("#eraName").textContent || "").toLowerCase().indexOf(btn.textContent.toLowerCase().split(" ")[0]) >= 0;
      btn.classList.toggle("on", on);
    });
    renderLegend(st.year);
    var music = $("#btnMusic");
    if (music && st.musicOn != null) music.setAttribute("aria-pressed", st.musicOn ? "true" : "false");
  }

  function bindPoiResume() {
    var panel = $("#poiPanel");
    var chip = $("#resumeChip");
    if (!panel || !chip) return;
    var obs = new MutationObserver(function () {
      var open = panel.classList.contains("on");
      var voice = $("#voiceAudio");
      if (open && voice && voice.getAttribute("src") && !voice.ended) {
        resumeArmed = true;
        try { voice.pause(); } catch (e) {}
      }
      if (!open && resumeArmed) {
        chip.classList.add("on");
      }
    });
    obs.observe(panel, { attributes: true, attributeFilter: ["class"] });
    chip.addEventListener("click", function () {
      chip.classList.remove("on");
      resumeArmed = false;
      var voice = $("#voiceAudio");
      if (voice && voice.getAttribute("src")) voice.play().catch(function () {});
      if (RomeAtlas.resumeAutoplay) RomeAtlas.resumeAutoplay();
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
    bindChips();
    bindPlayer();
    bindPoiResume();
    moveSettings();
    fetch("narration-manifest.json").then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      manifest = j;
      renderChapters();
    }).catch(function () {});
    window.addEventListener("roma-atlas-ready", function () {
      syncChrome();
      renderSearch("");
    });
    setInterval(function () {
      syncChrome();
      updateCaptions();
      preloadNext();
    }, 200);
    document.addEventListener("pointerdown", function (e) {
      var b = e.target && e.target.closest && e.target.closest("button");
      if (b) b.classList.add("press");
    }, true);
    document.addEventListener("pointerup", function () {
      $all("button.press").forEach(function (b) { b.classList.remove("press"); });
    }, true);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();

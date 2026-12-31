/* Cinematic artwork. Paths stay flat so a still or clip can be replaced in place.
   Nothing here is requested until a battle card, the Scenes pane, or a later idle moment asks. */
(function () {
  "use strict";

  var BATTLES = {
    cannae: { title: "Cannae", year: "216 BC", clip: true, note: "African infantry turns inward onto both Roman flanks. The riverbank is disputed." },
    "constantinople-1453": { title: "Fall of Constantinople", year: "1453", clip: true, note: "Giustiniani is wounded and withdraws as the janissaries force the breach." },
    alesia: { title: "Alesia", year: "52 BC", clip: true, note: "Caesar at the rampart. The clip is the opening assault, looped." },
    zama: { title: "Zama", year: "202 BC", clip: true, note: "Elephants pass through the lanes while velites throw javelins." },
    teutoburg: { title: "Teutoburg Forest", year: "AD 9", clip: true, note: "Missiles from the wall stop the column at the Kalkriese defile." },
    actium: { title: "Actium", year: "31 BC", clip: true, note: "Cleopatra's ships pass through the gap; Antony follows. Civil war." },
    adrianople: { title: "Adrianople", year: "AD 378", clip: false, note: "Gothic cavalry returns and strikes the Roman flank. The exact site is unknown.", markers: [{ x: 72, y: 58, label: "Gothic cavalry" }, { x: 38, y: 62, label: "Roman line" }] },
    yarmouk: { title: "Yarmouk", year: "AD 636", clip: false, note: "The infantry falls back toward the ravines. Detailed movements are reconstructed.", markers: [{ x: 64, y: 48, label: "Ravine" }, { x: 40, y: 56, label: "Infantry line" }] },
    "constantinople-1204": { title: "Capture of Constantinople", year: "1204", clip: false, note: "Crusader ships reach the sea walls and ladders go up to the towers.", markers: [{ x: 58, y: 46, label: "Sea walls" }, { x: 34, y: 62, label: "Ladders" }] },
    "constantinople-717": { title: "Siege of Constantinople", year: "717", clip: false, note: "Fire ships burn and scatter the Arab vessels outside the walls.", markers: [{ x: 46, y: 52, label: "Greek fire" }, { x: 70, y: 40, label: "Harbor chain" }] },
    manzikert: { title: "Manzikert", year: "1071", clip: false, note: "The rear guard leaves for the camp. Andronikos's intent is disputed.", markers: [{ x: 28, y: 42, label: "Rear guard" }, { x: 62, y: 58, label: "Emperor" }] },
    "milvian-bridge": { title: "Milvian Bridge", year: "312", clip: false, note: "Maxentius's line gives way and crowds onto the bridges.", markers: [{ x: 68, y: 60, label: "Bridges" }, { x: 32, y: 55, label: "Constantine" }] },
    "ad-decimum": { title: "Ad Decimum", year: "533", clip: false, note: "Gelimer stops beside his brother; Belisarius rallies the cavalry.", markers: [{ x: 52, y: 64, label: "Ammatas" }, { x: 30, y: 50, label: "Byzantine cavalry" }] },
    pharsalus: { title: "Pharsalus", year: "48 BC", clip: false, note: "Caesar's fourth line meets Pompey's cavalry. The exact site is disputed.", markers: [{ x: 58, y: 52, label: "Cavalry" }, { x: 24, y: 68, label: "Caesar" }] }
  };

  var SCENES = [
    { id: "keyart", title: "Roma", note: "Scipio and Caesar, a symbolic pairing. Artistic reconstruction.", still: "art/keyart.webp", ken: true },
    { id: "scipio", title: "Scipio Africanus", note: "Artistic interpretation. No secure portrait survives.", still: "art/scipio.webp", ken: true, from: -264, to: -146 },
    { id: "caesar", title: "Julius Caesar", note: "At the works before Alesia.", still: "art/caesar.webp", ken: true, from: -58, to: -44 },
    { id: "legion-march", title: "Legion on the march", note: "Principate, about AD 50–150.", still: "art/legion-march.webp", ken: true, from: -27, to: 235 },
    { id: "legion-clash", title: "Shield wall", note: "Principate, about AD 50–150.", still: "art/legion-clash.webp", poster: "art/legion-clash-poster.jpg", webm: "art/legion-clash.webm", mp4: "art/legion-clash.mp4", clip: true, from: -27, to: 235 }
  ];

  function reduced() {
    return !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  function battleArt(id) {
    var meta = BATTLES[id];
    if (!meta) return null;
    var base = "art/battles/" + id;
    return {
      id: id,
      title: meta.title,
      year: meta.year,
      note: meta.note,
      clip: !!meta.clip,
      ken: !meta.clip,
      markers: meta.markers || [],
      still: base + ".webp",
      poster: meta.clip ? base + "-poster.jpg" : base + ".webp",
      webm: meta.clip ? base + ".webm" : "",
      mp4: meta.clip ? base + ".mp4" : ""
    };
  }

  function frameHtml(item) {
    var markers = (item.markers || []).map(function (m) {
      return "<span class='cine-marker' style='left:" + m.x + "%;top:" + m.y + "%'><i></i>" + m.label + "</span>";
    }).join("");
    var media;
    if (item.clip && !reduced()) {
      media = "<video class='cine-video' muted playsinline loop preload='none' poster='" + item.poster + "' aria-label='" + item.title + "'>" +
        "<source src='" + item.webm + "' type='video/webm'>" +
        "<source src='" + item.mp4 + "' type='video/mp4'>" +
        "</video>";
    } else {
      media = "<img class='cine-still" + (item.ken && !reduced() ? " is-kenburns" : "") + "' alt='" + item.title + "' src='" + (item.still || item.poster) + "' decoding='async'>";
    }
    function esc(s) {
      return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
      });
    }
    return "<figure class='cine' data-art='" + esc(item.id) + "'>" +
      "<div class='cine-frame'>" + media + markers + "</div>" +
      "<figcaption><strong>" + esc(item.title) + "</strong>" + (item.year ? " · " + esc(item.year) : "") +
      "<span>" + esc(item.note) + "</span></figcaption></figure>";
  }

  function activate(root) {
    if (!root) return;
    var video = root.querySelector("video.cine-video");
    if (!video) return;
    video.muted = true;
    var play = video.play();
    if (play && play.catch) play.catch(function () {});
  }

  function stop(root) {
    if (!root) return;
    root.querySelectorAll("video").forEach(function (video) {
      try { video.pause(); } catch (e) {}
      video.removeAttribute("src");
      while (video.firstChild) video.removeChild(video.firstChild);
      try { video.load(); } catch (e) {}
    });
  }

  function mountBattle(host, battleId) {
    if (!host) return;
    stop(host);
    var item = battleArt(battleId);
    if (!item) { host.innerHTML = ""; host.hidden = true; return; }
    host.hidden = false;
    host.innerHTML = frameHtml(item);
    activate(host);
  }

  function sceneForYear(year) {
    return SCENES.filter(function (scene) {
      if (scene.from == null) return true;
      return year >= scene.from && year <= scene.to;
    });
  }

  function renderScenes(host, year) {
    if (!host) return;
    stop(host);
    var battles = Object.keys(BATTLES).map(battleArt);
    var scenes = sceneForYear(year).concat(battles);
    host.innerHTML = "<p class='cine-lead'>Artistic reconstructions. Loaded only when opened.</p>" +
      "<div class='cine-stage' id='cineStage'></div>" +
      scenes.map(function (item) {
        return "<button type='button' class='cine-pick' data-art='" + item.id + "'>" + item.title + "<small>" + (item.year || item.note) + "</small></button>";
      }).join("");
    host.querySelectorAll(".cine-pick").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-art");
        var item = battleArt(id) || SCENES.filter(function (s) { return s.id === id; })[0];
        var stage = host.querySelector("#cineStage");
        stop(stage);
        stage.innerHTML = frameHtml(item);
        activate(stage);
        host.querySelectorAll(".cine-pick").forEach(function (b) { b.classList.toggle("on", b === btn); });
      });
    });
  }

  window.RomaArt = {
    battleArt: battleArt,
    mountBattle: mountBattle,
    renderScenes: renderScenes,
    stop: stop,
    battles: BATTLES
  };
})();

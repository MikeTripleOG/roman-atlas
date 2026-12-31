/* Battle pass: chronological unlocks for the fourteen cinematic battles.
   Progress stays in localStorage. Unlock-all and reset keep nothing permanently gated. */
(function () {
  "use strict";

  var KEY = "roma.battlePass.v1";
  var BATTLES = [
    { id: "cannae", title: "Cannae", year: -216, era: "Republic", tier: "Republic" },
    { id: "zama", title: "Zama", year: -202, era: "Republic", tier: "Republic" },
    { id: "alesia", title: "Alesia", year: -52, era: "Late Republic", tier: "Late Republic" },
    { id: "pharsalus", title: "Pharsalus", year: -48, era: "Late Republic", tier: "Late Republic" },
    { id: "actium", title: "Actium", year: -31, era: "Late Republic", tier: "Late Republic" },
    { id: "teutoburg", title: "Teutoburg Forest", year: 9, era: "Principate", tier: "Principate" },
    { id: "milvian-bridge", title: "Milvian Bridge", year: 312, era: "Late Empire", tier: "Late Empire" },
    { id: "adrianople", title: "Adrianople", year: 378, era: "Late Empire", tier: "Late Empire" },
    { id: "ad-decimum", title: "Ad Decimum", year: 533, era: "Late Empire", tier: "Late Empire" },
    { id: "yarmouk", title: "Yarmouk", year: 636, era: "Byzantium", tier: "Byzantium" },
    { id: "constantinople-717", title: "Siege of Constantinople", year: 717, era: "Byzantium", tier: "Byzantium" },
    { id: "manzikert", title: "Manzikert", year: 1071, era: "Byzantium", tier: "Byzantium" },
    { id: "constantinople-1204", title: "Capture of Constantinople", year: 1204, era: "Byzantium", tier: "Byzantium" },
    { id: "constantinople-1453", title: "Fall of Constantinople", year: 1453, era: "Byzantium", tier: "Byzantium" }
  ];
  var EXTRA_PINS = [
    { id: "ad-decimum", year: 533, name: "Ad Decimum", lat: 36.82, lon: 10.18, outcome: "victory", story: "Belisarius rallies the cavalry after Gelimer stops beside his brother.", era: "justinian" },
    { id: "constantinople-717", year: 717, name: "Siege of Constantinople", lat: 41.02, lon: 28.97, outcome: "victory", story: "Leo's fire ships break the Arab fleet outside the walls.", era: "middle-byzantine" },
    { id: "constantinople-1204", year: 1204, name: "Capture of Constantinople", lat: 41.03, lon: 28.96, outcome: "defeat", story: "Crusader ships reach the sea walls and the city is taken.", era: "late-byzantine" }
  ];

  var state = load();
  var knownUnlocked = {};

  function load() {
    var blank = { opened: {}, watched: {}, reached: -753, unlockAll: false };
    try {
      var raw = JSON.parse(localStorage.getItem(KEY) || "null");
      if (!raw || typeof raw !== "object") return blank;
      return {
        opened: raw.opened && typeof raw.opened === "object" ? raw.opened : {},
        watched: raw.watched && typeof raw.watched === "object" ? raw.watched : {},
        reached: typeof raw.reached === "number" ? raw.reached : -753,
        unlockAll: !!raw.unlockAll
      };
    } catch (e) {
      return blank;
    }
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
  }

  function byId(id) {
    for (var i = 0; i < BATTLES.length; i++) if (BATTLES[i].id === id) return BATTLES[i];
    return null;
  }

  function indexOf(id) {
    for (var i = 0; i < BATTLES.length; i++) if (BATTLES[i].id === id) return i;
    return -1;
  }

  function yearNow() {
    var st = window.RomeAtlas && RomeAtlas.getState && RomeAtlas.getState();
    return st && typeof st.year === "number" ? st.year : state.reached;
  }

  function yearIndex(y) {
    if (window.RomeAtlas && RomeAtlas.yearToIndex) return RomeAtlas.yearToIndex(y);
    y = y | 0; if (y === 0) y = 1;
    return y < 0 ? y + 753 : (y - 1) + 753;
  }

  function formatYear(y) {
    if (window.RomeAtlas && RomeAtlas.formatYear) return RomeAtlas.formatYear(y);
    return y < 0 ? Math.abs(y) + " BC" : "AD " + y;
  }

  function reachedYear(battle) {
    return yearIndex(Math.max(state.reached, yearNow())) >= yearIndex(battle.year);
  }

  function isPassBattle(id) {
    return indexOf(id) >= 0;
  }

  function isUnlocked(id) {
    var i = indexOf(id);
    if (i < 0) return true;
    if (state.unlockAll) return true;
    if (i < 2) return true;
    var battle = BATTLES[i];
    var prev = BATTLES[i - 1];
    return reachedYear(battle) && !!(state.opened[prev.id] || state.watched[prev.id]);
  }

  function hint(id) {
    var i = indexOf(id);
    if (i < 0) return "";
    if (isUnlocked(id)) return "";
    var battle = BATTLES[i];
    var prev = BATTLES[i - 1];
    var needYear = !reachedYear(battle);
    var needPrev = !(state.opened[prev.id] || state.watched[prev.id]);
    if (needYear && needPrev) {
      return "Unlocks after " + prev.title + " is opened and the timeline reaches " + formatYear(battle.year) + ".";
    }
    if (needPrev) return "Unlocks after " + prev.title + " is opened.";
    return "Unlocks when the timeline reaches " + formatYear(battle.year) + ".";
  }

  function progress() {
    var opened = 0;
    BATTLES.forEach(function (b) {
      if (state.opened[b.id] || state.watched[b.id]) opened++;
    });
    return { opened: opened, total: BATTLES.length, label: opened + "/" + BATTLES.length };
  }

  function noteYear(y) {
    if (typeof y !== "number") return;
    if (yearIndex(y) > yearIndex(state.reached)) {
      state.reached = y;
      save();
    }
    announceNew();
  }

  function markOpened(id) {
    if (!isPassBattle(id) || !isUnlocked(id)) return;
    if (!state.opened[id]) {
      state.opened[id] = 1;
      save();
    }
    announceNew();
    refreshOpenViews();
  }

  function markWatched(id) {
    if (!isPassBattle(id) || !isUnlocked(id)) return;
    state.watched[id] = 1;
    state.opened[id] = 1;
    save();
    announceNew();
    refreshOpenViews();
  }

  function announceNew() {
    var fresh = [];
    BATTLES.forEach(function (b) {
      var open = isUnlocked(b.id);
      if (open && knownUnlocked[b.id] === false) fresh.push(b);
      knownUnlocked[b.id] = open;
    });
    if (!fresh.length) return;
    if (fresh.length === 1) celebrate(fresh[0].title + " is open.");
    else celebrate(fresh.length + " battles are open.");
  }

  function celebrate(text) {
    var toast = document.getElementById("passToast");
    if (!toast) return;
    toast.textContent = text;
    toast.hidden = false;
    toast.classList.remove("is-celebrating");
    void toast.offsetWidth;
    toast.classList.add("is-celebrating");
    clearTimeout(celebrate._t);
    celebrate._t = setTimeout(function () {
      toast.classList.remove("is-celebrating");
      toast.hidden = true;
    }, 1600);
  }

  function refreshOpenViews() {
    var pane = document.getElementById("pane-pass");
    if (pane && pane.classList.contains("on")) render(pane);
    var scenes = document.getElementById("pane-scenes");
    if (scenes && scenes.classList.contains("on") && window.RomaArt && !scenes.querySelector("#cineStage .cine")) {
      RomaArt.renderScenes(scenes, yearNow());
    }
  }

  function render(host) {
    if (!host) return;
    var prog = progress();
    var html = "<div class='pass-head'><div><strong>Battle Pass</strong><span>Battles open as the timeline advances and the previous battle is opened.</span></div><b>" + prog.label + "</b></div>";
    html += "<div class='pass-meter' aria-hidden='true'><i style='width:" + ((prog.opened / prog.total) * 100).toFixed(1) + "%'></i></div>";
    var tier = "";
    BATTLES.forEach(function (b, i) {
      if (b.tier !== tier) {
        tier = b.tier;
        html += "<div class='pass-tier'>" + tier + "</div>";
      }
      var unlocked = isUnlocked(b.id);
      var done = !!(state.opened[b.id] || state.watched[b.id]);
      var cls = "pass-row" + (unlocked ? "" : " is-locked") + (done ? " is-done" : "");
      var mark = done ? "✓" : (unlocked ? String(i + 1) : "🔒");
      var sub = unlocked ? (done ? "Opened" : formatYear(b.year)) : hint(b.id);
      html += "<button type='button' class='" + cls + "' data-pass='" + b.id + "'>" +
        "<span class='pass-mark'>" + mark + "</span>" +
        "<span><strong>" + b.title + "</strong><small>" + sub + "</small></span></button>";
    });
    host.innerHTML = html;
    host.querySelectorAll("[data-pass]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        openFromPass(btn.getAttribute("data-pass"));
      });
    });
    var head = host.querySelector(".pass-head");
    if (head) {
      var press = 0;
      head.addEventListener("pointerdown", function () {
        press = setTimeout(function () { setUnlockAll(true); celebrate("Every battle is open."); }, 700);
      });
      ["pointerup", "pointerleave", "pointercancel"].forEach(function (ev) {
        head.addEventListener(ev, function () { clearTimeout(press); });
      });
    }
  }

  function openFromPass(id) {
    var battle = byId(id);
    if (!battle) return;
    if (!isUnlocked(id)) {
      showLocked(id);
      return;
    }
    if (window.RomeAtlas && RomeAtlas.setYear) RomeAtlas.setYear(battle.year);
    if (window.RomeAtlas && RomeAtlas.openBattle) RomeAtlas.openBattle(id);
  }

  function showLocked(id) {
    var battle = byId(id);
    if (!battle) return;
    var panel = document.getElementById("poiPanel");
    var body = document.getElementById("poiBody");
    if (!panel || !body) return;
    var still = "art/battles/" + id + ".webp";
    body.innerHTML = "<figure class='cine pass-locked'><div class='cine-frame'><img class='cine-still is-locked-still' alt='' src='" + still + "' decoding='async'></div>" +
      "<figcaption><strong>" + battle.title + "</strong><span>" + hint(id) + "</span></figcaption></figure>" +
      "<div class='poi-kicker'>Locked · " + formatYear(battle.year) + "</div>" +
      "<h2 class='poi-la'>" + battle.title + "</h2>" +
      "<p>" + hint(id) + "</p>";
    panel.classList.add("on");
    panel.setAttribute("aria-hidden", "false");
    document.body.classList.add("poi-open");
  }

  function setUnlockAll(on) {
    state.unlockAll = !!on;
    save();
    BATTLES.forEach(function (b) { knownUnlocked[b.id] = isUnlocked(b.id); });
    syncSettings();
    refreshOpenViews();
  }

  function reset() {
    state = { opened: {}, watched: {}, reached: yearNow(), unlockAll: false };
    save();
    BATTLES.forEach(function (b) { knownUnlocked[b.id] = isUnlocked(b.id); });
    syncSettings();
    refreshOpenViews();
    celebrate("Battle progress reset.");
  }

  function syncSettings() {
    var box = document.getElementById("optUnlockAll");
    if (box) box.checked = !!state.unlockAll;
  }

  function mountSettings() {
    var pane = document.getElementById("pane-settings");
    if (!pane || pane.querySelector("#passSettings")) return;
    var wrap = document.createElement("div");
    wrap.id = "passSettings";
    wrap.innerHTML = "<label class='opt'><input type='checkbox' id='optUnlockAll'> Unlock every battle</label>" +
      "<button type='button' class='pass-reset' id='btnPassReset'>Reset battle progress</button>" +
      "<p class='hint'>Long-press the Battle Pass title to unlock every battle.</p>";
    pane.appendChild(wrap);
    wrap.querySelector("#optUnlockAll").addEventListener("change", function (e) {
      setUnlockAll(e.target.checked);
    });
    wrap.querySelector("#btnPassReset").addEventListener("click", reset);
    syncSettings();
  }

  function ensurePins() {
    var st = window.RomeAtlas && RomeAtlas.getState && RomeAtlas.getState();
    if (!st || !st.battles) return;
    EXTRA_PINS.forEach(function (pin) {
      if (!st.battles.some(function (b) { return b.id === pin.id; })) st.battles.push(pin);
    });
  }

  function openPass() {
    var sheetBtn = document.querySelector("#sheetTabs button[data-pane='pass']");
    if (window.RomaUI && RomaUI.openPane) RomaUI.openPane("pass");
    else if (sheetBtn) sheetBtn.click();
    render(document.getElementById("pane-pass"));
  }

  function boot() {
    BATTLES.forEach(function (b) { knownUnlocked[b.id] = isUnlocked(b.id); });
    var btn = document.getElementById("btnPass");
    if (btn) btn.addEventListener("click", openPass);
    window.addEventListener("roma-atlas-ready", function () {
      noteYear(yearNow());
      ensurePins();
      mountSettings();
      if (window.RomeAtlas && RomeAtlas.setYear) RomeAtlas.setYear(yearNow(), { silent: true });
    });
    window.addEventListener("roma-year", function (e) {
      noteYear(e.detail && e.detail.year);
    });
    setTimeout(function () {
      ensurePins();
      mountSettings();
      noteYear(yearNow());
    }, 800);
  }

  window.RomaPass = {
    battles: BATTLES,
    isPassBattle: isPassBattle,
    isUnlocked: isUnlocked,
    hint: hint,
    markOpened: markOpened,
    markWatched: markWatched,
    progress: progress,
    render: render,
    reset: reset,
    setUnlockAll: setUnlockAll,
    showLocked: showLocked,
    openPass: openPass,
    mountSettings: mountSettings
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();

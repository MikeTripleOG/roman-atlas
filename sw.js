/* Roma atlas v14 — shell-first service worker. Artwork, audio, music and artifact images cache at runtime. */
const CACHE = "roma-atlas-v14";
const PRECACHE = [
  "./", "./index.html", "./404.html", "./css/atlas.css",
  "./js/atlas.js", "./js/ui.js", "./js/motion.js", "./js/art.js", "./js/pass.js", "./emblem-wordmark.svg", "./icons/line/sprite.svg",
  "./manifest.webmanifest", "./coast.json", "./borders.json",
  "./narrative.json", "./battles.json", "./routes.json", "./transition-spotlight.json",
  "./voice-scripts.json", "./narration-sync.json", "./narration-manifest.json",
  "./poi.json", "./map-style-roman.json", "./era-styles.json", "./arrivals.json",
  "./music.json", "./artifacts.json", "./voice-timings.json", "./battle-tactics.json",
  "./fonts/cinzel-latin-400.woff2", "./fonts/cinzel-latin-600.woff2", "./fonts/cinzel-latin-700.woff2",
  "./fonts/cinzel-decorative-latin-700.woff2", "./fonts/cardo-latin-400.woff2", "./fonts/cardo-latin-400-italic.woff2",
  "./fonts/cardo-greek-400.woff2", "./fonts/gfs-didot-greek-400.woff2", "./fonts/gfs-neohellenic-greek-400.woff2",
  "./fonts/uncial-antiqua-latin-400.woff2",
  "./icons/icon-192.png", "./icons/icon-512.png", "./icons/icon-192-maskable.png", "./icons/icon-512-maskable.png"
];

const IDLE_CACHE = [
  "./audio/title_card.mp3", "./audio/era_founding-legend.mp3", "./audio/era_kingdom.mp3",
  "./audio/era_early-republic.mp3", "./audio/era_mediterranean-expansion.mp3", "./audio/era_late-republic.mp3",
  "./audio/era_principate.mp3", "./audio/era_crisis.mp3", "./audio/era_tetrarchy-constantine.mp3",
  "./audio/era_western-fall.mp3", "./audio/era_justinian.mp3", "./audio/era_middle-byzantine.mp3",
  "./audio/era_late-byzantine.mp3", "./music/title.mp3", "./music/era_kingdom.mp3"
];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    for (const url of PRECACHE.map((u) => new URL(u, self.location).href)) {
      try { await cache.add(url); }
      catch (err) { console.warn("precache skip", url, err); }
    }
    self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    self.clients.claim();
    const cache = await caches.open(CACHE);
    for (const url of IDLE_CACHE.map((u) => new URL(u, self.location).href)) {
      try { await cache.add(url); } catch (err) { /* offline later via runtime cache */ }
    }
  })());
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith((async () => {
    const cached = await caches.match(event.request, { ignoreSearch: true });
    if (cached) return cached;
    try {
      const res = await fetch(event.request);
      if (res && res.ok && res.type !== "opaque") {
        const cache = await caches.open(CACHE);
        cache.put(event.request, res.clone());
      }
      return res;
    } catch (err) {
      if (event.request.mode === "navigate") {
        return (await caches.match(new URL("index.html", self.location))) ||
               (await caches.match("./index.html"));
      }
      throw err;
    }
  })());
});

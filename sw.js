/* Roma atlas v8 — cache-first service worker (artifact images and POI audio are cached at runtime, not precached). Relative URLs for /roman-atlas/ subpaths. */
const CACHE = "roma-atlas-v8";
const PRECACHE = ["./", "./404.html", "./arrivals.json", "./audio/arrival_constantinople-987.mp3", "./audio/arrival_rome-357.mp3", "./audio/battle_-202.mp3", "./audio/battle_-216.mp3", "./audio/battle_-31.mp3", "./audio/battle_-52.mp3", "./audio/battle_1071.mp3", "./audio/battle_1453.mp3", "./audio/battle_378.mp3", "./audio/battle_636.mp3", "./audio/battle_9.mp3", "./audio/era_crisis.mp3", "./audio/era_early-republic.mp3", "./audio/era_founding-legend.mp3", "./audio/era_justinian.mp3", "./audio/era_kingdom.mp3", "./audio/era_late-byzantine.mp3", "./audio/era_late-republic.mp3", "./audio/era_mediterranean-expansion.mp3", "./audio/era_middle-byzantine.mp3", "./audio/era_principate.mp3", "./audio/era_tetrarchy-constantine.mp3", "./audio/era_western-fall.mp3", "./audio/latin_alea-iacta-est.mp3", "./audio/latin_kai-su-teknon.mp3", "./audio/latin_quintili-vare.mp3", "./audio/latin_tu-regere.mp3", "./audio/latin_veni-vidi-vici.mp3", "./audio/samples/Sample A - Italian-accented narrator.mp3", "./audio/samples/Sample B - British epic narrator.mp3", "./audio/spotlight_caesar-augustus_-27.mp3", "./audio/spotlight_caesar-augustus_-30.mp3", "./audio/spotlight_caesar-augustus_-42.mp3", "./audio/spotlight_caesar-augustus_-43.mp3", "./audio/spotlight_caesar-augustus_-44.mp3", "./audio/spotlight_caesar-augustus_-48.mp3", "./audio/spotlight_caesar-augustus_-49.mp3", "./audio/spotlight_caesar-augustus_-60.mp3", "./audio/spotlight_caesar-augustus_14.mp3", "./audio/title_card.mp3", "./battle-tactics.json", "./battles.json", "./era-styles.json", "./fonts/NOTICE.txt", "./fonts/OFL-cardo.txt", "./fonts/OFL-cinzel-decorative.txt", "./fonts/OFL-cinzel.txt", "./fonts/OFL-eb-garamond.txt", "./fonts/OFL-gfs-didot.txt", "./fonts/OFL-gfs-neohellenic.txt", "./fonts/OFL-uncial-antiqua.txt", "./fonts/cardo-greek-400.woff2", "./fonts/cardo-greek-ext-400.woff2", "./fonts/cardo-latin-400-italic.woff2", "./fonts/cardo-latin-400.woff2", "./fonts/cardo-latin-700.woff2", "./fonts/cinzel-decorative-latin-400.woff2", "./fonts/cinzel-decorative-latin-700.woff2", "./fonts/cinzel-decorative-latin-900.woff2", "./fonts/cinzel-latin-400.woff2", "./fonts/cinzel-latin-600.woff2", "./fonts/cinzel-latin-700.woff2", "./fonts/eb-garamond-latin-400-italic.woff2", "./fonts/eb-garamond-latin-400.woff2", "./fonts/eb-garamond-latin-600.woff2", "./fonts/gfs-didot-greek-400.woff2", "./fonts/gfs-didot-latin-400.woff2", "./fonts/gfs-neohellenic-greek-400-italic.woff2", "./fonts/gfs-neohellenic-greek-400.woff2", "./fonts/gfs-neohellenic-greek-700.woff2", "./fonts/gfs-neohellenic-latin-400.woff2", "./fonts/uncial-antiqua-latin-400.woff2", "./icons/icon-192-maskable.png", "./icons/icon-192.png", "./icons/icon-512-maskable.png", "./icons/icon-512.png", "./index.html", "./manifest.webmanifest", "./music.json", "./narrative.json", "./routes.json", "./transition-spotlight.json", "./voice-scripts.json", "./narration-sync.json", "./poi.json", "./map-style-roman.json", "./artifacts.json", "./voice-timings.json", "./artifacts/CREDITS.md", "./music/CREDITS.md"];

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

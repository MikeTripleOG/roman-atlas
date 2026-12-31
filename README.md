# Roma: The Roman Atlas

An interactive, installable web atlas of Rome from the legendary founding in 753 BC to the fall of Constantinople in AD 1453. Open it in a browser, or add it to your phone's home screen as an app. It also works offline after the first visit.

Coastline data comes from [Natural Earth](https://www.naturalearthdata.com/), which is in the public domain.

The narration uses a synthetic voice intended for personal use.

History sources, reliability notes, and modern scholarship are listed in the app's Sources & Notes screen.

## Open it

Serve this folder over HTTP (GitHub Pages is fine, including a `/roman-atlas/` subpath). All paths are relative.

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080/`. Use **Begin** on the title screen (that click also starts the title voice). The first load caches the page, data and audio; later visits work offline.

Add it to the home screen from the browser for the standalone PWA.

## Data files

The engine fetches these next to `index.html`. Coastlines and border keyframes live in `coast.json` and `borders.json`.

### `arrivals.json`

Camera-arrival flights, cued from narration or called directly.

```json
{
  "arrivals": [
    {
      "id": "rome-357",
      "year": 357,
      "title": "Arrival in Rome, AD 357",
      "quote": "…",
      "source": "Ammianus Marcellinus, Res Gestae 16.10.15",
      "lettering": "roman-capitals",
      "palette": { "gold": "#d4b15a", "marble": "#d5c4a1", "bronze": "#8a6918" },
      "focus": { "lat": 41.8955, "lon": 12.4857, "zoom": 140 },
      "pullback": "mediterranean",
      "route": [
        { "lat": 42.414, "lon": 12.468, "zoom": 55, "label": "Ocriculum" },
        { "lat": 41.9354, "lon": 12.4669, "zoom": 90, "label": "Milvian Bridge" },
        { "lat": 41.9061, "lon": 12.4764, "zoom": 120, "label": "Mausoleum of Augustus" },
        { "lat": 41.9116, "lon": 12.4760, "zoom": 125, "label": "Porta Flaminia", "cue_event": "walls_reveal" },
        { "lat": 41.8955, "lon": 12.4857, "zoom": 150, "label": "Trajan's Forum", "cue_event": "trajans_forum_reveal" }
      ]
    }
  ]
}
```

- `lettering`: `roman-capitals` (gilded bronze / marble) or `byzantine-greek` (mosaic gold on deep blue/purple).
- `pullback`: `mediterranean` (Rome: ease back to a wide view) or `settle` (Constantinople: stay on the focus).
- `route[]` may include `cue_event`. When `RomeAtlas.cue(name)` runs, or a `voice-scripts.json` cue whose `event` / `cue_event` matches that name hits its `seconds` during playback, the camera eases to that waypoint and shows its label.
- Sight-specific cue names live **only** in this file (for example `trajans_forum_reveal`, `walls_reveal`). The engine does not hard-wire them.
- Generic built-in cues: `rome_reveal` (city bloom), `title_roma_rise` (the carved ROMA title rises), `begin_timeline` (end the arrival and start era 1).
- If cues never arrive, the flight plays on a 6–10 s timer.
- Call `RomeAtlas.playArrival(id)` or `RomeAtlas.loadArrivals(obj)`.

A second built-in default is `constantinople-987` (Bosporus / Golden Horn / Hagia Sophia, Russian Primary Chronicle caption).

### `era-styles.json`

Per-era look. When present, it overrides the built-in palettes, fonts and motifs. Unknown fields are ignored.

```json
{
  "eras": {
    "republic": {
      "palette": { "accent": "#9b1c1c", "gold": "#b08a40", "deep": "#3a1010" },
      "materials": "cinnabar and bronze",
      "fonts": "roman-capitals",
      "motifs": ["laurel"],
      "backdrop": null,
      "battle_icons": {}
    },
    "principate": {
      "palette": { "accent": "#66023C", "gold": "#D4AF37" },
      "materials": "Tyrian purple and gold leaf",
      "fonts": "roman-capitals",
      "motifs": ["laurel", "aquila"]
    },
    "tetrarchy-constantine": {
      "materials": "porphyry and gold"
    },
    "late-byzantine": {
      "materials": "mosaic gold",
      "fonts": "byzantine-greek",
      "motifs": ["cross", "double-eagle"]
    }
  },
  "anachronisms": [
    { "motif": "double-headed eagle", "not_before": 1301 },
    { "motif": "chi-rho", "not_before": 312 },
    { "motif": "labarum", "not_before": 312 },
    { "motif": "horned helmets", "never": true },
    { "motif": "stirrups", "not_before": 550 }
  ]
}
```

`fonts` / `lettering`: `roman-capitals` or `byzantine-greek`. Era keys should match `narrative.json` era ids when you have them (`republic`, `principate`, `tetrarchy-constantine`, and so on).

Load with `RomeAtlas.loadEraStyles(obj)`. Built-in motifs follow the anachronisms list: no double-headed eagle before late Byzantine, no Chi-Rho or labarum before 312, no horned helmets, no stirrups before the 6th century.

### Other files

`narrative.json` (eras, facts, spotlight title/intro), `transition-spotlight.json` (spotlight events), `battles.json`, `battle-tactics.json`, `routes.json`, `voice-scripts.json` (including `title_card` with `audio`, `duration_seconds`, and cues with `seconds`), `coast.json`, `borders.json`.

### `narration-manifest.json`

Drop-in narration pack. Replace clip audio, scripts, cues, durations and word timings here; the atlas reads this file at startup. `voice-scripts.json`, `narration-sync.json` and `voice-timings.json` remain as fallbacks so the current recordings keep working.

```json
{
  "version": 1,
  "clips": [
    {
      "id": "era:kingdom",
      "kind": "era",
      "era": "kingdom",
      "place": null,
      "year": null,
      "title": "The Kingdom",
      "audio": "audio/era_kingdom.mp3",
      "duration": 34.56,
      "script": "…",
      "cues": [{ "line": "Romulus struck him dead", "event": "founding_rome_appears", "seconds": 7.68 }],
      "words": [{ "t": 0.12, "w": "The" }]
    }
  ]
}
```

- `kind`: `title`, `era`, `battle`, `spotlight`, `arrival`, `latin`, or `poi`.
- `era` / `place` / `year` locate the clip. POI clips use ids such as `poi:rome:principate`.
- `words` drives live captions. If it is omitted, the atlas looks up `voice-timings.json`.

## Controls

- The title emblem shows for about a second. Any tap skips it. Returning visitors go straight to the map.
- The bottom sheet holds the year scrubber, era chips, legend, chapters, search and settings.
- The mini-player has play/pause, ±10s, a clip scrubber, speed, and captions.
- **Next** / **Back** walk era starts and spotlight beats. Battles play only when you tap a pin.
- Mute and Replay control voice. The 1453 close screen offers **Restart**.

Borders are approximate.

## API (iframe)

`RomeAtlas.setYear`, `.play`, `.pause`, `.next`, `.back`, `.playBattle`, `.playArrival`, `.cue`, `.loadArrivals`, `.loadEraStyles`, `.loadNarrative`, `.setOptions`, `.restart`. Messages use the `rome-atlas/` prefix, for example `{type:'rome-atlas/cue', event:'rome_reveal'}`.

## Cue-to-monument matching

Cue matching: a voice cue's `monument` field is matched first to the exact `monuments[].name` in arrivals.json (for example `"Forum of Trajan"`). If that is missing, the engine falls back to waypoint `cue_event` / the cue's `event` name, then to a nearest sensible framing so the camera never fails silently.

## Fonts (SIL Open Font License 1.1)

The PWA self-hosts these OFL faces in `fonts/` and loads them with relative `@font-face` rules (also precached by `sw.js`):

- Cinzel and Cinzel Decorative (The Cinzel Project Authors)
- Cardo (David Perry), with EB Garamond as a fallback
- GFS Didot and GFS Neohellenic (Greek Font Society)
- Uncial Antiqua

See `fonts/NOTICE.txt` and the `fonts/OFL-*.txt` files for the full license. The standalone `map-engine.html` may also load the same families from Google Fonts, with Palatino / Georgia / Times as system-serif fallbacks.

Cinzel Decorative is used only for the title word ROMA. Greek is set in GFS Didot (display) and GFS Neohellenic (body), never in Cinzel or Uncial Antiqua. Uncial Antiqua is only used for short Latin lines from Constantine (AD 312) onward.

## Era styles

`era-styles.json` (version 1.0, 12 narrative era ids, no `split` / `empire` stubs) is the single style source. The engine loads `fetch('era-styles.json')`, then the inline `#era-styles` block, then built-in fallbacks that follow the same file. `RomeAtlas.loadEraStyles(obj)` applies an object at runtime. Unknown fields are ignored.

Palette swatches use the file's `primary` / `secondary` / `accent` / `background` / `text` hexes (objects with a `hex` field are fine). The Principate Tyrian purple is `#66023C`. Each era's `map_treatment.parchment_tint` and `border_glow` tint the map. `typography` selects the house faces above. `global.title_screen`, `global.epigraph`, and `global.closing_card` describe the bookends.

### Motif gates (checked)

- Double-headed eagle and tetragrammatic (four-beta) cross: year **>= 1301** only (not 1204).
- Chi-Rho / labarum: year **>= 312** only.
- Stirrups: year **>= 600** only.
- No lorica segmentata in the Republic or after ~250; no horned helmets; no straight-arm salute.
- No Varangians before 988.
- The 1453 close screen uses a Palaiologan double-headed eagle and a four-beta cross, **not** the single legionary aquila. The title screen keeps the single aquila (no double-headed eagle, no Chi-Rho).
- Any she-wolf (`she_wolf_reveal`, founding-legend motif) is the Republican coin type (ROMANO didrachm style), not the Capitoline bronze.

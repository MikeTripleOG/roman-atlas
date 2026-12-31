/* Rome Atlas map engine — self-contained. Borders are approximate. */
(function () {
  "use strict";

  const YEAR_MIN = -753, YEAR_MAX = 1453;
  const BASE_YPS = { 1: 30, 2: 60, 5: 150, 10: 300 };
  const FAST_SCRUB = 10;
  const LON_MIN = -12, LON_MAX = 50, LAT_MIN = 20, LAT_MAX = 58;

  const $ = (s, r) => (r || document).querySelector(s);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

  function yearToIndex(y) {
    y = y | 0;
    if (y === 0) y = 1;
    return y < 0 ? y - YEAR_MIN : (y - 1) + 753;
  }
  function indexToYear(i) {
    i = i | 0;
    if (i < 753) return YEAR_MIN + i;
    return i - 753 + 1;
  }
  const INDEX_MAX = yearToIndex(YEAR_MAX);
  function yearDist(a, b) { return yearToIndex(b) - yearToIndex(a); }
  function addYears(y, dy) { return indexToYear(clamp(yearToIndex(y) + dy, 0, INDEX_MAX)); }
  function formatYear(y) {
    y = y | 0;
    if (y === 0) y = 1;
    return y < 0 ? Math.abs(y) + " BC" : "AD " + y;
  }
  function parseYear(v) {
    if (v == null || v === "") return null;
    if (typeof v === "number" && isFinite(v)) return v === 0 ? 1 : v | 0;
    const s = String(v).trim();
    const n = parseInt(s.replace(/[^\d-]/g, ""), 10);
    if (!isFinite(n)) return null;
    if (/bc/i.test(s) && n > 0) return -n;
    return n === 0 ? 1 : n;
  }

  function inView(lon, lat) {
    return lon >= -20 && lon <= 60 && lat >= 15 && lat <= 65;
  }
  function readCoords(o, preferLatFirst) {
    if (o == null) return null;
    if (Array.isArray(o) && o.length >= 2 && typeof o[0] === "number") {
      return pairToLonLat(+o[0], +o[1], preferLatFirst !== false);
    }
    const lat = num(o.lat != null ? o.lat : o.latitude);
    const lon = num(o.lon != null ? o.lon : (o.lng != null ? o.lng : o.longitude));
    if (lat != null && lon != null) return { lon, lat };
    const c = o.coords || o.coordinates || o.position || o.ll;
    if (Array.isArray(c) && c.length >= 2) {
      const latFirst = preferLatFirst !== false && !o.lonlat && !o.geojson;
      return pairToLonLat(+c[0], +c[1], latFirst);
    }
    if (o.geometry && o.geometry.coordinates) {
      const g = o.geometry.coordinates;
      if (Array.isArray(g) && typeof g[0] === "number") return pairToLonLat(+g[0], +g[1], false);
    }
    return null;
  }
  function pairToLonLat(a, b, latFirst) {
    const t1 = latFirst ? { lat: a, lon: b } : { lon: a, lat: b };
    const t2 = latFirst ? { lon: a, lat: b } : { lat: a, lon: b };
    if (inView(t1.lon, t1.lat)) return t1;
    if (inView(t2.lon, t2.lat)) return t2;
    return t1;
  }
  function num(v) {
    if (v == null || v === "") return null;
    const n = typeof v === "number" ? v : parseFloat(v);
    return isFinite(n) ? n : null;
  }
  function firstNum(s) {
    if (s == null) return null;
    if (typeof s === "number") return s;
    const m = String(s).replace(/,/g, "").match(/(\d+(?:\.\d+)?)\s*(k|m|thousand|million)?/i);
    if (!m) return null;
    let n = parseFloat(m[1]);
    const u = (m[2] || "").toLowerCase();
    if (u === "k" || u === "thousand") n *= 1000;
    if (u === "m" || u === "million") n *= 1e6;
    return n;
  }

  const DEFAULT_ERAS = [
    { id: "kingdom", name: "The Kingdom", start: -753, end: -509, text: "From the traditional founding of Rome to the expulsion of the kings." },
    { id: "republic", name: "The Republic", start: -509, end: -27, text: "Rome is ruled by the Senate and annual magistrates, and comes to dominate the Mediterranean." },
    { id: "empire", name: "The Empire", start: -27, end: 395, text: "The Principate and Dominate: one imperial state from Augustus to the death of Theodosius I." },
    { id: "split", name: "The Divided Empire", start: 395, end: 476, text: "West and East are ruled as separate courts after 395. The Western court falls in 476." },
    { id: "byzantine", name: "The Eastern Empire", start: 476, end: 1453, text: "The Eastern Roman — Byzantine — state continues until the fall of Constantinople." }
  ];
  const MOMENTS = [
    { year: 395, id: "the-split", name: "The Split", text: "On the death of Theodosius I the empire is divided between his sons, Arcadius in the East and Honorius in the West." },
    { year: 476, id: "western-fall", name: "The Western Fall", text: "Odoacer deposes Romulus Augustulus. The Western imperial court ends; the East remains." },
    { year: 1453, id: "eastern-fall", name: "The Eastern Fall", text: "Constantinople falls to the Ottomans. The Roman state, in its last eastern form, comes to an end." }
  ];

  const SAMPLE_SPOTLIGHT = {
    id: "caesar-augustus",
    name: "From Republic to Empire",
    startYear: -60,
    endYear: 14,
    sample: true,
    theme: "late-republic",
    beats: [
      { year: -60, lat: 41.89, lon: 12.48, label: "The First Triumvirate", text: "Caesar, Pompey and Crassus strike a private pact that will unwind the Republic." },
      { year: -58, lat: 45.75, lon: 4.85, label: "Caesar in Gaul", text: "Caesar takes up his Gallic command." },
      { year: -52, lat: 47.54, lon: 4.47, label: "Alesia", text: "Vercingetorix surrenders after the siege of Alesia. Gaul is effectively won." },
      { year: -49, lat: 44.10, lon: 12.51, label: "The Rubicon", text: "Caesar leads a legion across the Rubicon and civil war begins." },
      { year: -48, lat: 39.30, lon: 22.20, label: "Pharsalus", text: "Caesar defeats Pompey in Thessaly. Pompey flees to Egypt and is killed." },
      { year: -44, lat: 41.89, lon: 12.48, label: "The Ides of March", text: "Caesar is assassinated in Rome." },
      { year: -43, lat: 41.89, lon: 12.48, label: "The Second Triumvirate", text: "Octavian, Antony and Lepidus are granted extraordinary powers." },
      { year: -42, lat: 41.00, lon: 24.28, label: "Philippi", text: "The triumvirs defeat Brutus and Cassius in Macedonia." },
      { year: -31, lat: 38.94, lon: 20.77, label: "Actium", text: "Octavian defeats Antony and Cleopatra at sea off Actium." },
      { year: -27, lat: 41.89, lon: 12.48, label: "Augustus", text: "The Senate grants Octavian the title Augustus. The Principate begins." },
      { year: -2, lat: 41.89, lon: 12.48, label: "Pater Patriae", text: "Augustus is honoured as Father of the Fatherland." },
      { year: 14, lat: 41.27, lon: 14.05, label: "Death of Augustus", text: "Augustus dies at Nola. Tiberius succeeds him." }
    ]
  };

  const SAMPLE_FACTS = [
    { year: -753, lat: 41.89, lon: 12.48, type: "founding", text: "Traditional date for the founding of Rome by Romulus." },
    { year: -509, lat: 41.89, lon: 12.48, type: "politics", text: "The kings are expelled; the Republic begins." },
    { year: -264, lat: 38.10, lon: 13.40, type: "war", text: "The First Punic War begins in Sicily." },
    { year: -146, lat: 36.85, lon: 10.32, type: "war", text: "Carthage is destroyed. Corinth falls the same year." },
    { year: -27, lat: 41.89, lon: 12.48, type: "politics", text: "Octavian becomes Augustus." },
    { year: 117, lat: 32.00, lon: 44.40, type: "politics", text: "Death of Trajan, at the empire's greatest territorial extent." },
    { year: 330, lat: 41.01, lon: 28.98, type: "politics", text: "Constantine dedicates Constantinople as a new imperial capital." },
    { year: 395, lat: 41.01, lon: 28.98, type: "politics", text: "Death of Theodosius I and the lasting split of the courts." },
    { year: 476, lat: 44.42, lon: 12.20, type: "politics", text: "The Western imperial court ends at Ravenna." },
    { year: 1453, lat: 41.01, lon: 28.98, type: "war", text: "Constantinople falls." }
  ].map((f) => Object.assign({ sample: true }, f));

  const SAMPLE_BATTLES = [
    { id: "allia", year: -390, name: "Allia", lat: 42.05, lon: 12.52, outcome: "defeat", commanders: "Q. Sulpicius vs. Brennus", forces: "unknown", story: "A Gallic host routs the Romans on the Allia and goes on to sack Rome.", era: "early-republic", narrated_beat: false, sample: true },
    { id: "cannae", year: -216, name: "Cannae", lat: 41.30, lon: 16.15, outcome: "defeat", commanders: "L. Aemilius Paullus & C. Terentius Varro vs. Hannibal", forces: "Romans c. 80,000; Carthaginians c. 50,000", losses: "Roman losses catastrophic; perhaps 50–70,000", uncertainty: "Ancient casualty figures are disputed and likely inflated.", story: "Hannibal encircles and destroys the largest army Rome had yet fielded.", era: "mediterranean-expansion", narrated_beat: true, sample: true },
    { id: "zama", year: -202, name: "Zama", lat: 36.30, lon: 9.45, outcome: "victory", commanders: "Scipio Africanus vs. Hannibal", forces: "Each side perhaps 30–40,000", story: "Scipio defeats Hannibal in Africa and the Second Punic War ends.", era: "mediterranean-expansion", narrated_beat: true, sample: true },
    { id: "alesia", year: -52, name: "Alesia", lat: 47.54, lon: 4.47, outcome: "victory", commanders: "Julius Caesar vs. Vercingetorix", forces: "Romans c. 50–70,000; Gauls a large relief army (ancient figures inflated)", story: "A double ring of siege-works holds. Vercingetorix surrenders.", era: "late-republic", narrated_beat: true, sample: true },
    { id: "actium", year: -31, name: "Actium", lat: 38.94, lon: 20.77, outcome: "victory", commanders: "Octavian & Agrippa vs. Antony & Cleopatra", forces: "Hundreds of ships on each side; numbers vary by source", story: "The naval victory leaves Octavian master of the Roman world.", era: "late-republic", narrated_beat: true, sample: true },
    { id: "teutoburg", year: 9, name: "Teutoburg Forest", lat: 52.41, lon: 8.13, outcome: "defeat", commanders: "P. Quinctilius Varus vs. Arminius", forces: "Three Roman legions and auxiliaries", story: "Three legions are destroyed in the German interior. The Rhine becomes the practical frontier.", era: "principate", narrated_beat: true, sample: true },
    { id: "adrianople", year: 378, name: "Adrianople", lat: 41.68, lon: 26.56, outcome: "defeat", commanders: "Valens vs. Fritigern", forces: "Romans perhaps 15–30,000; Gothic numbers uncertain", story: "The Eastern field army is broken and Valens is killed.", era: "empire", narrated_beat: true, sample: true },
    { id: "yarmouk", year: 636, name: "Yarmouk", lat: 32.81, lon: 35.95, outcome: "defeat", commanders: "Heraclius' generals vs. Khalid ibn al-Walid", forces: "Figures highly uncertain on both sides", uncertainty: "Medieval numbers are not reliable.", story: "The loss of Syria follows this defeat by the Rashidun army.", era: "middle-byzantine", narrated_beat: true, sample: true },
    { id: "manzikert", year: 1071, name: "Manzikert", lat: 39.15, lon: 42.53, outcome: "defeat", commanders: "Romanos IV vs. Alp Arslan", forces: "Uncertain; both armies large for the period", story: "The emperor is captured. Anatolia is opened to Turkish settlement.", era: "middle-byzantine", narrated_beat: true, sample: true },
    { id: "constantinople-1453", year: 1453, name: "Fall of Constantinople", lat: 41.01, lon: 28.98, outcome: "defeat", commanders: "Constantine XI vs. Mehmed II", forces: "Defenders a few thousand; Ottomans far more numerous", story: "After a 53-day siege the city falls. The Eastern Roman state ends.", era: "late-byzantine", narrated_beat: true, sample: true }
  ];

  const SAMPLE_ROUTES = [
    {
      id: "hannibal-italy", name: "Hannibal's march into Italy (sample)", sample: true, color: "#d4b15a",
      waypoints: [
        { lon: 10.32, lat: 36.85, label: "Carthage", disputed: false },
        { lon: -0.02, lat: 39.47, label: "Saguntum area", disputed: false },
        { lon: 0.85, lat: 41.12, label: "Ebro", disputed: false },
        { lon: 5.9, lat: 45.1, label: "Alpine crossing", disputed: true },
        { lon: 7.7, lat: 44.9, label: "Taurini", disputed: true },
        { lon: 8.9, lat: 45.1, label: "Trebia", disputed: false },
        { lon: 11.4, lat: 43.2, label: "Arno marshes", disputed: false },
        { lon: 12.2, lat: 43.1, label: "Lake Trasimene", disputed: false },
        { lon: 16.15, lat: 41.30, label: "Cannae", disputed: false }
      ]
    }
  ];

  const SAMPLE_TACTICS = [
    {
      id: "cannae", year: -216, name: "Cannae",
      phases: [
        { t: 0.0, label: "Deployment", cue_event: "phase_1", units: [
          { side: "roman", name: "Roman infantry", lat: 41.32, lon: 16.14, to: [41.305, 16.15], action: "march" },
          { side: "roman", name: "Roman cavalry", lat: 41.325, lon: 16.12, to: [41.31, 16.13], action: "hold" },
          { side: "enemy", name: "Carthaginian centre", lat: 41.29, lon: 16.16, to: [41.295, 16.155], action: "hold" },
          { side: "enemy", name: "African infantry", lat: 41.29, lon: 16.13, to: [41.295, 16.14], action: "hold" },
          { side: "enemy", name: "African infantry", lat: 41.29, lon: 16.18, to: [41.295, 16.17], action: "hold" },
          { side: "enemy", name: "Cavalry", lat: 41.288, lon: 16.12, to: [41.30, 16.125], action: "hold" }
        ]},
        { t: 1.6, label: "The centre gives way", cue_event: "phase_center_retreat", units: [
          { side: "roman", name: "Roman infantry", lat: 41.305, lon: 16.15, to: [41.292, 16.158], action: "charge" },
          { side: "enemy", name: "Carthaginian centre", lat: 41.295, lon: 16.155, to: [41.286, 16.16], action: "retreat" }
        ]},
        { t: 3.2, label: "Encirclement", cue_event: "phase_encirclement", units: [
          { side: "enemy", name: "African infantry", lat: 41.295, lon: 16.14, to: [41.30, 16.15], action: "charge" },
          { side: "enemy", name: "African infantry", lat: 41.295, lon: 16.17, to: [41.30, 16.16], action: "charge" }
        ]},
        { t: 4.6, label: "The rear is shut", cue_event: "phase_cavalry_rear", units: [
          { side: "enemy", name: "Cavalry", lat: 41.30, lon: 16.125, to: [41.31, 16.15], action: "charge" },
          { side: "roman", name: "Roman infantry", lat: 41.292, lon: 16.158, to: [41.292, 16.158], action: "hold" }
        ]}
      ]
    }
  ];

  function sampleNarrative() {
    return {
      sample: true,
      eras: DEFAULT_ERAS,
      facts: SAMPLE_FACTS,
      spotlights: [SAMPLE_SPOTLIGHT]
    };
  }

  /* ---------- normalisation ---------- */
  function asArray(x) {
    if (!x) return [];
    if (Array.isArray(x)) return x;
    if (typeof x === "object") return Object.keys(x).map((k) => {
      const v = x[k];
      if (v && typeof v === "object" && !Array.isArray(v)) return Object.assign({ id: v.id || k }, v);
      return v;
    });
    return [];
  }

  function normalizeEras(raw) {
    const list = asArray(raw).map((e, i) => {
      if (!e || typeof e !== "object") return null;
      const start = parseYear(e.start != null ? e.start : (e.startYear != null ? e.startYear : e.from));
      const end = parseYear(e.end != null ? e.end : (e.endYear != null ? e.endYear : e.to));
      return {
        id: e.id || e.key || ("era-" + i),
        name: e.name || e.title || e.label || "Era",
        start: start != null ? Math.max(start, YEAR_MIN) : YEAR_MIN,
        end: end != null ? end : YEAR_MAX,
        text: e.narration || e.text || e.summary || e.description || e.script || "",
        legendary: !!(e.legendary || e.legend)
      };
    }).filter(Boolean);
    list.sort((a, b) => yearToIndex(a.start) - yearToIndex(b.start));
    return list.length ? list : DEFAULT_ERAS.slice();
  }

  function normalizeFacts(raw) {
    return asArray(raw).map((f, i) => {
      if (!f || typeof f !== "object") return null;
      const year = parseYear(f.year != null ? f.year : f.date);
      const c = readCoords(f, true);
      if (year == null) return null;
      return {
        id: f.id || ("fact-" + i),
        year, lat: c ? c.lat : null, lon: c ? c.lon : null,
        type: f.type || f.kind || "event",
        text: f.text || f.summary || f.description || "",
        label: f.label || f.title || f.name || "",
        sample: !!f.sample
      };
    }).filter(Boolean);
  }

  function normalizeOutcome(s) {
    const t = String(s || "").toLowerCase();
    if (/vict|win|roman win|success/.test(t)) return "victory";
    if (/defeat|loss|roman defeat|lost/.test(t)) return "defeat";
    if (/inconc|draw|stalemate|undecided/.test(t)) return "inconclusive";
    return t || "inconclusive";
  }

  function normalizeBattles(raw) {
    const list = raw && raw.battles ? raw.battles : raw;
    return asArray(list).map((b, i) => {
      if (!b || typeof b !== "object") return null;
      const year = parseYear(b.year != null ? b.year : b.date);
      const c = readCoords(b, true);
      if (year == null) return null;
      const story = b.story || b.story_beat || b.storyBeat || b.beat || b.text || b.summary || "";
      return {
        id: String(b.id || b.key || b.name || ("battle-" + year + "-" + i)),
        year, lat: c ? c.lat : null, lon: c ? c.lon : null,
        name: b.name || b.title || b.label || "Battle",
        commanders: b.commanders || b.commanders_text || b.generals || "",
        forces: b.forces || b.strength || b.armies || "",
        losses: b.losses || b.casualties || "",
        uncertainty: b.uncertainty || b.notes || b.uncertainty_notes || "",
        outcome: (b.roman_result === "civil") ? "inconclusive" : normalizeOutcome(b.roman_result || b.outcome || b.result),
        story,
        era: b.era || b.era_key || b.eraKey || "",
        narrated_beat: !!(b.narrated_beat || b.narratedBeat || b.narrated),
        sample: !!b.sample,
        raw: b
      };
    }).filter(Boolean);
  }

  function normalizeRoutes(raw) {
    const list = raw && (raw.routes || raw.paths || raw.lines) ? (raw.routes || raw.paths || raw.lines) : raw;
    return asArray(list).map((r, i) => {
      if (!r || typeof r !== "object") return null;
      const wps = asArray(r.waypoints || r.points || r.stops || r.coords || r.coordinates);
      const waypoints = wps.map((w) => {
        if (Array.isArray(w)) {
          const c = pairToLonLat(+w[0], +w[1], false);
          return { lon: c.lon, lat: c.lat, disputed: false, label: "", year: null };
        }
        const c = readCoords(w, false) || readCoords(w, true);
        if (!c) return null;
        return {
          lon: c.lon, lat: c.lat,
          disputed: !!(w.disputed || w.uncertain || w.disputed_route),
          label: w.label || w.name || w.place || "",
          year: parseYear(w.year)
        };
      }).filter(Boolean);
      if (waypoints.length < 2) return null;
      return {
        id: r.id || r.name || ("route-" + i),
        name: r.name || r.title || r.label || "Route",
        color: r.color || r.stroke || "#d4b15a",
        waypoints,
        sample: !!r.sample
      };
    }).filter(Boolean);
  }

  function unitCoords(u) {
    const c = readCoords(u, true);
    let to = null;
    if (u.to) {
      if (Array.isArray(u.to)) to = pairToLonLat(+u.to[0], +u.to[1], true);
      else to = readCoords(u.to, true);
    } else if (u.to_lat != null) to = { lat: +u.to_lat, lon: +(u.to_lon != null ? u.to_lon : u.to_lng) };
    return { side: String(u.side || u.faction || "enemy").toLowerCase(), name: u.name || u.label || "", lat: c && c.lat, lon: c && c.lon, to, action: u.action || u.order || "march" };
  }

  function normalizeTactics(raw) {
    const list = raw && (raw.battles || raw.tactics) ? (raw.battles || raw.tactics) : raw;
    return asArray(list).map((t) => {
      if (!t || typeof t !== "object") return null;
      const phases = asArray(t.phases || t.timeline).map((p, i) => {
        const units = asArray(p.units || p.forces).map(unitCoords);
        return {
          t: num(p.t) != null ? num(p.t) : i,
          label: p.label || p.name || p.title || ("Phase " + (i + 1)),
          cue_event: p.cue_event || p.cueEvent || p.cue || p.event || ("phase_" + (i + 1)),
          units
        };
      }).sort((a, b) => a.t - b.t);
      return {
        id: String(t.id || t.name || t.battle || ""),
        year: parseYear(t.year),
        name: t.name || t.title || "",
        phases
      };
    }).filter((t) => t && t.phases.length);
  }

  function normalizeBeats(raw, fallbackId) {
    const arr = asArray(raw && raw.beats ? raw.beats : (raw && raw.steps ? raw.steps : raw));
    return arr.map((b, i) => {
      if (b == null) return null;
      let year, obj;
      if (typeof b !== "object") return null;
      year = parseYear(b.year != null ? b.year : b.date != null ? b.date : b.id);
      obj = b;
      const c = readCoords(obj, true);
      const quotes = asArray(obj.quotes || obj.quote && [obj.quote]).map((q) => {
        if (typeof q === "string") return { text: q, attribution: "", flag: "" };
        return {
          text: q.text || q.quote || q.body || "",
          attribution: q.attribution || q.source || q.author || "",
          flag: q.flag || q.attribution_flag || q.kind || (q.shakespearean ? "Shakespearean, not ancient" : "")
        };
      });
      const power = obj.power_holder || obj.powerHolder || obj["who holds power afterward"] || obj.who_holds_power_afterward || obj.power_after || obj.after || obj.successor || "";
      return {
        year,
        lat: c && c.lat, lon: c && c.lon,
        label: obj.label || obj.title || obj.name || obj.event || ("Beat " + (i + 1)),
        text: obj.text || obj.summary || obj.description || obj.event || obj.script || "",
        power_holder: power,
        quotes,
        sample: !!obj.sample
      };
    }).filter((b) => b && b.year != null);
  }

  function normalizeSpotlights(raw) {
    let list = raw;
    if (raw && (raw.spotlights || raw.items || raw.sequences)) list = raw.spotlights || raw.items || raw.sequences;
    if (raw && (raw.startYear != null || raw.start != null || raw.beats || raw.steps) && !Array.isArray(raw) && !raw.spotlights) list = [raw];
    return asArray(list).map((s, i) => {
      if (!s || typeof s !== "object") return null;
      const beats = normalizeBeats(s);
      const years = beats.map((b) => b.year);
      const start = parseYear(s.startYear != null ? s.startYear : (s.start != null ? s.start : s.from));
      const end = parseYear(s.endYear != null ? s.endYear : (s.end != null ? s.end : s.to));
      return {
        id: s.id || s.key || s.slug || ("spotlight-" + i),
        name: s.name || s.title || s.label || "Spotlight",
        startYear: start != null ? start : (years.length ? Math.min.apply(null, years) : YEAR_MIN),
        endYear: end != null ? end : (years.length ? Math.max.apply(null, years) : YEAR_MAX),
        theme: s.theme || s.era || "",
        beats,
        sample: !!s.sample,
        text: s.text || s.note || s.summary || ""
      };
    }).filter(Boolean);
  }

  function mergeSpotlights(a, b) {
    const out = (a || []).slice();
    (b || []).forEach((s) => {
      const ex = out.find((x) => x.id === s.id || (x.name === s.name && x.startYear === s.startYear));
      if (!ex) { out.push(s); return; }
      const seen = new Set(ex.beats.map((bt) => bt.year + "|" + (bt.label || "")));
      s.beats.forEach((bt) => {
        const k = bt.year + "|" + (bt.label || "");
        if (seen.has(k)) {
          const i = ex.beats.findIndex((q) => q.year === bt.year && (q.label || "") === (bt.label || ""));
          if (i >= 0) {
            if (!ex.beats[i].power_holder && bt.power_holder) ex.beats[i].power_holder = bt.power_holder;
            if ((!ex.beats[i].quotes || !ex.beats[i].quotes.length) && bt.quotes && bt.quotes.length) ex.beats[i].quotes = bt.quotes;
            if (bt.text && bt.text.length > (ex.beats[i].text || "").length) ex.beats[i].text = bt.text;
          }
        } else {
          ex.beats.push(bt);
          seen.add(k);
        }
      });
      ex.beats.sort((p, q) => yearToIndex(p.year) - yearToIndex(q.year));
      if (!ex.text && s.text) ex.text = s.text;
    });
    return out;
  }

  function parseForceSides(forces) {
    let roman = null, enemy = null;
    if (!forces) return { roman: 1, enemy: 1 };
    if (typeof forces === "object" && !Array.isArray(forces)) {
      roman = firstNum(forces.roman || forces.rome || forces.romans || forces.friendly || forces.our);
      enemy = firstNum(forces.enemy || forces.opponent || forces.foe || forces.other || forces.hostile);
    } else {
      const s = String(forces);
      const parts = s.split(/;|\/|\bvs\.?\b|\bagainst\b/i);
      if (parts.length >= 2) {
        roman = firstNum(parts[0]);
        enemy = firstNum(parts[1]);
      } else {
        const all = [];
        const re = /(\d[\d,]*)\s*(k|m|thousand|million)?/ig;
        let m;
        while ((m = re.exec(s.replace(/,/g, "")))) {
          let n = parseFloat(m[1]);
          const u = (m[2] || "").toLowerCase();
          if (u === "k" || u === "thousand") n *= 1000;
          if (u === "m" || u === "million") n *= 1e6;
          all.push(n);
        }
        if (all.length >= 2) { roman = all[0]; enemy = all[1]; }
        else if (all.length === 1) { roman = all[0]; enemy = all[0]; }
      }
    }
    if (!roman || roman <= 0) roman = 1;
    if (!enemy || enemy <= 0) enemy = 1;
    return { roman, enemy };
  }

  /* ---------- state ---------- */
  const state = {
    year: 14,
    playing: false,
    speed: 1,
    lastTs: 0,
    cam: { lon: 19, lat: 41, scale: 18 },
    camHome: { lon: 19, lat: 41, scale: 18 },
    pointers: new Map(),
    pinch: null,
    drag: null,
    narrative: sampleNarrative(),
    battles: SAMPLE_BATTLES.slice(),
    routes: SAMPLE_ROUTES.slice(),
    tactics: SAMPLE_TACTICS.slice(),
    usingSampleNarrative: true,
    usingSampleBattles: true,
    usingSampleRoutes: true,
    showBattles: true,
    showRoutes: true,
    autoBattles: true,
    reduced: false,
    battleAnim: null,
    battleSeq: null,
    lastFired: { facts: new Set(), battles: new Set(), beats: new Set(), moments: new Set(), eras: null },
    card: null,
    banner: null,
    bannerUntil: 0,
    skippedBattle: false,
    w: 800, h: 600,
    useSampleFlag: true
  };

  const canvas = $("#map");
  const ctx = canvas.getContext("2d");
  let COAST = { polys: [] };
  let KEYFRAMES = [];

  function fitCam() {
    const pad = 0.08;
    const lonSpan = (LON_MAX - LON_MIN) * (1 + pad);
    const latSpan = (LAT_MAX - LAT_MIN) * (1 + pad);
    const scale = Math.min(state.w / lonSpan, state.h / latSpan);
    state.camHome = { lon: (LON_MIN + LON_MAX) / 2, lat: (LAT_MIN + LAT_MAX) / 2, scale };
    if (!state.battleAnim) state.cam = { lon: state.camHome.lon, lat: state.camHome.lat, scale: state.camHome.scale };
  }

  function toScreen(lon, lat) {
    const { lon: cl, lat: ct, scale } = state.cam;
    return [state.w / 2 + (lon - cl) * scale, state.h / 2 - (lat - ct) * scale];
  }
  function toLonLat(x, y) {
    const { lon: cl, lat: ct, scale } = state.cam;
    return [cl + (x - state.w / 2) / scale, ct - (y - state.h / 2) / scale];
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    state.w = canvas.clientWidth || window.innerWidth;
    state.h = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.round(state.w * dpr);
    canvas.height = Math.round(state.h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fitCam();
    draw();
  }

  /* ---------- geometry ---------- */
  function ringLen(pts) {
    let l = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      l += Math.hypot(b[0] - a[0], b[1] - a[1]);
    }
    return l;
  }
  function startWest(pts) {
    let best = 0, bestA = Infinity;
    let cx = 0, cy = 0;
    pts.forEach((p) => { cx += p[0]; cy += p[1]; });
    cx /= pts.length; cy /= pts.length;
    pts.forEach((p, i) => {
      const a = Math.atan2(p[1] - cy, p[0] - cx);
      if (a < bestA) { bestA = a; best = i; }
    });
    return pts.slice(best).concat(pts.slice(0, best));
  }
  function resample(pts, n) {
    if (!pts || pts.length < 2) return pts ? pts.slice() : [];
    const src = startWest(pts);
    const total = ringLen(src) || 1;
    const out = [];
    const step = total / n;
    let acc = 0, i = 0;
    out.push([src[0][0], src[0][1]]);
    for (let k = 1; k < n; k++) {
      const target = k * step;
      while (i < src.length) {
        const a = src[i], b = src[(i + 1) % src.length];
        const seg = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-9;
        if (acc + seg >= target) {
          const t = (target - acc) / seg;
          out.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t)]);
          break;
        }
        acc += seg; i++;
      }
    }
    return out;
  }
  function lerpRing(a, b, t) {
    const n = Math.max(24, Math.max(a.length, b.length));
    const A = resample(a, n), B = resample(b, n);
    const out = [];
    for (let i = 0; i < n; i++) out.push([lerp(A[i][0], B[i][0], t), lerp(A[i][1], B[i][1], t)]);
    return out;
  }

  function yearT(y, y0, y1) {
    const d = yearDist(y0, y1);
    if (d === 0) return 0;
    return clamp(yearDist(y0, y) / d, 0, 1);
  }

  function regionsAt(year) {
    const kfs = KEYFRAMES;
    if (!kfs.length) return [];
    if (year <= kfs[0].year) return cloneRegions(kfs[0].regions, 1);
    if (year >= kfs[kfs.length - 1].year) return cloneRegions(kfs[kfs.length - 1].regions, 1);
    let i = 0;
    while (i + 1 < kfs.length && kfs[i + 1].year < year) i++;
    const A = kfs[i], B = kfs[i + 1];
    const t = ease(yearT(year, A.year, B.year));
    const idsA = new Set(A.regions.map((r) => r.id));
    const idsB = new Set(B.regions.map((r) => r.id));
    const same = idsA.size === idsB.size && A.regions.every((r) => idsB.has(r.id));
    const out = [];
    if (same) {
      A.regions.forEach((ra) => {
        const rb = B.regions.find((r) => r.id === ra.id);
        out.push(morphRegion(ra, rb, t));
      });
    } else {
      A.regions.forEach((ra) => {
        const rb = B.regions.find((r) => r.id === ra.id);
        if (rb) out.push(morphRegion(ra, rb, t));
        else out.push(cloneOne(ra, 1 - t));
      });
      B.regions.forEach((rb) => {
        if (!idsA.has(rb.id)) out.push(cloneOne(rb, t));
      });
    }
    return out;
  }
  function cloneRegions(regs, alpha) { return regs.map((r) => cloneOne(r, alpha)); }
  function cloneOne(r, alpha) {
    return { id: r.id, name: r.name, color: r.color, nonRoman: !!r.nonRoman, alpha, rings: r.rings.map((g) => g.map((p) => [p[0], p[1]])) };
  }
  function morphRegion(a, b, t) {
    const ringsA = a.rings, ringsB = b.rings;
    const n = Math.max(ringsA.length, ringsB.length);
    const rings = [];
    for (let i = 0; i < n; i++) {
      const ra = ringsA[Math.min(i, ringsA.length - 1)];
      const rb = ringsB[Math.min(i, ringsB.length - 1)];
      if (i >= ringsA.length) { const cx = rb.reduce((a, p) => a + p[0], 0) / rb.length, cy = rb.reduce((a, p) => a + p[1], 0) / rb.length; rings.push(resample(rb, Math.max(24, rb.length)).map((p) => [cx + (p[0] - cx) * t, cy + (p[1] - cy) * t])); }
      else if (i >= ringsB.length) rings.push(resample(ra, Math.max(24, ra.length)));
      else rings.push(lerpRing(ra, rb, t));
    }
    return {
      id: a.id, name: t < 0.5 ? a.name : b.name,
      color: mixHex(a.color, b.color, t),
      nonRoman: t < 0.5 ? !!a.nonRoman : !!b.nonRoman,
      alpha: 1, rings
    };
  }
  function mixHex(ca, cb, t) {
    const pa = hexRgb(ca), pb = hexRgb(cb);
    const r = Math.round(lerp(pa[0], pb[0], t));
    const g = Math.round(lerp(pa[1], pb[1], t));
    const b = Math.round(lerp(pa[2], pb[2], t));
    return "rgb(" + r + "," + g + "," + b + ")";
  }
  function hexRgb(h) {
    if (!h) return [150, 50, 50];
    if (h[0] === "#" && h.length === 7) return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
    const m = String(h).match(/(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
    return m ? [+m[1], +m[2], +m[3]] : [150, 50, 50];
  }

  function themeForYear(y) {
    if (y < -509) return { id: "kingdom", accent: "#c9843a", sea: "#1a1d24", land: "#d6c4a0" };
    if (y < -27) return { id: "republic", accent: "#c43c2e", sea: "#1a2230", land: "#d5c4a1" };
    if (y < 395) return { id: "empire", accent: "#c9a44a", sea: "#161822", land: "#d7c6a6" };
    if (y < 476) return { id: "split", accent: "#d4b15a", sea: "#141820", land: "#d2c2a0" };
    if (y < 1453) return { id: "byzantine", accent: "#b892e0", sea: "#14121c", land: "#d3c3a4" };
    return { id: "fall", accent: "#e6c98a", sea: "#100e12", land: "#c8b79a" };
  }

  /* ---------- draw ---------- */
  function pathRing(ring, close) {
    if (!ring || !ring.length) return;
    const p0 = toScreen(ring[0][0], ring[0][1]);
    ctx.moveTo(p0[0], p0[1]);
    for (let i = 1; i < ring.length; i++) {
      const p = toScreen(ring[i][0], ring[i][1]);
      ctx.lineTo(p[0], p[1]);
    }
    if (close !== false) ctx.closePath();
  }

  function draw() {
    const w = state.w, h = state.h;
    const th = themeForYear(state.year);
    if (typeof artMapOn === "function" && artMapOn()) {
      artDrawBase(th);
      if (state.showBattles) drawBattlePins();
      drawFactPins();
      drawSpotlightMarkers();
      if (state.battleAnim) drawBattleAnim(state.battleAnim);
      return;
    }
    const sea = th.sea;
    ctx.fillStyle = sea;
    ctx.fillRect(0, 0, w, h);

    // faint grid
    ctx.save();
    ctx.strokeStyle = "rgba(200,180,140,0.06)";
    ctx.lineWidth = 1;
    for (let lon = -10; lon <= 50; lon += 10) {
      const a = toScreen(lon, LAT_MIN), b = toScreen(lon, LAT_MAX);
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }
    for (let lat = 20; lat <= 58; lat += 10) {
      const a = toScreen(LON_MIN, lat), b = toScreen(LON_MAX, lat);
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }
    ctx.restore();

    // land
    ctx.beginPath();
    COAST.polys.forEach((p) => {
      pathRing(p.e, true);
      (p.h || []).forEach((hole) => pathRing(hole, true));
    });
    ctx.fillStyle = th.land;
    ctx.fill("evenodd");
    ctx.strokeStyle = "rgba(90,70,50,0.55)";
    ctx.lineWidth = 1;
    ctx.stroke();

    // territories
    const regs = regionsAt(state.year);
    regs.forEach((r) => {
      ctx.save();
      ctx.globalAlpha = (r.alpha == null ? 1 : r.alpha) * 0.52;
      ctx.beginPath();
      r.rings.forEach((ring) => pathRing(ring, true));
      ctx.fillStyle = r.color;
      ctx.fill();
      if (r.nonRoman) {
        ctx.globalAlpha = (r.alpha == null ? 1 : r.alpha) * 0.28;
        const [x0, y0] = toScreen(r.rings[0][0][0], r.rings[0][0][1]);
        const pat = hatchPattern(r.color);
        if (pat) { ctx.fillStyle = pat; ctx.fill(); }
      }
      ctx.restore();
      ctx.save();
      ctx.globalAlpha = r.alpha == null ? 1 : r.alpha;
      ctx.beginPath();
      r.rings.forEach((ring) => pathRing(ring, true));
      ctx.strokeStyle = r.nonRoman ? "rgba(200,200,200,0.8)" : r.color;
      ctx.lineWidth = r.id === "east" && state.year >= 1450 ? 2.4 : 1.6;
      ctx.stroke();
      ctx.restore();
    });

    // tiny Constantinople halo in 1453 so the last enclave is visible
    if (state.year >= 1400) {
      const p = toScreen(28.98, 41.01);
      const glow = ctx.createRadialGradient(p[0], p[1], 2, p[0], p[1], 18);
      glow.addColorStop(0, "rgba(200,160,80,0.85)");
      glow.addColorStop(1, "rgba(200,160,80,0)");
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(p[0], p[1], 18, 0, Math.PI * 2); ctx.fill();
    }

    if (state.showRoutes) drawRoutes();
    drawCities();
    if (state.showBattles) drawBattlePins();
    drawFactPins();
    drawSpotlightMarkers();
    if (state.battleAnim) drawBattleAnim(state.battleAnim);
  }

  let _hatch = null;
  function hatchPattern() {
    if (_hatch) return _hatch;
    const c = document.createElement("canvas");
    c.width = 8; c.height = 8;
    const g = c.getContext("2d");
    g.strokeStyle = "rgba(255,255,255,0.7)";
    g.lineWidth = 1;
    g.beginPath(); g.moveTo(0, 8); g.lineTo(8, 0); g.stroke();
    _hatch = ctx.createPattern(c, "repeat");
    return _hatch;
  }

  function routeForBattle(b) {
    const routes = state.routes || [];
    const id = String(b.id || "").toLowerCase();
    let hit = routes.find((r) => id && String(r.id || "").toLowerCase().indexOf(id) >= 0);
    if (hit) return hit;
    hit = routes.find((r) => r.startYear === b.year || r.endYear === b.year);
    if (hit) return hit;
    if (b.lat == null) return null;
    let best = null, bestD = 1.2;
    routes.forEach((r) => {
      const last = (r.waypoints || [])[(r.waypoints || []).length - 1];
      if (!last) return;
      const d = Math.hypot((last.lon || 0) - b.lon, (last.lat || 0) - b.lat);
      if (d < bestD) { bestD = d; best = r; }
    });
    return best;
  }
  function drawRoutes() {
    const y = state.year;
    const seq = state.battleSeq;
    state.routes.forEach((rt) => {
      const wps = rt.waypoints.filter((w) => w.year == null || yearToIndex(w.year) <= yearToIndex(y));
      if (wps.length < 2) return;
      const active = seq && seq.route && seq.route.id === rt.id;
      const prog = active ? clamp(seq.routeK, 0, 1) : 1;
      const pts = wps.map((w) => toScreen(w.lon, w.lat));
      let total = 0;
      const seg = [];
      for (let i = 1; i < pts.length; i++) {
        const len = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        seg.push(len); total += len;
      }
      let drawn = 0;
      const limit = total * prog;
      for (let i = 1; i < wps.length; i++) {
        const a = wps[i - 1], b = wps[i];
        const pa = pts[i - 1], pb = pts[i];
        const len = seg[i - 1] || 0;
        if (active && drawn >= limit) break;
        let ex = pb[0], ey = pb[1];
        if (active && drawn + len > limit && len > 0) {
          const t = (limit - drawn) / len;
          ex = pa[0] + (pb[0] - pa[0]) * t;
          ey = pa[1] + (pb[1] - pa[1]) * t;
        }
        ctx.save();
        ctx.strokeStyle = rt.color || "#3B2352";
        ctx.globalAlpha = b.disputed ? (active ? 0.85 * clamp((prog - 0.7) / 0.3, 0, 1) : 0.85) : 0.9;
        ctx.lineWidth = 2;
        ctx.setLineDash(b.disputed ? [5, 4] : []);
        ctx.beginPath(); ctx.moveTo(pa[0], pa[1]); ctx.lineTo(ex, ey); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
        drawn += len;
        if (active && drawn > limit) break;
      }
      wps.forEach((w, i) => {
        if (active && i / Math.max(1, wps.length - 1) > prog + 0.02) return;
        const p = toScreen(w.lon, w.lat);
        ctx.fillStyle = w.disputed ? "#c9a44a" : "#f3ead2";
        ctx.beginPath(); ctx.arc(p[0], p[1], 2.2, 0, Math.PI * 2); ctx.fill();
      });
    });
  }
  function finishBattleSequence(skipCard) {
    const seq = state.battleSeq;
    if (!seq) return;
    seq.cancelled = true;
    if (seq.cancel) seq.cancel();
    seq.routeK = 1; seq.markerK = 1; seq.pulse = 0; seq.done = true;
    const card = seq.onCard;
    state.battleSeq = seq;
    if (!skipCard && card && !seq.cardShown) { seq.cardShown = true; card(); }
    draw();
  }
  function startBattleSequence(b, onCard) {
    if (state.battleSeq && state.battleSeq.cancel) state.battleSeq.cancel();
    const route = routeForBattle(b);
    const reduced = state.reduced || (window.RomaMotion && RomaMotion.reducedMotion());
    const seq = { battle: b, route: route, routeK: route ? 0 : 1, markerK: reduced ? 1 : 0, pulse: 0, done: false, onCard: onCard, cardShown: false, cancel: null };
    state.battleSeq = seq;
    if (b.lon != null) easeCameraTo({ lon: b.lon, lat: b.lat, scale: Math.max(state.cam.scale, 78) });
    if (!window.RomaMotion || reduced) {
      seq.routeK = 1; seq.markerK = 1; seq.done = true;
      if (onCard) { seq.cardShown = true; onCard(); }
      draw();
      return;
    }
    const item = { id: b.id, route: !!route, camera: true };
    seq.cancel = RomaMotion.runBattleSequence([item], {
      route: function () {
        RomaMotion.tween(700, RomaMotion.Ease.glide || RomaMotion.Ease.inOut, function (k) {
          if (state.battleSeq !== seq || seq.cancelled) return;
          seq.routeK = k; artWant();
        });
      },
      marker: function () {
        RomaMotion.tween(280, RomaMotion.Ease.standard, function (k) {
          if (state.battleSeq !== seq || seq.cancelled) return;
          seq.markerK = k; artWant();
        });
      },
      outcome: function () {
        const t0 = performance.now();
        const step = function (now) {
          if (state.battleSeq !== seq || seq.cancelled) return;
          seq.pulse = clamp((now - t0) / 900, 0, 1);
          artWant();
          if (seq.pulse < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      },
      card: function () {
        if (state.battleSeq !== seq || seq.cardShown) return;
        seq.cardShown = true; seq.done = true;
        if (onCard) onCard();
      }
    });
    artWant();
  }

  const CITIES = [
    { name: "Rome", lon: 12.48, lat: 41.89, from: -753 },
    { name: "Carthage", lon: 10.32, lat: 36.85, from: -800, to: 200 },
    { name: "Athens", lon: 23.73, lat: 37.98, from: -600 },
    { name: "Alexandria", lon: 29.92, lat: 31.20, from: -330 },
    { name: "Antioch", lon: 36.16, lat: 36.20, from: -300 },
    { name: "Constantinople", lon: 28.98, lat: 41.01, from: 330 },
    { name: "Ravenna", lon: 12.20, lat: 44.42, from: 400, to: 800 }
  ];
  function drawCities() {
    const sc = state.cam.scale;
    if (sc < 10) return;
    ctx.save();
    ctx.font = "11px Palatino, Georgia, serif";
    CITIES.forEach((c) => {
      if (state.year < c.from) return;
      if (c.to != null && state.year > c.to) return;
      const p = toScreen(c.lon, c.lat);
      ctx.fillStyle = "#4a2c12";
      ctx.beginPath(); ctx.arc(p[0], p[1], 2.4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#f3ead2"; ctx.lineWidth = 0.8; ctx.stroke();
      ctx.fillStyle = "rgba(243,234,210,0.9)";
      ctx.fillText(c.name, p[0] + 5, p[1] - 5);
    });
    ctx.restore();
  }

  function outcomeColor(o) {
    if (o === "victory") return "#e6b325";
    if (o === "defeat") return "#d4453a";
    return "#8a8f9a";
  }
  function drawSwords(x, y, color, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 1.5;
    ctx.lineCap = "round";
    function sword(rot) {
      ctx.save(); ctx.rotate(rot);
      ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(0, s * 0.55); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-s * 0.32, s * 0.05); ctx.lineTo(s * 0.32, s * 0.05); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -s, 1.3, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    sword(-0.7); sword(0.7);
    ctx.restore();
  }
  function drawBattlePins() {
    state.battles.forEach((b) => {
      if (b.lat == null) return;
      if (yearToIndex(b.year) > yearToIndex(state.year)) return;
      const recent = Math.abs(yearDist(b.year, state.year)) <= 40;
      const p = toScreen(b.lon, b.lat);
      const locked = window.RomaPass && RomaPass.isPassBattle(b.id) && !RomaPass.isUnlocked(b.id);
      const col = locked ? "#c8c0b8" : (b.outcome === "inconclusive" || b.roman_result === "civil" ? "#8a8f9a" : "#b3121f");
      const seq = state.battleSeq && state.battleSeq.battle && state.battleSeq.battle.id === b.id ? state.battleSeq : null;
      const mk = seq ? clamp(seq.markerK, 0, 1) : 1;
      const drop = seq ? (1 - mk) * -14 : 0;
      const sc = seq ? 0.6 + 0.4 * mk : 1;
      ctx.save();
      ctx.globalAlpha = (recent ? 1 : 0.55) * (seq ? Math.min(1, mk / 0.6) : 1);
      ctx.translate(p[0], p[1] + drop);
      ctx.scale(sc, sc);
      if (seq && seq.pulse > 0 && seq.pulse < 1) {
        ctx.beginPath(); ctx.arc(0, 0, 8 + seq.pulse * 16, 0, Math.PI * 2);
        ctx.strokeStyle = col; ctx.globalAlpha = 0.55 * (1 - seq.pulse); ctx.lineWidth = 1.6; ctx.stroke();
        ctx.globalAlpha = (recent ? 1 : 0.55) * Math.min(1, mk / 0.6);
      }
      ctx.beginPath(); ctx.arc(0, 0, recent ? 9 : 7, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(12,10,8,0.75)"; ctx.fill();
      ctx.strokeStyle = locked ? "#c8c0b8" : (seq && mk < 1 ? "#8C8A86" : col); ctx.lineWidth = 1.4; ctx.stroke();
      if (locked) {
        ctx.strokeStyle = "#f4f0ea"; ctx.lineWidth = 1.3;
        ctx.strokeRect(-3.2, -1.2, 6.4, 5.2);
        ctx.beginPath(); ctx.arc(0, -1.4, 2.3, Math.PI, 0); ctx.stroke();
      } else {
        drawSwords(0, 0, seq && mk < 1 ? "#8C8A86" : col, recent ? 6.5 : 5);
      }
      ctx.restore();
    });
  }
  function drawFactPins() {
    const facts = state.narrative.facts || [];
    facts.forEach((f) => {
      if (f.lat == null) return;
      if (yearToIndex(f.year) > yearToIndex(state.year)) return;
      if (Math.abs(yearDist(f.year, state.year)) > 25) return;
      const p = toScreen(f.lon, f.lat);
      ctx.save();
      ctx.fillStyle = "#d4b15a";
      ctx.beginPath();
      ctx.arc(p[0], p[1], 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#3a2a10"; ctx.lineWidth = 1; ctx.stroke();
      ctx.restore();
    });
  }
  function activeSpotlight() {
    const sps = state.narrative.spotlights || [];
    return sps.find((s) => yearToIndex(state.year) >= yearToIndex(s.startYear) && yearToIndex(state.year) <= yearToIndex(s.endYear)) || null;
  }
  function drawSpotlightMarkers() {
    const sp = activeSpotlight();
    if (!sp) return;
    sp.beats.forEach((b) => {
      if (b.lat == null) return;
      const passed = yearToIndex(b.year) <= yearToIndex(state.year);
      const p = toScreen(b.lon, b.lat);
      ctx.save();
      ctx.fillStyle = passed ? "#d4b15a" : "rgba(212,177,90,0.35)";
      ctx.beginPath();
      ctx.moveTo(p[0], p[1] - 8);
      ctx.lineTo(p[0] + 5, p[1]);
      ctx.lineTo(p[0], p[1] + 8);
      ctx.lineTo(p[0] - 5, p[1]);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    });
  }

  /* ---------- battle animation ---------- */
  function findBattle(idOrYear) {
    if (idOrYear == null) return null;
    const s = String(idOrYear);
    let b = state.battles.find((x) => String(x.id) === s || String(x.name).toLowerCase() === s.toLowerCase());
    if (b) return b;
    const y = parseYear(idOrYear);
    if (y != null) b = state.battles.find((x) => x.year === y);
    return b || null;
  }
  function findTactics(b) {
    if (!b) return null;
    return state.tactics.find((t) =>
      (t.id && (String(t.id) === String(b.id) || String(t.id).toLowerCase() === String(b.name).toLowerCase())) ||
      (t.year != null && t.year === b.year) ||
      (t.name && t.name.toLowerCase() === String(b.name).toLowerCase())
    ) || null;
  }

  function playBattle(idOrYear, opts) {
    const b = findBattle(idOrYear);
    if (!b) return false;
    if (window.RomaPass && RomaPass.isPassBattle(b.id) && !RomaPass.isUnlocked(b.id)) {
      RomaPass.showLocked(b.id);
      return false;
    }
    if (window.RomaPass && RomaPass.isPassBattle(b.id)) RomaPass.markWatched(b.id);
    if ((!state.tactics || !state.tactics.length) && !playBattle._tried) {
      if (playBattle._loading) return true;
      playBattle._loading = true;
      tryFetch("battle-tactics.json").then(function (t) {
        playBattle._loading = false;
        playBattle._tried = true;
        if (t) ingestTactics(t);
        playBattle(idOrYear, opts);
      });
      return true;
    }
    opts = opts || {};
    const reduced = state.reduced || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
    const auto = opts.manual || state.autoBattles;
    if (state.battleSeq) finishBattleSequence(true);
    if (state.battleAnim) skipBattle(true);
    if (reduced || !auto) {
      setYear(b.year, { silent: false });
      showBattleCard(b);
      post("rome-atlas/battle", { id: b.id, year: b.year, phase: "card" });
      return true;
    }
    const tactics = findTactics(b);
    const fuller = !!(b.narrated_beat || tactics);
    const saved = { lon: state.cam.lon, lat: state.cam.lat, scale: state.cam.scale, playing: state.playing };
    if (state.playing) pause(true);
    setYear(b.year, { silent: true, skipBattles: true, skipFacts: true });
    const forces = parseForceSides(b.forces);
    const targetZoom = Math.max(state.cam.scale, fuller ? 90 : 70);
    const duration = fuller ? (tactics ? Math.max(6, lastPhaseEnd(tactics) + 2.2) : 5.2) : 1.5;
    state.battleAnim = {
      battle: b, tactics, fuller, saved, forces,
      t0: performance.now(),
      duration: duration * 1000,
      intro: fuller ? 700 : 280,
      outro: fuller ? 700 : 280,
      skipped: false,
      units: [],
      particles: [],
      cueSent: new Set(),
      target: { lon: b.lon != null ? b.lon : state.cam.lon, lat: b.lat != null ? b.lat : state.cam.lat, scale: targetZoom },
      cardShown: false,
      resume: saved.playing && !opts.manual
    };
    $("#skipBtn").classList.add("on");
    post("rome-atlas/battle", { id: b.id, year: b.year, phase: "start", fuller });
    tick();
    return true;
  }
  function lastPhaseEnd(t) {
    if (!t.phases.length) return 5;
    const ts = t.phases.map((p) => p.t);
    const max = Math.max.apply(null, ts);
    const norm = max <= 1.01 && t.phases.length > 1;
    return norm ? 8 : max + 1.8;
  }
  function skipBattle(silent) {
    const a = state.battleAnim;
    if (!a) return;
    a.skipped = true;
    if (!a.cardShown) showBattleCard(a.battle);
    state.cam.lon = a.saved.lon; state.cam.lat = a.saved.lat; state.cam.scale = a.saved.scale;
    const resume = a.resume;
    state.battleAnim = null;
    $("#skipBtn").classList.remove("on");
    post("rome-atlas/battle", { id: a.battle.id, year: a.battle.year, phase: "skip" });
    draw();
    if (resume && !silent) play(true);
  }
  window._skipBattle = skipBattle;

  function camLerp(from, to, t) {
    const k = ease(clamp(t, 0, 1));
    state.cam.lon = lerp(from.lon, to.lon, k);
    state.cam.lat = lerp(from.lat, to.lat, k);
    state.cam.scale = lerp(from.scale, to.scale, k);
  }

  function phaseTimeScale(tactics, durationMs) {
    const end = lastPhaseEnd(tactics);
    const usable = Math.max(0.4, (durationMs - 400) / 1000);
    return end > 0 ? usable / end : 1;
  }

  function updateBattleAnim(now) {
    const a = state.battleAnim;
    if (!a) return;
    const t = now - a.t0;
    const dur = a.duration;
    const intro = a.intro, outro = a.outro;
    if (t < intro) {
      camLerp(a.saved, a.target, t / intro);
    } else if (t > dur - outro) {
      if (!a.cardShown) { showBattleCard(a.battle); a.cardShown = true; }
      camLerp(a.target, a.saved, (t - (dur - outro)) / outro);
    } else {
      state.cam.lon = a.target.lon; state.cam.lat = a.target.lat; state.cam.scale = a.target.scale;
    }

    const mid0 = intro, mid1 = dur - outro;
    const midT = clamp((t - mid0) / Math.max(1, mid1 - mid0), 0, 1);
    a.midT = midT;
    a.elapsed = t;

    if (a.tactics && a.fuller) {
      const scale = phaseTimeScale(a.tactics, mid1 - mid0);
      const sec = Math.max(0, (t - mid0) / 1000) / scale * (scale); // seconds in animation mid
      const animSec = Math.max(0, (t - mid0) / 1000);
      const mapped = animSec / scale; // into tactics t space if t is seconds; if t is 0-1, lastPhaseEnd already handled
      const maxT = Math.max.apply(null, a.tactics.phases.map((p) => p.t));
      const norm = maxT <= 1.01 && a.tactics.phases.length > 1;
      const pt = norm ? midT : Math.min(mapped, maxT + 1);
      a.units = interpolateTactics(a.tactics, norm ? midT : pt, norm);
      a.tactics.phases.forEach((p) => {
        const start = norm ? (p.t) : p.t;
        const hit = norm ? midT >= p.t && midT < p.t + 0.05 : (pt >= p.t && !a.cueSent.has(p.cue_event));
        if (!a.cueSent.has(p.cue_event) && (norm ? midT >= p.t : pt >= p.t)) {
          a.cueSent.add(p.cue_event);
          post("rome-atlas/cue", { event: p.cue_event, battle: a.battle.id, label: p.label, year: a.battle.year });
        }
      });
    } else {
      a.units = defaultUnits(a, midT);
      if (midT > 0.35 && midT < 0.7) spawnSparks(a, 3);
    }
    // particles
    a.particles = (a.particles || []).map((p) => {
      p.x += p.vx; p.y += p.vy; p.life -= 0.04; return p;
    }).filter((p) => p.life > 0);

    if (t >= dur) {
      if (!a.cardShown) showBattleCard(a.battle);
      state.cam.lon = a.saved.lon; state.cam.lat = a.saved.lat; state.cam.scale = a.saved.scale;
      const resume = a.resume;
      post("rome-atlas/battle", { id: a.battle.id, year: a.battle.year, phase: "end" });
      state.battleAnim = null;
      $("#skipBtn").classList.remove("on");
      if (resume) play(true);
    }
  }

  function interpolateTactics(tactics, pt, normalized) {
    const phases = tactics.phases;
    const units = [];
    const byName = {};
    phases.forEach((p, i) => {
      const next = phases[i + 1];
      const t0 = normalized ? p.t : p.t;
      const t1 = next ? (normalized ? next.t : next.t) : t0 + 1;
      const local = t1 === t0 ? 1 : clamp((pt - t0) / (t1 - t0), 0, 1);
      if (pt < t0 - 1e-6) return;
      p.units.forEach((u) => {
        const start = { lat: u.lat, lon: u.lon };
        const end = u.to || start;
        const k = pt >= t1 ? 1 : (pt < t0 ? 0 : ease(local));
        const pos = { lat: lerp(start.lat, end.lat, k), lon: lerp(start.lon, end.lon, k), side: u.side, name: u.name, action: u.action };
        const key = u.side + "|" + u.name;
        byName[key] = pos;
      });
    });
    Object.keys(byName).forEach((k) => units.push(byName[k]));
    return units;
  }
  function defaultUnits(a, midT) {
    const b = a.battle;
    const lon = b.lon, lat = b.lat;
    const d = 0.18;
    const clash = ease(clamp((midT - 0.12) / 0.35, 0, 1));
    let rOff = lerp(-d, -0.02, clash);
    let eOff = lerp(d, 0.02, clash);
    const outcomeT = clamp((midT - 0.55) / 0.4, 0, 1);
    const units = [];
    if (a.battle.outcome === "victory") {
      eOff = lerp(0.02, 0.22, outcomeT);
    } else if (a.battle.outcome === "defeat") {
      rOff = lerp(-0.02, -0.22, outcomeT);
    } else {
      rOff = lerp(-0.02, -0.16, outcomeT);
      eOff = lerp(0.02, 0.16, outcomeT);
    }
    units.push({ side: "roman", name: "Roman", lon: lon + rOff, lat, action: midT < 0.5 ? "charge" : "melee", scatter: a.battle.outcome === "defeat" ? outcomeT : 0 });
    units.push({ side: "enemy", name: "Enemy", lon: lon + eOff, lat, action: midT < 0.5 ? "charge" : "melee", scatter: a.battle.outcome === "victory" ? outcomeT : 0 });
    return units;
  }
  function spawnSparks(a, n) {
    const p = toScreen(a.battle.lon, a.battle.lat);
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2;
      const sp = 1.5 + Math.random() * 3;
      a.particles.push({ x: p[0], y: p[1], vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, life: 1, color: Math.random() > 0.5 ? "#ffe9a0" : "#ffd060" });
    }
  }

  function drawBattleAnim(a) {
    const fr = a.forces || { roman: 1, enemy: 1 };
    const maxF = Math.max(fr.roman, fr.enemy, 1);
    (a.units || []).forEach((u) => {
      if (u.lat == null) return;
      const p = toScreen(u.lon, u.lat);
      const roman = /roman|rome|west|east|byz/.test(String(u.side));
      const sizeBase = 10 + 18 * ((roman ? fr.roman : fr.enemy) / maxF);
      const scatter = u.scatter || 0;
      const bits = scatter > 0.15 ? 5 : 1;
      for (let i = 0; i < bits; i++) {
        const jx = scatter ? (i - 2) * 7 * scatter : 0;
        const jy = scatter ? ((i % 3) - 1) * 6 * scatter : 0;
        const alpha = scatter ? 1 - scatter * 0.8 : 1;
        const w = sizeBase * (roman ? 1 : 0.95) * (1 - scatter * 0.4);
        const h = sizeBase * 0.62 * (1 - scatter * 0.4);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = roman ? "#9b2c2c" : "#3d5a7a";
        ctx.strokeStyle = roman ? "#f3ead2" : "#d4c4a0";
        ctx.lineWidth = 1;
        roundRect(p[0] - w / 2 + jx, p[1] - h / 2 + jy, w, h, 3);
        ctx.fill(); ctx.stroke();
        ctx.restore();
      }
    });
    (a.particles || []).forEach((p) => {
      ctx.save();
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, 2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });
    if (a.fuller && a.midT > 0.02 && a.midT < 0.95) {
      const label = a.tactics ? currentPhaseLabel(a) : a.battle.name;
      if (label) {
        const p = toScreen(a.target.lon, a.target.lat);
        ctx.save();
        ctx.font = "13px Palatino, Georgia, serif";
        ctx.fillStyle = "rgba(12,10,8,0.7)";
        const tw = ctx.measureText(label).width;
        ctx.fillRect(p[0] - tw / 2 - 8, p[1] - 42, tw + 16, 20);
        ctx.fillStyle = "#d4b15a";
        ctx.fillText(label, p[0] - tw / 2, p[1] - 28);
        ctx.restore();
      }
    }
  }
  function currentPhaseLabel(a) {
    if (!a.tactics) return "";
    const maxT = Math.max.apply(null, a.tactics.phases.map((p) => p.t));
    const norm = maxT <= 1.01 && a.tactics.phases.length > 1;
    let lab = a.tactics.phases[0].label;
    a.tactics.phases.forEach((p) => {
      if (norm) { if (a.midT >= p.t) lab = p.label; }
      else {
        const scale = phaseTimeScale(a.tactics, a.duration - a.intro - a.outro);
        const pt = ((a.elapsed - a.intro) / 1000) / scale;
        if (pt >= p.t) lab = p.label;
      }
    });
    return lab;
  }
  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  /* ---------- UI cards / banners ---------- */
  function eraAt(y) {
    const eras = state.narrative.eras || DEFAULT_ERAS;
    let cur = eras[0];
    eras.forEach((e) => {
      if (yearToIndex(y) >= yearToIndex(e.start) && yearToIndex(y) <= yearToIndex(e.end)) cur = e;
    });
    return cur;
  }
  function showBanner(title, kicker, text) {
    const el = $("#banner");
    $("#bannerKicker").textContent = kicker || "";
    $("#bannerTitle").textContent = title || "";
    $("#bannerText").textContent = text || "";
    el.classList.add("show");
    state.bannerUntil = performance.now() + 4200;
    state.banner = title;
  }
  function hideBanner() { $("#banner").classList.remove("show"); state.banner = null; }

  function showCard(opts) {
    const el = $("#card");
    $("#cardKicker").textContent = opts.kicker || "";
    $("#cardTitle").textContent = opts.title || "";
    $("#cardMeta").innerHTML = opts.meta || "";
    $("#cardBody").textContent = opts.body || "";
    $("#cardKv").innerHTML = opts.kv || "";
    const q = $("#cardQuote");
    if (opts.quote) {
      q.style.display = "block";
      q.innerHTML = opts.quote;
    } else { q.style.display = "none"; q.innerHTML = ""; }
    el.classList.remove("is-leaving");
    el.classList.add("on", "is-entering");
    state.card = opts;
  }
  function hideCard() {
    const el = $("#card");
    el.classList.remove("on", "is-entering");
    if (window.RomaArt) RomaArt.stop(document.getElementById("cardArt"));
    state.card = null;
  }

  function showBattleCard(b) {
    const oc = b.outcome || "inconclusive";
    const kv = [
      b.commanders ? "<div class='kv'><b>Commanders.</b> " + esc(b.commanders) + "</div>" : "",
      b.forces ? "<div class='kv'><b>Forces.</b> " + esc(typeof b.forces === "string" ? b.forces : JSON.stringify(b.forces)) + "</div>" : "",
      b.losses ? "<div class='kv'><b>Losses.</b> " + esc(b.losses) + "</div>" : "",
      b.uncertainty ? "<div class='kv'><b>Uncertainty.</b> " + esc(b.uncertainty) + "</div>" : ""
    ].join("");
    showCard({
      kind: "battle",
      kicker: "Battle · " + formatYear(b.year) + (b.sample ? " · sample" : ""),
      title: b.name,
      meta: "<span class='outcome " + oc + "'>" + oc + "</span>" + (b.era ? " · " + esc(b.era) : ""),
      body: b.story || "",
      kv
    });
  }
  function showFactCard(f) {
    showCard({
      kind: "fact",
      kicker: (f.type || "Event") + " · " + formatYear(f.year) + (f.sample ? " · sample" : ""),
      title: f.label || formatYear(f.year),
      meta: "",
      body: f.text || ""
    });
  }
  function showBeatCard(sp, beat) {
    let quote = "";
    (beat.quotes || []).forEach((q) => {
      quote += "<div class='quote'>" + esc(q.text) +
        (q.attribution ? " — " + esc(q.attribution) : "") +
        (q.flag ? "<span class='badge' title='Not an ancient source'>" + esc(q.flag) + "</span>" : "") +
        "</div>";
    });
    const kv = beat.power_holder ? "<div class='kv'><b>Power afterward.</b> " + esc(beat.power_holder) + "</div>" : "";
    showCard({
      kind: "beat",
      kicker: (sp.name || "Spotlight") + " · " + formatYear(beat.year) + (sp.sample || beat.sample ? " · sample" : ""),
      title: beat.label || formatYear(beat.year),
      meta: "",
      body: beat.text || "",
      kv, quote
    });
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  /* ---------- year / playback ---------- */
  function setYear(y, opts) {
    opts = opts || {};
    y = clamp(y | 0, YEAR_MIN, YEAR_MAX);
    if (y === 0) y = 1;
    const prev = state.year;
    state.year = y;
    if (!opts.keepSync) state.syncYear = null;
    $("#yearReadout").textContent = formatYear(y);
    const era = eraAt(y);
    $("#eraName").textContent = era ? era.name : "";
    const sl = $("#scrubber");
    if (sl && !opts.fromSlider) sl.value = String(yearToIndex(y));
    updateSpotlightUI();
    applyTheme(y);
    if (!opts.silent) fireCrossings(prev, y, opts);
    post("rome-atlas/year", { year: y, era: era && era.id });
    try { window.dispatchEvent(new CustomEvent("roma-year", { detail: { year: y } })); } catch (e) {}
    if (opts.fromSlider) requestDraw();
    else draw();
  }
  var _drawQueued = 0;
  function requestDraw() {
    if (_drawQueued) return;
    _drawQueued = requestAnimationFrame(function () { _drawQueued = 0; draw(); });
  }

  function applyTheme(y) {
    const th = themeForYear(y);
    document.documentElement.style.setProperty("--gold", th.accent);
  }

  function updateSpotlightUI() {
    const sp = activeSpotlight();
    const bar = $("#spotSpan");
    if (!sp) { bar.classList.remove("on"); document.body.dataset.spotlight = ""; return; }
    bar.classList.add("on");
    document.body.dataset.spotlight = sp.id;
    const a = yearToIndex(sp.startYear) / INDEX_MAX * 100;
    const b = yearToIndex(sp.endYear) / INDEX_MAX * 100;
    bar.style.left = a + "%";
    bar.style.width = Math.max(0.8, b - a) + "%";
  }

  function fireCrossings(from, to, opts) {
    const fast = Math.abs(yearDist(from, to)) > FAST_SCRUB;
    if (fast) return;
    const lo = yearDist(from, to) >= 0 ? from : to;
    const hi = yearDist(from, to) >= 0 ? to : from;
    const fwd = yearDist(from, to) >= 0;

    const era = eraAt(to);
    if (era && state.lastFired.eras !== era.id) {
      const crossed = (state.narrative.eras || []).find((e) => e.id === era.id && yearInRange(from, to, e.start));
      if (fwd && (yearInRange(from, to, era.start) || state.lastFired.eras == null)) {
        showBanner(era.name, "Era", era.text || "");
        post("rome-atlas/era", { id: era.id, name: era.name, year: to });
      }
      state.lastFired.eras = era.id;
    }
    MOMENTS.forEach((m) => {
      if (yearInRange(from, to, m.year) && fwd) {
        const eraText = ((state.narrative.eras || []).find((e) => e.id === m.id) || {}).text;
        showBanner(m.name, formatYear(m.year), eraText || m.text);
      }
    });

    if (!opts || !opts.skipFacts) {
      (state.narrative.facts || []).forEach((f) => {
        if (yearInRange(from, to, f.year) && fwd) showFactCard(f);
      });
    }
    const sp = activeSpotlight();
    if (sp) {
      sp.beats.forEach((bt) => {
        if (yearInRange(from, to, bt.year) && fwd) showBeatCard(sp, bt);
      });
    }
    if (state.showBattles && state.autoBattles && !state.battleAnim && !opts.skipBattles) {
      const hits = state.battles.filter((b) => yearInRange(from, to, b.year) && fwd && (!window.RomaPass || RomaPass.isUnlocked(b.id)));
      if (hits.length) playBattle(hits[hits.length - 1].id);
    }
  }
  function yearInRange(from, to, y) {
    const a = yearToIndex(from), b = yearToIndex(to), c = yearToIndex(y);
    const lo = Math.min(a, b), hi = Math.max(a, b);
    if (a === b) return false;
    return c > lo && c <= hi;
  }

  function play(silent) {
    state.playing = true;
    state.lastTs = 0;
    var pb = $("#playBtn"); if (pb) { pb.setAttribute("aria-label", "Pause"); pb.dataset.state = "pause"; var pl = pb.querySelector(".lbl"); if (pl) pl.textContent = "Pause"; else if (!pb.querySelector("svg")) pb.textContent = "Pause"; }
    if (!silent) post("rome-atlas/play", { year: state.year });
    tick();
  }
  function pause(silent) {
    state.playing = false;
    var pb2 = $("#playBtn"); if (pb2) { pb2.setAttribute("aria-label", "Play"); pb2.dataset.state = "play"; var pl2 = pb2.querySelector(".lbl"); if (pl2) pl2.textContent = "Play"; else if (!pb2.querySelector("svg")) pb2.textContent = "Play"; }
    if (!silent) post("rome-atlas/pause", { year: state.year });
  }

  function tick(ts) {
    if (ts && state.playing && !state.battleAnim) {
      if (!state.lastTs) state.lastTs = ts;
      const dt = Math.min(0.08, (ts - state.lastTs) / 1000);
      state.lastTs = ts;
      let yps = BASE_YPS[state.speed] || 30;
      if (activeSpotlight()) yps *= 0.35;
      const next = addYears(state.year, yps * dt);
      if (yearToIndex(next) >= INDEX_MAX) {
        setYear(YEAR_MAX);
        pause();
      } else setYear(next);
    }
    if (ts && state.battleAnim) updateBattleAnim(ts);
    if (state.bannerUntil && ts > state.bannerUntil) hideBanner();
    if (state.playing || state.battleAnim) requestAnimationFrame(tick);
    else draw();
  }

  /* ---------- interaction ---------- */
  function zoomAt(sx, sy, factor) {
    const [lon, lat] = toLonLat(sx, sy);
    const next = clamp(state.cam.scale * factor, 8, 280);
    const k = next / state.cam.scale;
    state.cam.lon = lon - (lon - state.cam.lon) / k;
    state.cam.lat = lat - (lat - state.cam.lat) / k;
    state.cam.scale = next;
    draw();
  }
  function resetCam() {
    state.cam.lon = state.camHome.lon;
    state.cam.lat = state.camHome.lat;
    state.cam.scale = state.camHome.scale;
    draw();
  }

  function onPointerDown(e) {
    if (e.button != null && e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    state.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (state.pointers.size === 1) {
      state.drag = { x: e.clientX, y: e.clientY, lon: state.cam.lon, lat: state.cam.lat };
      canvas.classList.add("dragging");
    } else if (state.pointers.size === 2) {
      const pts = Array.from(state.pointers.values());
      state.pinch = {
        dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y),
        scale: state.cam.scale
      };
      state.drag = null;
    }
  }
  function onPointerMove(e) {
    if (!state.pointers.has(e.pointerId)) return;
    state.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (state.pointers.size === 2 && state.pinch) {
      const pts = Array.from(state.pointers.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const midX = (pts[0].x + pts[1].x) / 2 - canvas.getBoundingClientRect().left;
      const midY = (pts[0].y + pts[1].y) / 2 - canvas.getBoundingClientRect().top;
      const factor = dist / (state.pinch.dist || dist);
      const target = clamp(state.pinch.scale * factor, 8, 280);
      zoomAt(midX, midY, target / state.cam.scale);
      return;
    }
    if (state.drag) {
      const dx = e.clientX - state.drag.x;
      const dy = e.clientY - state.drag.y;
      state.cam.lon = state.drag.lon - dx / state.cam.scale;
      state.cam.lat = state.drag.lat + dy / state.cam.scale;
      draw();
    }
  }
  function onPointerUp(e) {
    const wasDrag = state.drag;
    const start = state.pointers.get(e.pointerId);
    state.pointers.delete(e.pointerId);
    if (state.pointers.size < 2) state.pinch = null;
    if (state.pointers.size === 0) {
      canvas.classList.remove("dragging");
      if (wasDrag && start) {
        const moved = Math.hypot(e.clientX - wasDrag.x, e.clientY - wasDrag.y);
        if (moved < 6) onTap(e);
      }
      state.drag = null;
    }
  }
  function onTap(e) {
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left, y = e.clientY - rect.top;
    const [lon, lat] = toLonLat(x, y);
    let best = null, bestD = 18;
    if (state.showBattles) {
      state.battles.forEach((b) => {
        if (b.lat == null || yearToIndex(b.year) > yearToIndex(state.year)) return;
        const p = toScreen(b.lon, b.lat);
        const d = Math.hypot(p[0] - x, p[1] - y);
        if (d < bestD) { bestD = d; best = b; }
      });
    }
    if (best) { playBattle(best.id, { manual: true }); return; }
    const sp = activeSpotlight();
    if (sp) {
      let beat = null;
      sp.beats.forEach((bt) => {
        if (bt.lat == null || yearToIndex(bt.year) > yearToIndex(state.year)) return;
        const p = toScreen(bt.lon, bt.lat);
        const d = Math.hypot(p[0] - x, p[1] - y);
        if (d < bestD) { bestD = d; beat = bt; }
      });
      if (beat) { showBeatCard(sp, beat); return; }
    }
    let fact = null;
    (state.narrative.facts || []).forEach((f) => {
      if (f.lat == null || yearToIndex(f.year) > yearToIndex(state.year)) return;
      const p = toScreen(f.lon, f.lat);
      const d = Math.hypot(p[0] - x, p[1] - y);
      if (d < bestD) { bestD = d; fact = f; }
    });
    if (fact) showFactCard(fact);
  }

  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerUp);
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const f = e.deltaY > 0 ? 0.92 : 1.08;
    zoomAt(e.clientX - rect.left, e.clientY - rect.top, f);
  }, { passive: false });

  /* ---------- loaders ---------- */
  function ingestNarrative(data, fromFile) {
    if (!data || typeof data !== "object") return;
    const eras = normalizeEras(data.eras || data.periods);
    const facts = normalizeFacts(data.facts || data.events);
    const spots = normalizeSpotlights(data.spotlights || data.spotlight);
    state.narrative = {
      sample: !!data.sample && !fromFile,
      eras: eras.length ? eras : DEFAULT_ERAS.slice(),
      facts: facts,
      spotlights: mergeSpotlights(state.narrative && state.narrative.spotlights && !state.usingSampleNarrative ? state.narrative.spotlights : [], spots)
    };
    if (!state.narrative.spotlights.length) state.narrative.spotlights = [Object.assign({}, SAMPLE_SPOTLIGHT)];
    state.usingSampleNarrative = !!state.narrative.sample && !fromFile && facts.length === 0;
    if (fromFile) {
      state.usingSampleNarrative = false;
      state.narrative.sample = false;
      if (spots.length) { /* keep merged */ }
      else if (!state.narrative.spotlights.length) state.narrative.spotlights = [SAMPLE_SPOTLIGHT];
    }
    buildTicks();
    updateSampleFlag();
    setYear(state.year);
  }
  function ingestBattles(data, fromFile) {
    const list = normalizeBattles(data);
    if (list.length) {
      state.battles = list;
      state.usingSampleBattles = !fromFile && list.every((b) => b.sample);
    }
    updateSampleFlag();
    draw();
  }
  function ingestRoutes(data, fromFile) {
    const list = normalizeRoutes(data);
    if (list.length) {
      state.routes = list;
      state.usingSampleRoutes = !fromFile && list.every((r) => r.sample);
    }
    updateSampleFlag();
    draw();
  }
  function ingestTactics(data) {
    const list = normalizeTactics(data);
    if (list.length) state.tactics = list;
  }
  function ingestSpotlights(data, fromFile) {
    const spots = normalizeSpotlights(data);
    if (!spots.length) return;
    const base = state.usingSampleNarrative ? [] : (state.narrative.spotlights || []);
    state.narrative.spotlights = mergeSpotlights(base.length ? base : (state.narrative.spotlights || []), spots);
    updateSpotlightUI();
    updateSampleFlag();
    draw();
  }
  function updateSampleFlag() {
    const sample = (state.narrative && state.narrative.sample) ||
      (state.usingSampleBattles && state.battles.some((b) => b.sample)) ||
      (state.narrative.spotlights || []).some((s) => s.sample);
    $("#sampleFlag").classList.toggle("on", !!sample);
  }

  function ingestUnknown(data, name) {
    if (!data || typeof data !== "object") return;
    const n = (name || "").toLowerCase();
    if (n.indexOf("battle-tactic") >= 0 || n.indexOf("tactics") >= 0 || data.tactics || (data.phases && !data.waypoints)) {
      if (data.phases) ingestTactics({ battles: [data] }); else ingestTactics(data);
      return;
    }
    if (n.indexOf("battle") >= 0 || data.battles || data.outcome || (Array.isArray(data) && data[0] && (data[0].outcome || data[0].commanders))) {
      ingestBattles(data, true); return;
    }
    if (n.indexOf("route") >= 0 || data.routes || data.waypoints || (data[0] && data[0].waypoints)) {
      ingestRoutes(data, true); return;
    }
    if (n.indexOf("spotlight") >= 0 || n.indexOf("transition") >= 0 || data.beats || data.steps || data.spotlights) {
      if (data.eras || data.facts) ingestNarrative(data, true);
      ingestSpotlights(data, true); return;
    }
    if (data.eras || data.facts) ingestNarrative(data, true);
    if (data.battles) ingestBattles(data, true);
    if (data.routes) ingestRoutes(data, true);
    if (data.spotlights) ingestSpotlights(data, true);
    if (data.tactics) ingestTactics(data);
  }

  function tryFetch(path) {
    return fetch(path).then((r) => {
      if (!r.ok) throw new Error("no");
      return r.json();
    }).catch(() => null);
  }
  function readInline(id) {
    const el = document.getElementById(id);
    if (!el) return null;
    const t = (el.textContent || "").trim();
    if (!t) return null;
    try { return JSON.parse(t); } catch (e) { return null; }
  }

  async function loadAll() {
    const inlineN = readInline("narrative");
    const inlineB = readInline("battles");
    const inlineR = readInline("routes");
    const inlineT = readInline("tactics") || readInline("battle-tactics");
    const inlineS = readInline("transition-spotlight") || readInline("spotlight");

    if (inlineN) ingestNarrative(inlineN, false);
    if (inlineB) ingestBattles(inlineB, false);
    if (inlineR) ingestRoutes(inlineR, false);
    if (inlineT) ingestTactics(inlineT);
    if (inlineS) ingestSpotlights(inlineS, false);

    const [n, b, r, t, s] = await Promise.all([
      tryFetch("narrative.json"),
      tryFetch("battles.json"),
      tryFetch("routes.json"),
      tryFetch("battle-tactics.json"),
      tryFetch("transition-spotlight.json")
    ]);
    if (n) ingestNarrative(n, true);
    if (b) ingestBattles(b, true);
    if (r) ingestRoutes(r, true);
    if (t) ingestTactics(t);
    if (s) ingestSpotlights(s, true);
    updateSampleFlag();
    setYear(state.year);
  }

  function handleFiles(files) {
    Array.from(files || []).forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        try { ingestUnknown(JSON.parse(String(reader.result)), file.name); }
        catch (err) { console.warn("Could not parse", file.name, err); }
      };
      reader.readAsText(file);
    });
  }

  /* ---------- patches and remaining wiring ---------- */
  state.autoBattles = false;
  state.voiceAutoplay = true;
  state.muted = false;
  state.legendStyle = "tag";
  state.voice = { eras: {}, battles: {}, spotlights: {} };
  state.lastVoice = null;
  state.stopIndex = -1;
  state.stops = [];

  function normalizeOutcome(s) {
    const t = String(s || "").toLowerCase();
    if (!t) return "inconclusive";
    if (t === "victory" || t === "defeat" || t === "inconclusive") return t;
    if (/roman victory|victory for (the )?(rome|octavian|caesar|scipio)|decisive roman/.test(t)) return "victory";
    if (/roman defeat|catastrophic roman|carthaginian victory|gothic victory|rashidun victory|seljuk victory|ottoman victory|valens was killed|city fell|constantinople fell/.test(t)) return "defeat";
    if (/inconc|draw|stalemate/.test(t)) return "inconclusive";
    if (/victory/.test(t) && /roman|octavian|caesar|scipio/.test(t)) return "victory";
    if (/victory/.test(t)) return "defeat";
    if (/defeat/.test(t)) return "defeat";
    return "inconclusive";
  }

  const _unitCoords = unitCoords;
  unitCoords = function (u) {
    if (!u) return { side: "enemy", name: "", lat: null, lon: null, to: null, action: "hold" };
    const base = { side: String(u.side || u.faction || "enemy").toLowerCase(), name: u.name || u.label || u.id || "", action: u.action || u.order || "march" };
    let c = readCoords(u, true);
    if (!c && u.start) c = readCoords(u.start, true);
    let to = null;
    if (u.to) {
      if (Array.isArray(u.to)) to = pairToLonLat(+u.to[0], +u.to[1], true);
      else to = readCoords(u.to, true);
    }
    return Object.assign(base, { lat: c && c.lat, lon: c && c.lon, to, effects: u.effects, unit_id: u.unit_id || u.id });
  };

  const _normalizeTactics = normalizeTactics;
  normalizeTactics = function (raw) {
    let list = raw;
    if (raw && !Array.isArray(raw) && (raw.battles || raw.tactics)) list = raw.battles || raw.tactics;
    const out = asArray(list).map((t) => {
      if (!t || typeof t !== "object") return null;
      const year = parseYear(t.year != null ? t.year : t.id);
      const phases = asArray(t.phases || t.timeline).map((p, i) => {
        const units = asArray(p.units || p.forces || p.moves).map(unitCoords);
        let effects = p.effects || p.effect || p.fx || "";
        if (Array.isArray(effects)) effects = effects[0] || "";
        return {
          t: num(p.t) != null ? num(p.t) : i,
          label: p.label || p.title || p.name || ("Phase " + (i + 1)),
          caption: p.caption || "",
          cue_event: p.cue_event || p.cueEvent || ("phase_" + (i + 1)),
          effects: String(effects || ""),
          duration_s: num(p.duration_s),
          units
        };
      }).sort((a, b) => a.t - b.t);
      const center = t.center ? readCoords(t.center, true) : null;
      return {
        id: String(t.id || t.name || year || ""),
        year,
        name: t.name || t.title || "",
        phases,
        center,
        zoom_hint: num(t.zoom_hint),
        uncertainty_note: t.uncertainty_note || t.uncertainty || "",
        outcome: t.outcome || "",
        legendary: !!t.legendary,
        units: asArray(t.units),
        terrain_notes: t.terrain_notes || "",
        date_text: t.date_text || ""
      };
    }).filter((t) => t && t.phases && t.phases.length);
    return out;
  };

  const _normalizeBeats = normalizeBeats;
  normalizeBeats = function (raw) {
    const src = raw && (raw.events || raw.beats || raw.steps) ? (raw.events || raw.beats || raw.steps) : raw;
    const arr = asArray(src);
    return arr.map((b, i) => {
      if (!b || typeof b !== "object") return null;
      const year = parseYear(b.year != null ? b.year : b.date);
      if (year == null) return null;
      const c = readCoords(b, true);
      let quotes = asArray(b.quotes);
      if (!quotes.length && b.quote) quotes = [b.quote];
      quotes = quotes.filter(Boolean).map((q) => {
        if (typeof q === "string") return { text: q, attribution: "", flag: "" };
        const src = q.source || q.attribution || q.author || "";
        let flag = q.flag || q.attribution_flag || q.kind || "";
        if (!flag && q.attested === false) flag = "Not an ancient attestation";
        if (!flag && /shakespeare/i.test(src + " " + (q.text || ""))) flag = "Shakespearean, not ancient";
        if (!flag && /not attested|early-modern|not an ancient/i.test(src + " " + (q.text || ""))) flag = "Not an ancient source";
        return { text: q.text || q.quote || q.body || "", attribution: src, flag };
      });
      return {
        year,
        lat: c && c.lat, lon: c && c.lon,
        label: b.title || b.label || b.name || b.event || ("Beat " + (i + 1)),
        text: b.text || b.summary || b.description || b.script || "",
        power_shift: b.power_shift || b.power_holder || b.powerHolder || b["who holds power afterward"] || "",
        power_holder: b.power_holder || b.power_shift || "",
        uncertainty_note: b.uncertainty_note || b.uncertainty || "",
        quotes,
        place: b.place || "",
        date_text: b.date_text || "",
        people: b.people || [],
        legendary: !!b.legendary,
        category: b.category || "",
        sample: !!b.sample
      };
    }).filter(Boolean);
  };

  normalizeSpotlights = function (raw) {
    if (!raw) return [];
    if (raw.events && (raw.id || raw.title || raw.startYear != null)) {
      const beats = normalizeBeats(raw);
      return [{
        id: raw.id || "caesar-augustus",
        name: raw.title || raw.name || "Spotlight",
        startYear: parseYear(raw.startYear != null ? raw.startYear : raw.start) || (beats[0] && beats[0].year) || -60,
        endYear: parseYear(raw.endYear != null ? raw.endYear : raw.end) || (beats.length && beats[beats.length - 1].year) || 14,
        theme: raw.theme || "",
        beats,
        sample: !!raw.sample,
        text: raw.summary || raw.intro || raw.text || raw.note || ""
      }];
    }
    let list = raw;
    if (raw.spotlights || raw.items || raw.sequences) list = raw.spotlights || raw.items || raw.sequences;
    return asArray(list).map((s, i) => {
      if (!s || typeof s !== "object") return null;
      const beats = (s.events || s.beats || s.steps) ? normalizeBeats(s) : [];
      return {
        id: s.id || s.key || ("spotlight-" + i),
        name: s.title || s.name || s.label || "Spotlight",
        startYear: parseYear(s.startYear != null ? s.startYear : s.start) || YEAR_MIN,
        endYear: parseYear(s.endYear != null ? s.endYear : s.end) || YEAR_MAX,
        theme: s.theme || "",
        beats,
        sample: !!s.sample,
        text: s.intro || s.summary || s.text || s.note || ""
      };
    }).filter(Boolean);
  };

  /* title/intro from narrative only; events only from transition-spotlight */
  function applyNarrativeSpotlightMeta(spots) {
    asArray(spots).forEach((s) => {
      if (!s || typeof s !== "object") return;
      const id = s.id || s.key || s.slug;
      const title = s.title || s.name;
      const intro = s.intro || s.text || s.summary;
      const existing = (state.narrative.spotlights || []).find((x) => x.id === id || (title && x.name === title));
      if (existing) {
        if (title) existing.name = title;
        if (intro) existing.text = intro;
        existing.sample = false;
      } else {
        (state.narrative.spotlights || (state.narrative.spotlights = [])).push({
          id: id || "caesar-augustus",
          name: title || "Spotlight",
          text: intro || "",
          startYear: parseYear(s.startYear != null ? s.startYear : s.start),
          endYear: parseYear(s.endYear != null ? s.endYear : s.end),
          beats: [],
          sample: false
        });
      }
    });
  }

  function battlesFromTactics(tactics) {
    return (tactics || []).map((t) => {
      const c = t.center || null;
      const romanForce = [], enemyForce = [];
      (t.units || []).forEach((u) => {
        const line = (u.label || u.name || "") + (u.approx_strength ? " (" + u.approx_strength + ")" : "");
        if (/roman/i.test(u.side)) romanForce.push(line);
        else enemyForce.push(line);
      });
      const forces = (romanForce.length || enemyForce.length)
        ? ("Romans: " + (romanForce.join("; ") || "—") + " / Enemy: " + (enemyForce.join("; ") || "—"))
        : "";
      return {
        id: String(t.id || t.name || t.year),
        year: t.year,
        lat: c && c.lat, lon: c && c.lon,
        name: t.name || "Battle",
        commanders: "",
        forces,
        losses: "",
        uncertainty: t.uncertainty_note || "",
        uncertainty_note: t.uncertainty_note || "",
        outcome: normalizeOutcome(t.outcome),
        story: t.outcome || t.terrain_notes || "",
        era: "",
        narrated_beat: true,
        legendary: !!t.legendary,
        zoom_hint: t.zoom_hint,
        date_text: t.date_text || "",
        sample: false
      };
    }).filter((b) => b.year != null);
  }

  showBattleCard = function (b) {
    if (window.RomaPass && b && RomaPass.isPassBattle(b.id) && !RomaPass.isUnlocked(b.id)) { RomaPass.showLocked(b.id); return; }
    const oc = b.outcome || "inconclusive";
    const uncert = b.uncertainty_note || b.uncertainty || "";
    const kv = [
      b.date_text ? "<div class='kv'><b>Date.</b> " + esc(b.date_text) + "</div>" : "",
      b.commanders ? "<div class='kv'><b>Commanders.</b> " + esc(b.commanders) + "</div>" : "",
      b.forces ? "<div class='kv'><b>Forces.</b> " + esc(typeof b.forces === "string" ? b.forces : JSON.stringify(b.forces)) + "</div>" : "",
      b.losses ? "<div class='kv'><b>Losses.</b> " + esc(b.losses) + "</div>" : "",
      uncert ? "<div class='kv'><b>Uncertainty.</b> " + esc(uncert) + "</div>" : ""
    ].join("");
    showCard({
      kind: "battle",
      kicker: "Battle · " + formatYear(b.year) + (b.sample ? " · sample" : ""),
      title: b.name,
      meta: "<span class='outcome " + oc + "'>" + oc + "</span>" +
        (b.legendary ? "<span class='legend-tag on'>Legend</span>" : "") +
        (b.era ? " · " + esc(b.era) : ""),
      body: b.story || "",
      kv,
      voiceKey: { kind: "battle", year: b.year, id: b.id }
    });
    bindPanelVoice(b, "battle");
    if (window.RomaArt) RomaArt.mountBattle(document.getElementById("cardArt"), b.id);
  };

  showBeatCard = function (sp, beat) {
    let quote = "";
    (beat.quotes || []).forEach((q) => {
      quote += "<div class='quote'>" + esc(q.text) +
        (q.attribution ? " — " + esc(q.attribution) : "") +
        (q.flag ? "<span class='badge' title='Not an ancient source'>" + esc(q.flag) + "</span>" : "") +
        "</div>";
    });
    const kv = [
      beat.place ? "<div class='kv'><b>Place.</b> " + esc(beat.place) + "</div>" : "",
      beat.date_text ? "<div class='kv'><b>Date.</b> " + esc(beat.date_text) + "</div>" : "",
      beat.power_shift ? "<div class='kv'><b>Power afterward.</b> " + esc(beat.power_shift) + "</div>" : "",
      beat.uncertainty_note ? "<div class='kv'><b>Uncertainty.</b> " + esc(beat.uncertainty_note) + "</div>" : ""
    ].join("");
    showCard({
      kind: "beat",
      kicker: (sp.name || "Spotlight") + " · " + formatYear(beat.year) + (sp.sample || beat.sample ? " · sample" : ""),
      title: beat.label || formatYear(beat.year),
      meta: (beat.legendary ? "<span class='legend-tag on'>Legend</span>" : ""),
      body: beat.text || "",
      kv, quote,
      voiceKey: { kind: "beat", year: beat.year, id: sp.id }
    });
    bindPanelVoice(beat, "beat", sp);
  };

  const _showBanner = showBanner;
  showBanner = function (title, kicker, text, rec) {
    _showBanner(title, kicker, text);
    const tag = $("#bannerLegend");
    if (tag) tag.classList.toggle("on", !!(rec && rec.legendary));
    bindPanelVoice(rec || { title: title, script: text }, "era");
  };

  function bindPanelVoice() { /* voice auto-starts from navigation; panel has replay */ }

  /* ---------- stops, next/back ---------- */
  function buildStops() {
    const stops = [];
    (state.narrative.eras || []).forEach((e) => {
      stops.push({ type: "era", year: e.start, key: "era:" + e.id, era: e });
    });
    MOMENTS.forEach((m) => {
      if (!stops.some((s) => s.year === m.year && (s.type === "era" || s.type === "moment"))) {
        stops.push({ type: "moment", year: m.year, key: "moment:" + m.id, moment: m });
      }
    });
    (state.narrative.spotlights || []).forEach((sp) => {
      (sp.beats || []).forEach((b, i) => {
        stops.push({ type: "beat", year: b.year, key: "beat:" + sp.id + ":" + i + ":" + b.year, beat: b, spotlight: sp });
      });
    });
    stops.sort((a, b) => yearToIndex(a.year) - yearToIndex(b.year) || String(a.key).localeCompare(b.key));
    state.stops = stops;
    return stops;
  }
  function stopIndexAt(year, afterKey) {
    const stops = state.stops.length ? state.stops : buildStops();
    const yi = yearToIndex(year);
    let idx = 0;
    for (let i = 0; i < stops.length; i++) {
      if (yearToIndex(stops[i].year) <= yi) idx = i;
    }
    return idx;
  }
  function goStop(i, fromNav) {
    const stops = state.stops.length ? state.stops : buildStops();
    if (!stops.length) return;
    i = clamp(i, 0, stops.length - 1);
    state.stopIndex = i;
    const s = stops[i];
    setYear(s.year, { silent: true, skipBattles: true, skipFacts: true });
    if (s.type === "beat") showBeatCard(s.spotlight, s.beat);
    else if (s.type === "era") showBanner(s.era.name, "Era · " + formatYear(s.year), s.era.text || "", s.era);
    else if (s.type === "moment") {
      const eraText = ((state.narrative.eras || []).find((e) => e.id === s.moment.id) || {}).text;
      showBanner(s.moment.name, formatYear(s.year), eraText || s.moment.text, s.moment);
    }
    if (fromNav && state.voiceAutoplay) startVoiceForStop(s);
    post("rome-atlas/stop", { index: i, type: s.type, year: s.year, key: s.key });
  }
  function nextStop() { goStop((state.stopIndex < 0 ? stopIndexAt(state.year) : state.stopIndex) + 1, true); }
  function prevStop() {
    const cur = state.stopIndex < 0 ? stopIndexAt(state.year) : state.stopIndex;
    goStop(Math.max(0, cur - (state.stopIndex < 0 ? 0 : 1)), true);
  }

  /* ---------- voice ---------- */
  function clipField(rec) {
    if (!rec || typeof rec !== "object") return null;
    return rec.clip || rec.clip_path || rec.audio || rec.audio_path || rec.path || rec.src || rec.file || rec.audio_clip || null;
  }
  function normalizeClipPath(p) {
    if (!p || typeof p !== "string") return null;
    const t = p.trim();
    if (!t || /^https?:/i.test(t) || /^\/\//.test(t)) return null;
    if (t.indexOf("audio/") >= 0) return "audio/" + t.split("audio/").pop().replace(/^\//, "");
    if (t.charAt(0) === "/") return t.replace(/^\/+/, "");
    return "audio/" + t;
  }
  function voiceRecord(kind, id, year) {
    const V = state.voice || {};
    if (kind === "battle") {
      return (V.battles && (V.battles[String(year)] || V.battles[String(id)])) || null;
    }
    if (kind === "beat") {
      const sp = (V.spotlights && (V.spotlights[id] || V.spotlights["caesar-augustus"])) || {};
      const beats = sp.beats || {};
      return beats[String(year)] || beats[year] || null;
    }
    if (kind === "era" || kind === "moment") {
      if (V.eras && V.eras[id]) return V.eras[id];
      const map = {
        kingdom: "kingdom", republic: "early-republic", empire: "principate",
        split: "western-fall", byzantine: "middle-byzantine",
        "founding-legend": "founding-legend", "western-fall": "western-fall",
        "eastern-fall": "late-byzantine"
      };
      const key = map[id] || id;
      return (V.eras && V.eras[key]) || null;
    }
    return null;
  }
  function clipFallbacks(kind, id, year) {
    const out = [];
    if (kind === "era" || kind === "moment") {
      out.push("audio/era_" + id + ".mp3");
      const map = { kingdom: "kingdom", republic: "early-republic", empire: "principate", split: "western-fall", byzantine: "middle-byzantine", "eastern-fall": "late-byzantine" };
      if (map[id]) out.push("audio/era_" + map[id] + ".mp3");
      if (year === -753) out.push("audio/era_founding-legend.mp3", "audio/era_kingdom.mp3");
    }
    if (kind === "battle") {
      out.push("audio/battle_" + year + ".mp3", "audio/" + year + ".mp3", "audio/battle_" + id + ".mp3");
    }
    if (kind === "beat") {
      out.push("audio/spotlight_" + year + ".mp3", "audio/beat_" + year + ".mp3");
    }
    return out;
  }

  function startVoiceForStop(s) {
    if (s.type === "beat") startVoice({ kind: "beat", id: s.spotlight && s.spotlight.id, year: s.year, title: s.beat.label, rec: s.beat });
    else if (s.type === "era") startVoice({ kind: "era", id: s.era.id, year: s.year, title: s.era.name, rec: s.era });
    else if (s.type === "moment") startVoice({ kind: "moment", id: s.moment.id, year: s.year, title: s.moment.name, rec: s.moment });
  }

  function startVoice(opts) {
    const kind = opts.kind, id = opts.id, year = opts.year;
    const rec = voiceRecord(kind, id, year) || {};
    const script = rec.script || opts.rec && (opts.rec.script || opts.rec.text) || "";
    const title = rec.title || rec.name || opts.title || "";
    const cues = rec.cues || [];
    const field = normalizeClipPath(clipField(rec) || clipField(opts.rec));
    const candidates = [];
    if (field) candidates.push(field);
    clipFallbacks(kind, id, year).forEach((p) => { if (candidates.indexOf(p) < 0) candidates.push(p); });

    const payload = {
      type: "rome-atlas/voice",
      kind, id: id || "", year, title, script, cues,
      clip: field || candidates[0] || null,
      duration: rec.approx_duration_seconds || null,
      muted: !!state.muted,
      action: opts.action || "start"
    };
    state.lastVoice = Object.assign({}, opts, { rec, script, title, cues, candidates, payload });
    post("rome-atlas/voice", payload);
    showVoiceText(title, script, !tryPlayClip(candidates));
    scheduleVoiceCues(cues, rec.approx_duration_seconds);
  }

  function showVoiceText(title, script, asFallback) {
    const el = $("#voiceLine");
    if (!el) return;
    if (!script) { el.classList.remove("on"); return; }
    el.innerHTML = "<div class='vl-title'>" + esc(title || "Voiceover") + (asFallback ? " · script" : "") + "</div>" + esc(script);
    el.classList.add("on");
  }
  function hideVoiceText() { const el = $("#voiceLine"); if (el) el.classList.remove("on"); }

  function tryPlayClip(candidates) {
    const audio = $("#voiceAudio");
    if (!audio || state.muted || !candidates || !candidates.length) {
      if (audio) { audio.pause(); audio.removeAttribute("src"); }
      return false;
    }
    let i = 0;
    const tryNext = () => {
      if (i >= candidates.length) {
        showVoiceText(state.lastVoice && state.lastVoice.title, state.lastVoice && state.lastVoice.script, true);
        return;
      }
      const src = candidates[i++];
      audio.oncanplay = function () {
        audio.oncanplay = null;
        audio.onerror = null;
        if (!state.muted) audio.play().catch(function () { showVoiceText(state.lastVoice && state.lastVoice.title, state.lastVoice && state.lastVoice.script, true); });
        if (state.lastVoice) showVoiceText(state.lastVoice.title, "", false);
      };
      audio.onerror = function () { audio.onerror = null; tryNext(); };
      audio.src = src;
      try { audio.load(); } catch (e) { tryNext(); }
    };
    tryNext();
    return true;
  }

  let cueTimers = [];
  function clearVoiceCues() { cueTimers.forEach(clearTimeout); cueTimers = []; }
  function scheduleVoiceCues(cues, dur) {
    clearVoiceCues();
    const audio = $("#voiceAudio");
    (cues || []).forEach((c) => {
      const sec = num(c.approx_seconds);
      if (sec == null) return;
      cueTimers.push(setTimeout(function () {
        post("rome-atlas/cue", { event: c.cue_event || c.event, cue_event: c.cue_event, line: c.line, seconds: sec });
        if (c.line && $("#voiceLine")) {
          const t = $("#voiceLine .vl-title");
          /* keep script; optionally flash line — lean: skip */
        }
      }, sec * 1000));
    });
    if (dur) cueTimers.push(setTimeout(function () { post("rome-atlas/voice", { action: "end" }); }, dur * 1000));
  }
  function replayVoice() {
    if (!state.lastVoice) return;
    startVoice(Object.assign({}, state.lastVoice, { action: "replay" }));
  }
  function setMuted(on) {
    state.muted = !!on;
    const audio = $("#voiceAudio");
    if (audio) { audio.muted = state.muted; if (state.muted) audio.pause(); }
    const btn = $("#btnMute");
    if (btn) { btn.classList.toggle("active", state.muted); btn.textContent = state.muted ? "Unmute" : "Mute"; }
    post("rome-atlas/options", getOptions());
  }

  function startVoiceForBattle(b) {
    if (!state.voiceAutoplay && !arguments[1]) return;
    startVoice({ kind: "battle", id: b.id, year: b.year, title: b.name, rec: b });
  }

  /* ---------- battle anim: cue_event sync + effects ---------- */
  const _playBattle = playBattle;
  playBattle = function (idOrYear, opts) {
    opts = opts || {};
    opts.manual = opts.manual !== false ? true : opts.manual;
    const b = findBattle(idOrYear);
    if (!b) return false;
    const ok = _playBattle(idOrYear, Object.assign({}, opts, { manual: true }));
    if (ok && b && (state.voiceAutoplay || opts.manual)) startVoiceForBattle(b, true);
    /* hook tactics effects onto anim */
    if (state.battleAnim && state.battleAnim.tactics) {
      const vb = voiceRecord("battle", b.id, b.year);
      state.battleAnim.voiceCues = (vb && vb.cues) || [];
      state.battleAnim.voiceDur = vb && vb.approx_duration_seconds;
    }
    return ok;
  };

  const _updateBattleAnim = updateBattleAnim;
  updateBattleAnim = function (now) {
    _updateBattleAnim(now);
    const a = state.battleAnim;
    if (!a || !a.tactics) return;
    const cues = a.voiceCues || [];
    const byCue = {};
    cues.forEach((c) => { if (c.cue_event) byCue[c.cue_event] = c.approx_seconds; });
    const midT = a.midT || 0;
    const dur = a.voiceDur || ((a.duration - a.intro - a.outro) / 1000) || 8;
    let phase = a.tactics.phases[0];
    a.tactics.phases.forEach((p) => {
      let start;
      if (byCue[p.cue_event] != null) start = byCue[p.cue_event] / dur;
      else start = (p.t <= 1.01 ? p.t : p.t / dur);
      if (midT >= start) phase = p;
    });
    a.activeEffect = phase && phase.effects;
    if (a.activeEffect === "clash" || a.activeEffect === "fire" || a.activeEffect === "breach") {
      spawnEffect(a, a.activeEffect);
    }
    if (a.activeEffect === "rout") {
      (a.units || []).forEach((u) => {
        const roman = /roman|rome/.test(String(u.side));
        if ((a.battle.outcome === "victory" && !roman) || (a.battle.outcome === "defeat" && roman)) u.scatter = Math.max(u.scatter || 0, (midT - 0.6) * 2);
      });
    }
  };

  function spawnEffect(a, type) {
    const p = toScreen(a.target.lon, a.target.lat);
    const n = type === "fire" ? 5 : 3;
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2;
      const sp = 1 + Math.random() * 2.4;
      let color = "#ffe9a0";
      if (type === "fire") color = Math.random() > 0.5 ? "#ff7a2a" : "#ffd060";
      if (type === "breach") color = "#fff4d0";
      a.particles.push({
        x: p[0], y: p[1],
        vx: type === "fire" ? (Math.random() - 0.5) * 1.2 : Math.cos(ang) * sp,
        vy: type === "fire" ? -1.5 - Math.random() * 2 : Math.sin(ang) * sp,
        life: type === "breach" ? 0.7 : 1,
        color
      });
    }
  }

  /* playback pauses at stops */
  const _play = play;
  play = function (silent) {
    _play(silent);
  };
  const _tick = tick;
  tick = function (ts) {
    if (ts && state.playing && !state.battleAnim) {
      if (!state.lastTs) state.lastTs = ts;
      const dt = Math.min(0.08, (ts - state.lastTs) / 1000);
      const yps = (BASE_YPS[state.speed] || 30) * (activeSpotlight() ? 0.35 : 1);
      const upcoming = nextStopYearAfter(state.year);
      if (upcoming != null) {
        const ny = addYears(state.year, yps * dt);
        if (yearToIndex(ny) >= yearToIndex(upcoming) && yearToIndex(state.year) < yearToIndex(upcoming)) {
          state.lastTs = ts;
          pause();
          const idx = state.stops.findIndex((s) => s.year === upcoming);
          goStop(idx < 0 ? stopIndexAt(upcoming) : idx, true);
          draw();
          return;
        }
      }
    }
    _tick(ts);
  };
  function nextStopYearAfter(year) {
    const stops = state.stops.length ? state.stops : buildStops();
    const yi = yearToIndex(year);
    for (let i = 0; i < stops.length; i++) {
      if (yearToIndex(stops[i].year) > yi) return stops[i].year;
    }
    return null;
  }

  fireCrossings = function (from, to, opts) {
    opts = opts || {};
    const fast = Math.abs(yearDist(from, to)) > FAST_SCRUB;
    if (fast) return;
    const fwd = yearDist(from, to) >= 0;
    const era = eraAt(to);
    if (era) state.lastFired.eras = era.id;
    if (!opts.skipFacts) {
      (state.narrative.facts || []).forEach((f) => {
        if (yearInRange(from, to, f.year) && fwd) showFactCard(f);
      });
    }
    /* battles are not stops and do not auto-play */
  };

  /* ---------- options / API ---------- */
  function getOptions() {
    return {
      autoBattles: !!state.autoBattles,
      voiceAutoplay: !!state.voiceAutoplay,
      legendStyle: state.legendStyle || "tag",
      muted: !!state.muted,
      showBattles: !!state.showBattles,
      showRoutes: !!state.showRoutes
    };
  }
  function setOptions(o) {
    if (!o || typeof o !== "object") return getOptions();
    if (o.autoBattles != null) state.autoBattles = !!o.autoBattles;
    if (o.voiceAutoplay != null) state.voiceAutoplay = !!o.voiceAutoplay;
    if (o.legendStyle) state.legendStyle = o.legendStyle === "storybook" ? "tag" : o.legendStyle;
    if (o.muted != null) setMuted(!!o.muted);
    if (o.showBattles != null) state.showBattles = !!o.showBattles;
    if (o.showRoutes != null) state.showRoutes = !!o.showRoutes;
    document.body.setAttribute("data-legend", "tag");
    syncSettingsUI();
    draw();
    post("rome-atlas/options", getOptions());
    return getOptions();
  }
  function syncSettingsUI() {
    const a = $("#optBattles"); if (a) a.checked = state.autoBattles;
    const v = $("#optVoice"); if (v) v.checked = state.voiceAutoplay;
    const b = $("#optShowBattles"); if (b) b.checked = state.showBattles;
    const r = $("#optRoutes"); if (r) r.checked = state.showRoutes;
    const m = $("#btnMute"); if (m) { m.classList.toggle("active", state.muted); m.textContent = state.muted ? "Unmute" : "Mute"; }
  }

  /* ---------- loaders override ---------- */
  ingestNarrative = function (data, fromFile) {
    if (!data || typeof data !== "object") return;
    const eras = normalizeEras(data.eras || data.periods);
    const facts = normalizeFacts(data.facts || data.events);
    state.narrative.eras = eras.length ? eras : (state.narrative.eras || DEFAULT_ERAS.slice());
    if (facts.length) state.narrative.facts = facts;
    if (data.sample && !fromFile) state.narrative.sample = true;
    if (fromFile) { state.narrative.sample = false; state.usingSampleNarrative = false; }
    if (data.spotlights) applyNarrativeSpotlightMeta(data.spotlights);
    buildTicks();
    buildStops();
    updateSampleFlag();
    setYear(state.year);
  };

  ingestSpotlights = function (data) {
    const spots = normalizeSpotlights(data);
    if (!spots.length) return;
    /* events from transition-spotlight replace beats for that id; keep title/intro if already set from narrative */
    spots.forEach((s) => {
      const ex = (state.narrative.spotlights || []).find((x) => x.id === s.id);
      if (ex) {
        const title = ex.name, intro = ex.text;
        ex.beats = s.beats;
        ex.startYear = s.startYear; ex.endYear = s.endYear;
        ex.sample = false;
        if (title && !s.sample) { /* keep narrative title if present and not the default fill */ }
        if (!ex.name || ex.name === "Spotlight") ex.name = s.name;
        if (!ex.text) ex.text = s.text;
        if (title && title !== "Spotlight" && title !== SAMPLE_SPOTLIGHT.name) ex.name = title;
        if (intro && intro !== SAMPLE_SPOTLIGHT.text) ex.text = intro;
      } else {
        if (!state.narrative.spotlights) state.narrative.spotlights = [];
        /* drop sample placeholder with same id */
        state.narrative.spotlights = state.narrative.spotlights.filter((x) => x.id !== s.id && !x.sample);
        state.narrative.spotlights.push(s);
      }
    });
    state.narrative.spotlights = (state.narrative.spotlights || []).filter((s) => !s.sample || s.beats === SAMPLE_SPOTLIGHT.beats);
    /* if real events loaded, drop sample spotlight */
    if (spots.some((s) => s.beats && s.beats.length && !s.sample)) {
      state.narrative.spotlights = state.narrative.spotlights.filter((s) => !s.sample);
    }
    buildStops();
    updateSpotlightUI();
    updateSampleFlag();
    draw();
  };

  ingestTactics = function (data) {
    const list = normalizeTactics(data);
    if (!list.length) return;
    state.tactics = list;
    const derived = battlesFromTactics(list);
    if (derived.length) {
      const byYear = {};
      derived.forEach((b) => { byYear[b.year] = b; });
      const prevByYear = {};
      (state.battles || []).forEach((b) => { prevByYear[b.year] = b; });
      derived.forEach((b) => {
        const prev = prevByYear[b.year];
        if (!prev) return;
        const civil = prev.outcome === "inconclusive" || (prev.raw && prev.raw.roman_result === "civil") || prev.roman_result === "civil";
        if (civil) { b.outcome = "inconclusive"; b.roman_result = "civil"; }
        if (prev.id) b.id = prev.id;
        if (prev.era) b.era = prev.era;
        if (prev.commanders) b.commanders = prev.commanders;
        if (prev.story) b.story = prev.story;
      });
      const kept = state.usingSampleBattles ? [] : state.battles.filter((b) => !byYear[b.year]);
      state.battles = kept.concat(derived).sort((a, b) => yearToIndex(a.year) - yearToIndex(b.year));
      state.usingSampleBattles = false;
    }
    updateSampleFlag();
    draw();
  };

  function ingestVoice(data) {
    if (!data || typeof data !== "object") return;
    state.voice = {
      eras: data.eras || {},
      battles: data.battles || {},
      spotlights: data.spotlights || {}
    };
  }

  loadAll = async function () {
    const inlineN = readInline("narrative");
    const inlineB = readInline("battles");
    const inlineR = readInline("routes");
    const inlineT = readInline("tactics") || readInline("battle-tactics");
    const inlineS = readInline("transition-spotlight") || readInline("spotlight");
    const inlineV = readInline("voice-scripts") || readInline("voice");

    if (inlineN) ingestNarrative(inlineN, false);
    if (inlineB) ingestBattles(inlineB, false);
    if (inlineR) ingestRoutes(inlineR, false);
    if (inlineT) ingestTactics(inlineT);
    if (inlineS) ingestSpotlights(inlineS);
    if (inlineV) ingestVoice(inlineV);

    const [n, b, r, s, v] = await Promise.all([
      tryFetch("narrative.json"),
      tryFetch("battles.json"),
      tryFetch("routes.json"),
      tryFetch("transition-spotlight.json"),
      tryFetch("voice-scripts.json")
    ]);
    if (n) ingestNarrative(n, true);
    if (b) ingestBattles(b, true);
    if (r) ingestRoutes(r, true);
    if (s) ingestSpotlights(s);
    if (v) ingestVoice(v);
    /* Battle tactics are large; load after first paint unless a battle is already requested. */
    const qT = parseQuery();
    if (qT.previewBattle || qT.battle || qT.autoBattles === "1") {
      const t = await tryFetch("battle-tactics.json");
      if (t) ingestTactics(t);
    } else {
      const idle = window.requestIdleCallback || function (fn) { setTimeout(fn, 400); };
      idle(function () { tryFetch("battle-tactics.json").then(function (t) { if (t) ingestTactics(t); }); });
    }
    buildStops();
    updateSampleFlag();
    setYear(state.year);
  };

  /* ---------- postMessage / API ---------- */
  function post(type, data) {
    const msg = Object.assign({ type: type }, data || {});
    try {
      if (window.parent && window.parent !== window) window.parent.postMessage(msg, "*");
      window.postMessage(msg, "*");
    } catch (e) {}
  }

  function onMessage(e) {
    const m = e && e.data;
    if (!m || typeof m !== "object") return;
    const type = String(m.type || m.action || "");
    const t = type.replace(/^rome-atlas\//, "");
    if (t === "setYear" && m.year != null) setYear(parseYear(m.year) || state.year);
    else if (t === "play") play();
    else if (t === "pause") pause();
    else if (t === "next" || t === "nextStop") nextStop();
    else if (t === "back" || t === "prev" || t === "prevStop") prevStop();
    else if (t === "playBattle") playBattle(m.id || m.year || m.idOrYear, { manual: true });
    else if (t === "skipBattle") skipBattle();
    else if (t === "loadNarrative" && m.data) ingestNarrative(m.data, true);
    else if (t === "loadBattles" && m.data) ingestBattles(m.data, true);
    else if (t === "loadRoutes" && m.data) ingestRoutes(m.data, true);
    else if (t === "loadTactics" && m.data) ingestTactics(m.data);
    else if (t === "loadSpotlights" && m.data) ingestSpotlights(m.data);
    else if (t === "setOptions") setOptions(m.options || m.data || m);
    else if (t === "replayVoice") replayVoice();
    else if (t === "mute") setMuted(m.muted != null ? m.muted : true);
    else if (t === "unmute") setMuted(false);
  }
  window.addEventListener("message", onMessage);

  window.RomeAtlas = {
    setYear: function (y) { setYear(y); },
    play: function () { play(); },
    pause: function () { pause(); },
    next: nextStop,
    back: prevStop,
    loadNarrative: function (data) { ingestNarrative(data, true); },
    playBattle: function (idOrYear) { return playBattle(idOrYear, { manual: true }); },
    skipBattle: skipBattle,
    setOptions: setOptions,
    getOptions: getOptions,
    replayVoice: replayVoice,
    loadBattles: function (d) { ingestBattles(d, true); },
    loadRoutes: function (d) { ingestRoutes(d, true); },
    loadTactics: ingestTactics,
    loadSpotlights: ingestSpotlights
  };

  /* ---------- ticks & UI bind ---------- */
  function buildTicks() {
    const el = $("#ticks");
    if (!el) return;
    el.innerHTML = "";
    const eras = state.narrative.eras || DEFAULT_ERAS;
    eras.forEach((e) => {
      const pct = yearToIndex(e.start) / INDEX_MAX * 100;
      const d = document.createElement("div");
      d.className = "tick";
      d.style.left = pct + "%";
      d.innerHTML = "<i></i><span>" + esc(e.name.replace(/^The /, "")) + "</span>";
      el.appendChild(d);
    });
  }

  function bindUI() {
    const playBtn = $("#playBtn");
    if (playBtn) playBtn.addEventListener("click", function () { state.playing ? pause() : play(); });
    const back = $("#btnBack"); if (back) back.addEventListener("click", prevStop);
    const next = $("#btnNext"); if (next) next.addEventListener("click", nextStop);
    const mute = $("#btnMute"); if (mute) mute.addEventListener("click", function () { setMuted(!state.muted); });
    const replay = $("#btnReplay"); if (replay) replay.addEventListener("click", replayVoice);
    const skip = $("#skipBtn"); if (skip) skip.addEventListener("click", function () { skipBattle(); });
    $("#cardDismiss") && $("#cardDismiss").addEventListener("click", hideCard);
    $("#bannerDismiss") && $("#bannerDismiss").addEventListener("click", hideBanner);
    const scrub = $("#scrubber");
    if (scrub) {
      scrub.min = "0"; scrub.max = String(INDEX_MAX); scrub.step = "1";
      scrub.addEventListener("input", function () {
        setYear(indexToYear(+scrub.value), { fromSlider: true, skipBattles: true });
      });
    }
    document.querySelectorAll("[data-speed]").forEach((btn) => {
      btn.addEventListener("click", function () {
        state.speed = +btn.getAttribute("data-speed") || 1;
        document.querySelectorAll("[data-speed]").forEach((b) => b.classList.toggle("active", b === btn));
      });
    });
    $("#zoomIn") && $("#zoomIn").addEventListener("click", function () { zoomAt(state.w / 2, state.h / 2, 1.2); });
    $("#zoomOut") && $("#zoomOut").addEventListener("click", function () { zoomAt(state.w / 2, state.h / 2, 1 / 1.2); });
    $("#zoomReset") && $("#zoomReset").addEventListener("click", resetCam);
    $("#optShowBattles") && $("#optShowBattles").addEventListener("change", function (e) { setOptions({ showBattles: e.target.checked }); });
    $("#optRoutes") && $("#optRoutes").addEventListener("change", function (e) { setOptions({ showRoutes: e.target.checked }); });
    $("#optBattles") && $("#optBattles").addEventListener("change", function (e) { setOptions({ autoBattles: e.target.checked }); });
    $("#optVoice") && $("#optVoice").addEventListener("change", function (e) { setOptions({ voiceAutoplay: e.target.checked }); });
    $("#legToggle") && $("#legToggle").addEventListener("click", function () { $("#legend").classList.toggle("collapsed"); });
    $("#setToggle") && $("#setToggle").addEventListener("click", function () { $("#settings").classList.toggle("collapsed"); });
    const file = $("#filePick");
    if (file) file.addEventListener("change", function () { handleFiles(file.files); });
    window.addEventListener("dragover", function (e) { e.preventDefault(); $("#dropHint").classList.add("on"); });
    window.addEventListener("dragleave", function (e) { if (e.target === document.body) $("#dropHint").classList.remove("on"); });
    window.addEventListener("drop", function (e) {
      e.preventDefault();
      $("#dropHint").classList.remove("on");
      handleFiles(e.dataTransfer && e.dataTransfer.files);
    });
  }

  function parseQuery() {
    const q = {};
    String(location.search || "").replace(/^\?/, "").split("&").forEach((p) => {
      const i = p.indexOf("=");
      if (i < 0) { if (p) q[decodeURIComponent(p)] = "1"; return; }
      q[decodeURIComponent(p.slice(0, i))] = decodeURIComponent(p.slice(i + 1));
    });
    return q;
  }

  async function init() {
    document.body.setAttribute("data-legend", "tag");
    state.reduced = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
    if (window.COAST) COAST = window.COAST;
    if (window.KEYFRAMES) KEYFRAMES = window.KEYFRAMES;
    const cd = readInline("coast-data");
    if (cd && cd.polys) COAST = cd;
    const bd = readInline("borders-data");
    if (bd && bd.keyframes) KEYFRAMES = bd.keyframes;
    bindUI();
    resize();
    window.addEventListener("resize", resize);
    const [coastFile, borderFile] = await Promise.all([
      (!COAST.polys || !COAST.polys.length) ? tryFetch("coast.json") : Promise.resolve(null),
      (!KEYFRAMES.length) ? tryFetch("borders.json") : Promise.resolve(null)
    ]);
    if (coastFile && coastFile.polys) COAST = coastFile;
    if (borderFile && borderFile.keyframes) KEYFRAMES = borderFile.keyframes;
    await loadAll();
    buildTicks();
    buildStops();
    const q = parseQuery();
    if (q.year) setYear(parseYear(q.year) || state.year, { silent: true });
    if (q.muted === "1" || q.noVoice === "1") setMuted(true);
    if (q.autoBattles === "1") state.autoBattles = true;
    if (q.voice === "0") state.voiceAutoplay = false;
    syncSettingsUI();
    draw();
    if (q.previewBattle || q.battle) {
      playBattle(q.previewBattle || q.battle, { manual: true });
    }
    document.documentElement.dataset.ready = "1";
    post("rome-atlas/ready", { year: state.year, options: getOptions() });
  }

  /* init is started at the end of engine-e, after patches */

  /* Final voice-scripts shape: audio, duration_seconds, cues[].seconds.
     Sync to audio.currentTime; caption fallback if the clip fails. */

  function cueSeconds(c) {
    if (!c) return null;
    return num(c.seconds != null ? c.seconds : c.approx_seconds);
  }
  function recDuration(rec) {
    if (!rec) return null;
    return num(rec.duration_seconds != null ? rec.duration_seconds : rec.approx_duration_seconds);
  }

  const _ingestVoice = ingestVoice;
  ingestVoice = function (data) {
    if (!data || typeof data !== "object") return;
    state.voice = {
      eras: data.eras || {},
      battles: data.battles || {},
      spotlights: data.spotlights || {},
      latin_lines: data.latin_lines || {},
      title_card: data.title_card || null,
      arrivals: data.arrivals || {}
    };
    /* once real voice scripts are in, the pack is no longer sample-only */
    if (data.eras || data.battles || data.spotlights) {
      state.narrative.sample = false;
      updateSampleFlag();
    }
  };

  const _updateSampleFlag = updateSampleFlag;
  updateSampleFlag = function () {
    const realSpotlight = (state.narrative.spotlights || []).some((s) => s.beats && s.beats.length && !s.sample);
    const realBattles = !state.usingSampleBattles && state.battles.some((b) => !b.sample);
    const sample = !realSpotlight && !realBattles && !!(state.narrative && state.narrative.sample);
    const el = $("#sampleFlag");
    if (el) el.classList.toggle("on", !!sample);
  };

  const _ingestSpotlights2 = ingestSpotlights;
  ingestSpotlights = function (data) {
    _ingestSpotlights2(data);
    const spots = normalizeSpotlights(data);
    if (spots.some((s) => s.beats && s.beats.length && !s.sample)) {
      state.narrative.sample = false;
    }
    updateSampleFlag();
  };

  const _drawRoutes = drawRoutes;
  drawRoutes = function () {
    const y = state.year;
    const saved = state.routes;
    state.routes = saved.filter((rt) => {
      if (!rt.sample) return true;
      return yearToIndex(y) >= yearToIndex(-221) && yearToIndex(y) <= yearToIndex(-201);
    });
    try { _drawRoutes(); } finally { state.routes = saved; }
  };

  const _buildTicks = buildTicks;
  buildTicks = function () {
    const el = $("#ticks");
    if (!el) return;
    el.innerHTML = "";
    const eras = state.narrative.eras || DEFAULT_ERAS;
    const placed = [];
    eras.forEach((e) => {
      const pct = yearToIndex(e.start) / INDEX_MAX * 100;
      if (placed.some((p) => Math.abs(p - pct) < 8)) return;
      placed.push(pct);
      const d = document.createElement("div");
      d.className = "tick";
      d.style.left = pct + "%";
      let name = e.name.replace(/^The /, "");
      if (name.indexOf("Divided") === 0) name = "Split";
      if (name.indexOf("Eastern") === 0) name = "East";
      d.innerHTML = "<i></i><span>" + esc(name) + "</span>";
      el.appendChild(d);
    });
  };

  startVoice = function (opts) {
    const kind = opts.kind, id = opts.id, year = opts.year;
    const rec = voiceRecord(kind, id, year) || {};
    const script = rec.script || (opts.rec && (opts.rec.script || opts.rec.text)) || "";
    const title = rec.title || rec.name || opts.title || "";
    const cues = rec.cues || [];
    const duration = recDuration(rec);
    const field = normalizeClipPath(clipField(rec) || clipField(opts.rec));
    const candidates = [];
    if (field) candidates.push(field);
    clipFallbacks(kind, id, year).forEach((p) => { if (candidates.indexOf(p) < 0) candidates.push(p); });

    const payload = {
      type: "rome-atlas/voice",
      kind, id: id || "", year, title, script, cues,
      clip: field || candidates[0] || null,
      duration: duration,
      muted: !!state.muted,
      action: opts.action || "start"
    };
    state.lastVoice = Object.assign({}, opts, { rec, script, title, cues, candidates, duration, payload });
    state.voiceFallback = false;
    post("rome-atlas/voice", payload);

    const playing = !state.muted && tryPlayClip(candidates, function (ok) {
      state.voiceFallback = !ok;
      if (ok) {
        showVoiceText(title, "", false);
        hookAudioCueSync(cues, duration);
      } else {
        showVoiceText(title, script, true);
        hookFallbackCueSync(cues, duration);
      }
    });
    if (state.muted) {
      state.voiceFallback = true;
      showVoiceText(title, script, true);
      hookFallbackCueSync(cues, duration);
    }
    return true;
  };

  tryPlayClip = function (candidates, done) {
    const audio = $("#voiceAudio");
    if (!audio || state.muted || !candidates || !candidates.length) {
      if (audio) { try { audio.pause(); audio.removeAttribute("src"); } catch (e) {} }
      if (done) done(false);
      return false;
    }
    let i = 0, settled = false;
    const fail = function () {
      if (i < candidates.length) { attempt(); return; }
      if (!settled) { settled = true; if (done) done(false); }
    };
    const attempt = function () {
      const src = candidates[i++];
      if (!src) return fail();
      audio.oncanplay = function () {
        audio.oncanplay = null;
        audio.onerror = null;
        audio.play().then(function () {
          if (!settled) { settled = true; if (done) done(true); }
        }).catch(function (err) { if (err && err.name === "NotAllowedError") { if (!settled) { settled = true; if (done) done(true); } return; } fail(); });
      };
      audio.onerror = function () { audio.onerror = null; fail(); };
      try { audio.src = src; audio.load(); } catch (e) { fail(); }
    };
    attempt();
    return true;
  };

  let cueUnsubs = [];
  function clearVoiceCues() {
    cueTimers.forEach(function (t) {
      if (typeof t === "number") clearTimeout(t);
      else if (t && t.unsub) t.unsub();
    });
    cueTimers = [];
    cueUnsubs.forEach(function (u) { try { u(); } catch (e) {} });
    cueUnsubs = [];
  }

  function fireVoiceCue(c, fallback) {
    const sec = cueSeconds(c);
    post("rome-atlas/cue", {
      event: c.event,
      cue_event: c.cue_event || c.event,
      line: c.line,
      seconds: sec
    });
    if (fallback && c.line) showVoiceText((state.lastVoice && state.lastVoice.title) || "", c.line, true);
    maybePlayLatin(c);
  }

  function hookAudioCueSync(cues, duration) {
    clearVoiceCues();
    const audio = $("#voiceAudio");
    if (!audio) return hookFallbackCueSync(cues, duration);
    const fired = new Set();
    const onTime = function () {
      const t = audio.currentTime;
      (cues || []).forEach(function (c, i) {
        const sec = cueSeconds(c);
        if (sec == null || fired.has(i)) return;
        if (t >= sec) { fired.add(i); fireVoiceCue(c, state.voiceFallback); }
      });
    };
    audio.addEventListener("timeupdate", onTime);
    const onEnd = function () { post("rome-atlas/voice", { action: "end" }); };
    audio.addEventListener("ended", onEnd);
    cueUnsubs.push(function () {
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("ended", onEnd);
    });
    /* tight poll so battle phases stay locked to currentTime */
    let raf = 0;
    const loop = function () {
      onTime();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    cueUnsubs.push(function () { cancelAnimationFrame(raf); });
  }

  function hookFallbackCueSync(cues, duration) {
    clearVoiceCues();
    const t0 = performance.now();
    const fired = new Set();
    let raf = 0;
    const loop = function (now) {
      const t = (now - t0) / 1000;
      (cues || []).forEach(function (c, i) {
        const sec = cueSeconds(c);
        if (sec == null || fired.has(i)) return;
        if (t >= sec) { fired.add(i); fireVoiceCue(c, true); }
      });
      if (duration && t >= duration) {
        post("rome-atlas/voice", { action: "end" });
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    cueUnsubs.push(function () { cancelAnimationFrame(raf); });
  }

  function maybePlayLatin(c) {
    const lines = (state.voice && state.voice.latin_lines) || {};
    const line = (c && c.line) || "";
    Object.keys(lines).forEach(function (k) {
      const L = lines[k];
      const hook = String(L.play_after || "");
      if (!hook) return;
      const quoted = hook.match(/cue '([^']+)'/);
      if (quoted && line && line.indexOf(quoted[1]) !== -1 && L.audio && !state.muted) {
        /* play after the main cue: a short stacked clip is too messy mid-narration;
           emit only, Page can chain it. */
        post("rome-atlas/voice", {
          action: "latin", kind: "latin", id: k,
          title: L.latin, script: L.english, clip: L.audio,
          duration: L.duration_seconds, year: L.year
        });
      }
    });
  }

  /* Battle clock: use rAF ts (works with virtual time) and audio.currentTime + cues.seconds */
  const _updateBattleAnim2 = updateBattleAnim;
  updateBattleAnim = function (now) {
    const a = state.battleAnim;
    if (a && now && a.t0 != null && a._rafZero == null) {
      /* rebase t0 onto the rAF timeline once */
      a._rafZero = now;
      a.t0 = now;
    }
    _updateBattleAnim2(now);
    if (!a || !a.tactics) return;
    const audio = $("#voiceAudio");
    const cues = a.voiceCues || [];
    const dur = a.voiceDur || recDuration(voiceRecord("battle", a.battle.id, a.battle.year)) || 8;
    a.voiceDur = dur;
    let tSec = null;
    if (audio && audio.src && !audio.ended && isFinite(audio.currentTime) && (audio.currentTime > 0 || !audio.paused)) {
      tSec = audio.currentTime;
    } else if (now && a.t0) {
      tSec = Math.max(0, (now - a.t0 - (a.intro || 0)) / 1000);
    }
    if (tSec == null) return;
    const midT = dur > 0 ? clamp(tSec / dur, 0, 1) : (a.midT || 0);
    a.midT = midT;
    const byCue = {};
    cues.forEach(function (c) {
      const ev = c.cue_event;
      const sec = cueSeconds(c);
      if (ev && sec != null) byCue[ev] = sec;
    });
    let phase = a.tactics.phases[0];
    a.tactics.phases.forEach(function (p) {
      let startSec;
      if (byCue[p.cue_event] != null) startSec = byCue[p.cue_event];
      else startSec = (p.t <= 1.01 ? p.t * dur : p.t);
      if (tSec >= startSec) phase = p;
    });
    a.activeEffect = phase && phase.effects;
    if (a.activeEffect === "clash" || a.activeEffect === "fire" || a.activeEffect === "breach") spawnEffect(a, a.activeEffect);
  };

  const _playBattle2 = playBattle;
  playBattle = function (idOrYear, opts) {
    const ok = _playBattle2(idOrYear, opts);
    const a = state.battleAnim;
    if (a) {
      a._rafZero = null;
      const vb = voiceRecord("battle", a.battle.id, a.battle.year);
      a.voiceCues = (vb && vb.cues) || [];
      a.voiceDur = recDuration(vb) || a.voiceDur;
    }
    return ok;
  };

  /* collapse chrome on narrow screens */
  const _resize = resize;
  resize = function () {
    _resize();
    if (state.w < 700) {
      const L = $("#legend"), S = $("#settings");
      if (L && !L.classList.contains("_user")) L.classList.add("collapsed");
      if (S && !S.classList.contains("_user")) S.classList.add("collapsed");
    }
  };





  /* ---------- Arrivals, era styles, title & 1453 bookends ---------- */
  const GENERIC_CUES = { rome_reveal: 1, title_roma_rise: 1, begin_timeline: 1 };


  const DEFAULT_ERA_STYLES = JSON.parse("{\"founding-legend\": {\"id\": \"founding-legend\", \"name\": \"Founding Legend\", \"startYear\": -800, \"endYear\": -753, \"palette\": {\"primary\": \"#7A4E28\", \"secondary\": \"#B56A45\", \"accent\": \"#8B2E1A\", \"background\": \"#1C1610\", \"text\": \"#F0E4C8\"}, \"typography\": {\"display\": \"Cinzel, used sparingly and incised as if cut into tufa or terracotta. No Cinzel Decorative, no gold-leaf fill: those are later imperial manners.\", \"body\": \"Cardo, for the legend as told by Livy, Plutarch and Dionysius of Halicarnassus \u2014 tradition, not recorded history.\", \"notes\": \"Cardo, italic for source notes; mark the era legendary.\"}, \"map_treatment\": {\"parchment_tint\": \"#C9B089\", \"border_glow\": \"#7A4E28\"}, \"motifs\": [\"She-wolf and twins\", \"Ficus Ruminalis and the Lupercal\", \"Thatched Palatine huts (casa Romuli tradition)\"]}, \"kingdom\": {\"id\": \"kingdom\", \"name\": \"Kingdom of Rome\", \"startYear\": -753, \"endYear\": -509, \"palette\": {\"primary\": \"#9C3B2A\", \"secondary\": \"#1A1410\", \"accent\": \"#C9A227\", \"background\": \"#E6D4B8\", \"text\": \"#2A100C\"}, \"typography\": {\"display\": \"Cinzel incised in stone or terracotta, still sober; a thin gold fill is allowed on a king's name, not on every heading.\", \"body\": \"Cardo.\", \"notes\": \"Cardo. Treat 753 BC and the seven kings as tradition anchored to later annalists.\"}, \"map_treatment\": {\"parchment_tint\": \"#D4C09A\", \"border_glow\": \"#9C3B2A\"}, \"motifs\": [\"Royal and magisterial fasces\", \"Augur's lituus\", \"Etruscan architectural palmette, lotus and gorgoneion\", \"Trabea and the first purple\"]}, \"early-republic\": {\"id\": \"early-republic\", \"name\": \"Early Republic\", \"startYear\": -509, \"endYear\": -264, \"palette\": {\"primary\": \"#5C4A2E\", \"secondary\": \"#D9CDB5\", \"accent\": \"#6B1C3D\", \"background\": \"#EDE6D6\", \"text\": \"#1A1610\"}, \"typography\": {\"display\": \"Cinzel, carved as if on a peperino or travertine architrave; no decorative swashes.\", \"body\": \"Cardo.\", \"notes\": \"Cardo.\"}, \"map_treatment\": {\"parchment_tint\": \"#E2D3B5\", \"border_glow\": \"#5C4A2E\"}, \"motifs\": [\"SPQR (Senatus Populusque Romanus)\", \"Consular fasces\", \"Dioscuri (Castor and Pollux)\", \"Wolf, horse and other pre-Marian standards\"]}, \"mediterranean-expansion\": {\"id\": \"mediterranean-expansion\", \"name\": \"Mediterranean Expansion\", \"startYear\": -264, \"endYear\": -133, \"palette\": {\"primary\": \"#66023C\", \"secondary\": \"#F3EBDD\", \"accent\": \"#C4A35A\", \"background\": \"#E8DCC8\", \"text\": \"#2B2118\"}, \"typography\": {\"display\": \"Cinzel, now confidently inscriptional, with a gold fill on victory titles.\", \"body\": \"Cardo.\", \"notes\": \"Cardo.\"}, \"map_treatment\": {\"parchment_tint\": \"#E8D5A8\", \"border_glow\": \"#C4A35A\"}, \"motifs\": [\"Rostrum (ship ram) and rostral victory imagery\", \"SPQR\", \"Corona triumphalis (laurel)\", \"Winged Victory (Nike types)\"]}, \"late-republic\": {\"id\": \"late-republic\", \"name\": \"Late Republic\", \"startYear\": -133, \"endYear\": -27, \"palette\": {\"primary\": \"#66023C\", \"secondary\": \"#1034A6\", \"accent\": \"#E34234\", \"background\": \"#16100E\", \"text\": \"#F7F1E5\"}, \"typography\": {\"display\": \"Cinzel, gold or cinnabar-filled capitals, sharper and more public than before.\", \"body\": \"Cardo.\", \"notes\": \"Cardo.\"}, \"map_treatment\": {\"parchment_tint\": \"#D9C7A3\", \"border_glow\": \"#E34234\"}, \"motifs\": [\"Aquila of the legions\", \"Corona civica (oak) and corona triumphalis (laurel)\", \"SPQR and the tropaeum\", \"Pileus (liberty cap) and daggers\"]}, \"principate\": {\"id\": \"principate\", \"name\": \"Principate\", \"startYear\": -27, \"endYear\": 235, \"palette\": {\"primary\": \"#66023C\", \"secondary\": \"#D4AF37\", \"accent\": \"#9B1B30\", \"background\": \"#F7F4EF\", \"text\": \"#2A0A16\"}, \"typography\": {\"display\": \"Cinzel and, for era titles only, Cinzel Decorative \u2014 this is the period whose carved capitals the font is based on (Trajan's Column, AD 113). Gold-filled monumental letters.\", \"body\": \"Cardo.\", \"notes\": \"Cardo.\"}, \"map_treatment\": {\"parchment_tint\": \"#E8D5A8\", \"border_glow\": \"#D4AF37\"}, \"motifs\": [\"Corona civica, laurel trees and the clipeus virtutis\", \"Acanthus scroll of the Ara Pacis\", \"Single-headed aquila and SPQR\", \"Corona triumphalis\"]}, \"crisis\": {\"id\": \"crisis\", \"name\": \"Crisis of the Third Century\", \"startYear\": 235, \"endYear\": 284, \"palette\": {\"primary\": \"#2F3233\", \"secondary\": \"#8A7C6A\", \"accent\": \"#E0B04A\", \"background\": \"#161210\", \"text\": \"#E6DCC8\"}, \"typography\": {\"display\": \"Cinzel, tighter and less decorative than in the Principate; gold or iron-brown fill, no flourish.\", \"body\": \"Cardo.\", \"notes\": \"Cardo.\"}, \"map_treatment\": {\"parchment_tint\": \"#C4B08A\", \"border_glow\": \"#8A7C6A\"}, \"motifs\": [\"Sol Invictus and the radiate crown\", \"Battle-sarcophagus densely packed figures\", \"Legionary and vexillum standards\"]}, \"tetrarchy-constantine\": {\"id\": \"tetrarchy-constantine\", \"name\": \"Tetrarchy and Constantine\", \"startYear\": 284, \"endYear\": 395, \"palette\": {\"primary\": \"#4A1530\", \"secondary\": \"#D4AF37\", \"accent\": \"#9B1B30\", \"background\": \"#F0EBE3\", \"text\": \"#F0D78C\"}, \"typography\": {\"display\": \"Cinzel for Latin display, gold on porphyry. After 312, short sacred Latin lines may use Uncial Antiqua as an accent only. Greek captions for Constantinople may use GFS Didot, but Latin remains the court's public language through this era.\", \"body\": \"Cardo; GFS Neohellenic if a Greek body line is needed.\", \"notes\": \"Cardo.\"}, \"map_treatment\": {\"parchment_tint\": \"#E4D3B0\", \"border_glow\": \"#4A1530\"}, \"motifs\": [\"The four Tetrarchs, in matching dress, embracing\", \"Chi-Rho and the labarum\", \"Sol still rides with Constantine\", \"Tyche of Constantinople / New Rome\"]}, \"western-fall\": {\"id\": \"western-fall\", \"name\": \"Fall of the West\", \"startYear\": 395, \"endYear\": 476, \"palette\": {\"primary\": \"#C9A84C\", \"secondary\": \"#0C2A3A\", \"accent\": \"#66023C\", \"background\": \"#0B1520\", \"text\": \"#F0D78C\"}, \"typography\": {\"display\": \"Cinzel for Latin titles, gold on the dark vault. Uncial Antiqua is appropriate here for short Latin sacred lines (uncial is a late-antique book hand). Do not switch the house face to Greek yet: the western court still writes in Latin.\", \"body\": \"Cardo.\", \"notes\": \"Cardo.\"}, \"map_treatment\": {\"parchment_tint\": \"#C9B896\", \"border_glow\": \"#C9A84C\"}, \"motifs\": [\"Chi-Rho, cross and labarum, now standard official signs\", \"Pearl diadem and Theodosian ceremonial\", \"Starry cross-vault\", \"Roma and Constantinopolis still paired\"]}, \"justinian\": {\"id\": \"justinian\", \"name\": \"Age of Justinian\", \"startYear\": 476, \"endYear\": 610, \"palette\": {\"primary\": \"#66023C\", \"secondary\": \"#E6C35C\", \"accent\": \"#1F5C4A\", \"background\": \"#1A140C\", \"text\": \"#F6F1E3\"}, \"typography\": {\"display\": \"Bilingual display: Cinzel for remaining Latin titles (Justinian's laws are still issued in Latin); GFS Didot for Greek display, including any line of \u03a1\u03a9\u039c\u0391\u0399\u03a9\u039d. Uncial Antiqua only for short Latin sacred captions.\", \"body\": \"Cardo for Latin narration; GFS Neohellenic for Greek lines.\", \"notes\": \"Cardo (polytonic Greek and Latin).\"}, \"map_treatment\": {\"parchment_tint\": \"#E6D4A6\", \"border_glow\": \"#E6C35C\"}, \"motifs\": [\"Justinian and his court at San Vitale\", \"Hagia Sophia impost capitals, monograms, peacocks and vines\", \"Chi-Rho, cross and labarum; Victory becoming an angel\", \"Cross-on-steps coin type\"]}, \"middle-byzantine\": {\"id\": \"middle-byzantine\", \"name\": \"Middle Byzantine Empire\", \"startYear\": 610, \"endYear\": 1204, \"palette\": {\"primary\": \"#4E0D2A\", \"secondary\": \"#C9A227\", \"accent\": \"#1A3A6B\", \"background\": \"#D4B45A\", \"text\": \"#F8F2E0\"}, \"typography\": {\"display\": \"GFS Didot for Greek titles (including \u0392\u0391\u03a3\u0399\u039b\u0395\u0399\u0391 and \u03a1\u03a9\u039c\u0391\u0399\u03a9\u039d). Cinzel only if a Latin crusader or papal line must appear, and never as the house face of this court. No Uncial Antiqua for Greek.\", \"body\": \"GFS Neohellenic for Greek body; Cardo for bilingual or Latin scholarly captions.\", \"notes\": \"Cardo, with polytonic Greek for sources.\"}, \"map_treatment\": {\"parchment_tint\": \"#E2CFA0\", \"border_glow\": \"#C9A227\"}, \"motifs\": [\"Cross-on-steps\", \"Christ Pantokrator and the Virgin (orans or Hodegetria types)\", \"Military saints (Theodore, George, Demetrios)\", \"Single-headed eagle as occasional decoration\"]}, \"late-byzantine\": {\"id\": \"late-byzantine\", \"name\": \"Late Byzantine Empire\", \"startYear\": 1204, \"endYear\": 1453, \"palette\": {\"primary\": \"#8B1A1A\", \"secondary\": \"#D4AF37\", \"accent\": \"#243868\", \"background\": \"#1A1614\", \"text\": \"#F3E6C8\"}, \"typography\": {\"display\": \"GFS Didot for Greek display, including the closing line \u0392\u0391\u03a3\u0399\u039b\u0395\u0399\u0391 \u03a4\u03a9\u039d \u03a1\u03a9\u039c\u0391\u0399\u03a9\u039d. This is the face of the last card. Cinzel only for a Latin or Western visitor's line.\", \"body\": \"GFS Neohellenic; Cardo for bilingual notes.\", \"notes\": \"Cardo.\"}, \"map_treatment\": {\"parchment_tint\": \"#C4B090\", \"border_glow\": \"#8B1A1A\"}, \"motifs\": [\"Palaiologan double-headed eagle\", \"Tetragrammatic cross (cross with four betas)\", \"Palaiologan monogram\", \"Palaiologan narrative mosaic and fresco: tender, elongated, densely emotional\"]}}");
  /* Built-in motif policy (from era-styles.json, 2026-11-30):
     double-headed eagle and four-beta / tetragrammatic cross only at year >= 1301;
     Chi-Rho / labarum only >= 312; no lorica segmentata in the Republic or after ~250;
     no stirrups before 600; no straight-arm salute; no horned helmets;
     she-wolf as Republican coin type (ROMANO didrachm), not the Capitoline bronze;
     no Varangians before 988. No 'split' / 'empire' stub keys; Principate Tyrian is #66023C. */

  const AMMIANUS_QUOTE = "When he came to the Forum of Trajan, a creation which has no like under the cope of heaven, he stood transfixed in amazement, and turned his attention to the gigantic complex, which defies description and will never again be attempted by mortal men.";
  const PRIMARY_CHRONICLE_QUOTE = "We knew not whether we were in heaven or on earth. For on earth there is no such splendour or such beauty, and we are at a loss how to describe it. We only know that God dwells there among men.";

  const DEFAULT_ARRIVALS = [
    {
      id: "rome-357",
      year: 357,
      title: "Arrival in Rome, AD 357",
      quote: AMMIANUS_QUOTE,
      source: "Ammianus Marcellinus, Res Gestae 16.10.15",
      lettering: "roman-capitals",
      palette: { gold: "#d4b15a", marble: "#d5c4a1", bronze: "#8a6918", crimson: "#6b1020", deep: "#1a1210" },
      focus: { lat: 41.8955, lon: 12.4857, zoom: 140 },
      pullback: "mediterranean",
      route: [
        { lat: 42.4136, lon: 12.4663, zoom: 55, label: "Ocriculum (Otricoli)" },
        { lat: 41.9355, lon: 12.467, zoom: 90, label: "Pons Mulvius (Milvian Bridge)" },
        { lat: 41.9116, lon: 12.476, zoom: 125, label: "Porta Flaminia (Aurelian Walls)", cue_event: "walls_reveal" },
        { lat: 41.906, lon: 12.4764, zoom: 120, label: "Via Lata at the Mausoleum of Augustus" },
        { lat: 41.8986, lon: 12.4768, zoom: 160, label: "Pantheon", cue_event: "pantheon_reveal" },
        { lat: 41.8955, lon: 12.4857, zoom: 150, label: "Forum of Trajan", cue_event: "trajans_forum_reveal" }
      ],
      monuments: [
        { name: "Aurelian Walls and Porta Flaminia", lat: 41.9116, lon: 12.476 },
        { name: "Mausoleum of Augustus", lat: 41.906, lon: 12.4764 },
        { name: "Pantheon", lat: 41.8986, lon: 12.4768 },
        { name: "Forum of Trajan", lat: 41.8955, lon: 12.4857 },
        { name: "Rostra and Curia, Forum Romanum", lat: 41.8925, lon: 12.4852 }
      ]
    },
    {
      id: "constantinople-987",
      year: 987,
      title: "Arrival at Constantinople",
      quote: PRIMARY_CHRONICLE_QUOTE,
      source: "Russian Primary Chronicle (Povest' vremennykh let)",
      lettering: "byzantine-greek",
      palette: { gold: "#e0c265", deep: "#12102a", purple: "#3a1648", blue: "#1a2040" },
      focus: { lat: 41.0085, lon: 28.9799, zoom: 150 },
      pullback: "settle",
      route: [
        { lat: 50.464, lon: 30.516, zoom: 28, label: "Kiev, Dnieper harbour (Podil)" },
        { lat: 47.816, lon: 35.08, zoom: 32, label: "Dnieper rapids (porohy)" },
        { lat: 41.05, lon: 29.034, zoom: 55, label: "Bosporus, approaching the city" },
        { lat: 41.0186, lon: 28.9745, zoom: 110, label: "Golden Horn harbours (Prosphorion / Neorion)", cue_event: "golden_horn_reveal" },
        { lat: 41.0085, lon: 28.9799, zoom: 150, label: "Hagia Sophia", cue_event: "hagia_sophia_reveal" }
      ],
      monuments: [
        { name: "Hagia Sophia", lat: 41.0085, lon: 28.9799 }
      ]
    }
  ];

  state.arrivals = DEFAULT_ARRIVALS.map(function (a) { return normalizeArrival(a, 0) || a; });
  state.eraStyles = Object.assign({}, DEFAULT_ERA_STYLES);
  state.anachronisms = [
    { motif: "double-headed eagle", not_before: 1301, note: "First secure imperial use is Andronikos II's chrysobull of 1301." },
    { motif: "tetragrammatic cross", not_before: 1301, note: "Four-beta cross is Palaiologan only." },
    { motif: "chi-rho", not_before: 312, note: "Avoid before Constantine's adoption in 312." },
    { motif: "labarum", not_before: 312, note: "Avoid before 312." },
    { motif: "horned helmets", never: true, note: "Not a Roman military form." },
    { motif: "straight-arm salute", never: true, note: "A modern invention; no Roman text or relief shows it." },
    { motif: "stirrups", not_before: 600, note: "Not standard before c. 600." },
    { motif: "lorica segmentata", not_before: -15, not_after: 250, note: "Not in the Republic, and gone by the mid-third century." },
    { motif: "varangian", not_before: 988, note: "No Varangian Guard before 988." },
    { motif: "capitoline wolf", never: true, note: "Use the Republican coin type, not the Capitoline bronze." }
  ];
  state.eraStyleGlobal = null;
  state.arrivalAnim = null;
  state.titleActive = false;
  state.titlePlaying = false;
  state.lastCueFraming = null;

  function letteringKey(raw) {
    if (!raw) return "";
    if (typeof raw === "string") return raw;
    return raw.script || raw.lettering || raw.style || raw.model || "";
  }
  function pickQuote(raw) {
    if (!raw) return { quote: "", source: "" };
    if (raw.quote || raw.text || raw.caption) {
      return { quote: raw.quote || raw.text || raw.caption || "", source: raw.source || raw.attribution || "" };
    }
    const qs = raw.quotes;
    if (Array.isArray(qs) && qs.length) {
      const q = qs[0];
      if (typeof q === "string") return { quote: q, source: "" };
      return { quote: q.text || q.quote || q.translation || "", source: q.source || q.citation || "" };
    }
    return { quote: "", source: "" };
  }
  function extractWaypoints(raw) {
    if (!raw) return [];
    if (Array.isArray(raw.route)) return raw.route;
    if (raw.route && Array.isArray(raw.route.waypoints)) return raw.route.waypoints;
    if (Array.isArray(raw.waypoints)) return raw.waypoints;
    if (Array.isArray(raw.path)) return raw.path;
    if (Array.isArray(raw.beats)) return raw.beats;
    return [];
  }
  function extractMonuments(raw) {
    const src = (raw && (raw.monuments || raw.sights || raw.landmarks)) || [];
    if (!Array.isArray(src)) return [];
    return src.map(function (m) {
      if (!m || typeof m !== "object") return null;
      const c = readCoords(m, true) || (m.location && readCoords(m.location, true));
      if (!c) return null;
      return {
        name: m.name || m.title || m.label || "",
        lat: c.lat, lon: c.lon,
        zoom: num(m.zoom != null ? m.zoom : m.scale),
        note: m.note || m.built || "",
        visible_in_backdrop: m.visible_in_backdrop
      };
    }).filter(function (m) { return m && m.name; });
  }
  function waypointFromRaw(w) {
    if (!w) return null;
    const c = readCoords(w, true) || (w.focus && readCoords(w.focus, true));
    if (!c) return null;
    const note = w.note || "";
    return {
      lat: c.lat, lon: c.lon,
      zoom: num(w.zoom != null ? w.zoom : w.scale),
      label: w.label || w.name || w.title || w.monument || "",
      cue_event: w.cue_event || w.cueEvent || w.cue || w.event || "",
      note: note,
      disputed: !!w.disputed,
      filmed: !/not of the filmed|origin of the journey/i.test(note)
    };
  }
  function normalizeArrival(raw, i) {
    if (!raw || typeof raw !== "object") return null;
    const route = extractWaypoints(raw).map(waypointFromRaw).filter(Boolean);
    const monuments = extractMonuments(raw);
    const q = pickQuote(raw);
    const focusIn = raw.focus || raw.camera || raw.end;
    let focusC = focusIn ? (readCoords(focusIn, true) || { lat: focusIn.lat, lon: focusIn.lon }) : null;
    if (!focusC) {
      const named = monuments.find(function (m) { return /hagia sophia|forum of trajan/i.test(m.name); }) || monuments[monuments.length - 1];
      const last = route[route.length - 1];
      focusC = named || last || { lat: 41.89, lon: 12.48 };
    }
    const pull = String(raw.pullback || raw.after || "").toLowerCase();
    const id = String(raw.id || raw.key || raw.slug || ("arrival-" + i));
    const isCpl = /constantinople|987/.test(id);
    return {
      id: id,
      year: parseYear(raw.year),
      title: raw.title || raw.name || raw.label || "Arrival",
      quote: q.quote,
      source: q.source || raw.source || "",
      quotes: Array.isArray(raw.quotes) ? raw.quotes : [],
      uncertainty_note: raw.uncertainty_note || raw.uncertainty || "",
      lettering: letteringKey(raw.lettering || (raw.style && raw.style.lettering)),
      palette: (raw.palette || (raw.style && raw.style.palette) || {}),
      focus: { lat: focusC.lat, lon: focusC.lon, zoom: num(focusIn && (focusIn.zoom || focusIn.scale)) || (isCpl ? 150 : 140) },
      pullback: /settle|stay|hold/.test(pull) ? "settle" : (pull || (isCpl ? "settle" : "mediterranean")),
      route: route,
      monuments: monuments
    };
  }
  function normalizeArrivals(raw) {
    if (!raw) return [];
    const list = raw.arrivals || raw.items || (Array.isArray(raw) ? raw : [raw]);
    return (Array.isArray(list) ? list : []).map(normalizeArrival).filter(Boolean);
  }
  function loadArrivals(obj) {
    const list = normalizeArrivals(obj);
    if (!list.length) return state.arrivals;
    const byId = {};
    state.arrivals.forEach(function (a) { byId[a.id] = a; });
    list.forEach(function (a) { byId[a.id] = a; });
    state.arrivals = Object.keys(byId).map(function (k) { return byId[k]; });
    return state.arrivals;
  }


  const ERA_STYLE_ALIASES = {
    republic: "early-republic",
    empire: "principate",
    split: "western-fall",
    byzantine: "middle-byzantine",
    fall: "late-byzantine"
  };

  function palHex(pal, key) {
    if (!pal) return null;
    const v = pal[key];
    if (typeof v === "string") return v;
    if (v && typeof v === "object") return v.hex || v.color || v.value || null;
    return null;
  }
  function motifAllowed(motif, year) {
    const m = String(motif || "").toLowerCase();
    const y = year;
    if (/double[- ]headed eagle|double-eagle|palaiologan eagle/.test(m)) return y != null && y >= 1301;
    if (/tetragrammatic|four-beta|four beta|tetragram/.test(m)) return y != null && y >= 1301;
    if (/chi-?rho|labarum|staurogram/.test(m)) return y != null && y >= 312;
    if (/stirrup/.test(m)) return y != null && y >= 600;
    if (/varangian/.test(m)) return y != null && y >= 988;
    if (/horned helmet|straight-arm|roman salute|capitoline/.test(m)) return false;
    if (/lorica segmentata|segmentata/.test(m)) return y != null && y >= -15 && y <= 250;
    const rules = state.anachronisms || [];
    for (let i = 0; i < rules.length; i++) {
      const r = rules[i];
      if (!r || typeof r !== "object") continue;
      const name = String(r.motif || r.name || "").toLowerCase();
      if (!name || m.indexOf(name) < 0 && name.indexOf(m) < 0) continue;
      if (r.never) return false;
      if (r.not_before != null && (y == null || y < r.not_before)) return false;
      if (r.not_after != null && y != null && y > r.not_after) return false;
    }
    return true;
  }
  function styleForYear(y) {
    const era = typeof eraAt === "function" ? eraAt(y) : null;
    let id = era && era.id;
    if (!id && typeof themeForYear === "function") {
      const th = themeForYear.__base ? themeForYear.__base(y) : null;
      id = th && th.id;
    }
    const styles = state.eraStyles || {};
    return (id && styles[id]) || (id && styles[ERA_STYLE_ALIASES[id]]) || null;
  }

  function normalizeEraStyles(raw) {
    if (!raw || typeof raw !== "object") return { eras: {}, anachronisms: [], global: {} };
    let erasIn = raw.eras || raw.styles || null;
    const eras = {};
    if (Array.isArray(erasIn)) {
      erasIn.forEach(function (v) {
        if (v && typeof v === "object" && (v.id || v.key || v.name)) {
          const id = v.id || v.key;
          if (id === "split" || id === "empire") return;
          eras[id] = v;
        }
      });
    } else {
      if (!erasIn || Array.isArray(erasIn) || typeof erasIn !== "object") erasIn = raw;
      Object.keys(erasIn || {}).forEach(function (k) {
        if (k === "anachronisms" || k === "eras" || k === "styles" || k === "notes" || k === "global" || k === "title" || k === "version" || k === "purpose" || k === "updated") return;
        if (k === "split" || k === "empire") return;
        const v = erasIn[k];
        if (!v || typeof v !== "object") return;
        eras[k] = v;
      });
    }
    const anach = asArray(raw.anachronisms || raw.anachronism_list || (raw.global && raw.global.anachronisms_to_avoid_global) || []);
    return { eras: eras, anachronisms: anach, global: raw.global || {} };
  }
  function loadEraStyles(obj) {
    const n = normalizeEraStyles(obj);
    if (n.global && Object.keys(n.global).length) state.eraStyleGlobal = n.global;
    /* Official pack (typography / map_treatment / 12 narrative ids): drop stub keys. */
    const official = Object.keys(n.eras).some(function (k) {
      const v = n.eras[k];
      return v && (v.map_treatment || v.typography || v.startYear != null);
    });
    if (official) {
      delete state.eraStyles.split;
      delete state.eraStyles.empire;
      delete state.eraStyles.byzantine;
      delete state.eraStyles.republic;
    }
    Object.keys(n.eras).forEach(function (k) {
      const prev = state.eraStyles[k] || {};
      const inc = n.eras[k] || {};
      state.eraStyles[k] = Object.assign({}, prev, inc, {
        palette: Object.assign({}, prev.palette || {}, inc.palette || {}),
        motifs: inc.motifs || prev.motifs,
        typography: inc.typography || prev.typography,
        map_treatment: Object.assign({}, prev.map_treatment || {}, inc.map_treatment || {}),
        fonts: inc.fonts || inc.lettering || (inc.typography && inc.typography.display) || prev.fonts,
        materials: inc.materials || prev.materials
      });
    });
    if (n.anachronisms && n.anachronisms.length) state.anachronisms = n.anachronisms;
    applyEraStyle(state.year);
    return state.eraStyles;
  }

  function applyEraStyle(y) {
    const st = styleForYear(y);
    const pal = (st && st.palette) || {};
    const gold = palHex(pal, "secondary") || palHex(pal, "accent") || palHex(pal, "primary") || palHex(pal, "gold");
    const accent = palHex(pal, "accent") || palHex(pal, "primary");
    const deep = palHex(pal, "background") || palHex(pal, "deep");
    const ink = palHex(pal, "text") || palHex(pal, "ink");
    const root = document.documentElement;
    if (gold) root.style.setProperty("--gold", gold);
    if (accent) root.style.setProperty("--accent", accent);
    /* Don't paint the whole UI marble-white in the Principate; use background only as a marble highlight. */
    const typ = (st && st.typography) || {};
    const typText = [typ.display || "", typ.body || "", typ.notes || "", st && st.fonts || ""].join(" ");
    const greek = /GFS Didot|GFS Neohellenic|greek/i.test(typText) || !!(st && /byzantine|justinian/i.test(st.id || ""));
    const uncial = (y != null && y >= 312) && /Uncial/i.test(typText);
    document.body.classList.toggle("lettering-byzantine-greek", !!greek);
    document.body.classList.toggle("lettering-roman-capitals", !greek);
    document.body.classList.toggle("lettering-uncial", !!uncial);
    document.body.classList.toggle("palette-byzantine", !!greek);
    const mt = (st && st.map_treatment) || {};
    const tint = mt.parchment_tint || mt.parchment || null;
    const glow = mt.border_glow || mt.glow || null;
    if (tint) root.style.setProperty("--parchment", tint);
    if (glow) root.style.setProperty("--border-glow", glow);
    const era = typeof eraAt === "function" ? eraAt(y) : null;
    document.body.setAttribute("data-era", (era && era.id) || (st && st.id) || "");
    /* Motif flags for banners / icons — hard gates. */
    document.body.classList.toggle("motif-double-eagle", motifAllowed("double-headed eagle", y));
    document.body.classList.toggle("motif-labarum", motifAllowed("labarum", y));
    document.body.classList.toggle("motif-varangian", motifAllowed("varangian", y));
    document.body.classList.toggle("motif-segmentata", motifAllowed("lorica segmentata", y));
  }

  function findArrival(idOrYear) {
    if (idOrYear == null) return null;
    const s = String(idOrYear);
    let a = state.arrivals.find(function (x) { return x.id === s || (x.title && x.title.toLowerCase() === s.toLowerCase()); });
    if (a) return a;
    const y = parseYear(idOrYear);
    if (y != null) a = state.arrivals.find(function (x) { return x.year === y; });
    return a || null;
  }
  function arrivalVoice(id) {
    const V = state.voice || {};
    const pack = V.arrivals || {};
    return pack[id] || pack[String(id)] || null;
  }
  function applyArrivalStyle(arr) {
    document.body.classList.remove("lettering-roman-capitals", "lettering-byzantine-greek", "palette-byzantine");
    if (!arr) return;
    const letter = letteringKey(arr.lettering) || "";
    if (/byzantine|greek|uncial/i.test(letter)) document.body.classList.add("lettering-byzantine-greek", "palette-byzantine");
    else document.body.classList.add("lettering-roman-capitals");
    const pal = arr.palette || {};
    if (pal.gold) document.documentElement.style.setProperty("--gold", pal.gold);
    if (pal.deep) document.documentElement.style.setProperty("--bg", pal.deep);
  }
  function showArrivalCaption(arr, label, extraQuote) {
    const el = $("#arrivalCaption");
    if (!el) return;
    const lab = label || (arr && arr.title) || "";
    const quote = (extraQuote && extraQuote.text) || (arr && arr.quote) || "";
    const src = (extraQuote && extraQuote.source) || (arr && arr.source) || "";
    const unc = arr && arr.uncertainty_note;
    el.innerHTML = (lab ? "<div class='cap-label'>" + esc(lab) + "</div>" : "") +
      (quote ? "<div>" + esc(quote) + "</div>" : "") +
      (src ? "<div class='cap-src'>" + esc(src) + "</div>" : "") +
      (unc ? "<div class='cap-src'>" + esc(unc) + "</div>" : "");
    el.classList.toggle("on", !!(quote || lab));
  }
  function hideArrivalCaption() {
    const el = $("#arrivalCaption");
    if (el) el.classList.remove("on");
  }
  function quoteForCue(arr, ev) {
    if (!arr || !Array.isArray(arr.quotes)) return null;
    if (ev === "quote_card" || ev === "trajans_forum_reveal" || ev === "baptism_rus") {
      const hit = arr.quotes.find(function (q) {
        const t = ((q && (q.text || q.quote)) || "") + " " + ((q && q.source) || "");
        if (ev === "trajans_forum_reveal") return /16\.10\.15|forum of trajan/i.test(t);
        if (ev === "quote_card" || ev === "baptism_rus") return /heaven or on earth|primary chronicle|povest/i.test(t);
        return false;
      });
      if (hit) return { text: hit.text || hit.quote, source: hit.source };
    }
    return null;
  }

  function zoomToScale(z) {
    if (z == null || !isFinite(z)) return state.camHome.scale * 1.2;
    if (z < 8) return state.camHome.scale * z;
    return clamp(z, 16, 280);
  }
  function easeHeavy(t) {
    t = clamp(t, 0, 1);
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }
  function camTo(from, to, t) {
    const k = (window.RomaMotion && RomaMotion.Ease) ? RomaMotion.Ease.camera(t) : easeHeavy(t);
    state.cam.lon = lerp(from.lon, to.lon, k);
    state.cam.lat = lerp(from.lat, to.lat, k);
    const s0 = Math.max(1e-6, from.scale), s1 = Math.max(1e-6, to.scale || from.scale);
    state.cam.scale = Math.exp(lerp(Math.log(s0), Math.log(s1), k));
  }

  function normName(s) {
    return String(s || "").toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  }
  function namesOverlap(a, b) {
    const x = normName(a), y = normName(b);
    if (!x || !y) return false;
    if (x === y || x.indexOf(y) >= 0 || y.indexOf(x) >= 0) return true;
    const xs = x.split(" ").filter(function (t) { return t.length > 2; });
    const ys = y.split(" ").filter(function (t) { return t.length > 2; });
    if (!xs.length || !ys.length) return false;
    return xs.every(function (t) { return ys.some(function (u) { return u === t || u.indexOf(t) === 0 || t.indexOf(u) === 0; }); }) ||
      ys.every(function (t) { return xs.some(function (u) { return u === t || u.indexOf(t) === 0 || t.indexOf(u) === 0; }); });
  }
  function eventTokens(ev) {
    return normName(String(ev || "").replace(/_reveal|_route|_card|_rus/g, " ").replace(/_/g, " "))
      .split(" ").filter(function (t) { return t.length > 2 && t !== "the"; })
      .map(function (t) { return t.replace(/s$/, ""); });
  }
  function framingPoints(arr) {
    const out = [];
    (arr.monuments || []).forEach(function (m) {
      out.push({ kind: "monument", name: m.name, lat: m.lat, lon: m.lon, zoom: m.zoom || 155, label: m.name });
    });
    (arr.route || []).forEach(function (w) {
      out.push({ kind: "waypoint", name: w.label, lat: w.lat, lon: w.lon, zoom: w.zoom || 100, label: w.label, cue_event: w.cue_event });
    });
    return out;
  }
  function pointToCam(p, ev) {
    let z = p.zoom;
    if (ev === "dome_reveal") z = Math.max(z || 0, 200);
    else if (ev === "rome_reveal") z = 78;
    else if (ev === "quote_card" || ev === "baptism_rus") z = Math.min(z || 150, 140);
    else if (ev === "dnieper_route" || ev === "bosporus_reveal") z = z || 42;
    else if (ev === "golden_horn_reveal" || ev === "walls_reveal" || ev === "milvian_bridge") z = z || 120;
    else z = z || 155;
    return { lon: p.lon, lat: p.lat, scale: zoomToScale(z), label: p.label || p.name || "" };
  }
  function romeOverview(arr) {
    const mons = (arr && arr.monuments) || [];
    const inner = mons.filter(function (m) {
      return m.lat > 41.85 && m.lat < 41.92 && m.lon > 12.46 && m.lon < 12.51;
    });
    const set = inner.length ? inner : mons;
    if (set.length) {
      const lat = set.reduce(function (s, m) { return s + m.lat; }, 0) / set.length;
      const lon = set.reduce(function (s, m) { return s + m.lon; }, 0) / set.length;
      return { lon: lon, lat: lat, scale: zoomToScale(78), label: "Rome" };
    }
    return { lon: 12.485, lat: 41.895, scale: zoomToScale(78), label: "Rome" };
  }
  function resolveCueFraming(arr, rec) {
    if (!arr) return null;
    const ev = (rec && (rec.event || rec.cue_event || rec.name)) || "";
    const mon = (rec && rec.monument) || "";
    const pts = framingPoints(arr);

    /* 1. Exact monument name from the cue's `monument` field. */
    if (mon) {
      const exact = (arr.monuments || []).find(function (m) { return m.name === mon; });
      if (exact) return pointToCam({ name: exact.name, lat: exact.lat, lon: exact.lon, zoom: exact.zoom || (ev === "dome_reveal" ? 200 : 155), label: exact.name }, ev);
      const fuzzy = pts.find(function (p) { return namesOverlap(p.name, mon); });
      if (fuzzy) return pointToCam(fuzzy, ev);
    }
    /* 2. cue_event on a waypoint. */
    if (ev) {
      const byCue = (arr.route || []).find(function (w) { return w.cue_event && w.cue_event === ev; });
      if (byCue) return pointToCam({ name: byCue.label, lat: byCue.lat, lon: byCue.lon, zoom: byCue.zoom || 130, label: byCue.label }, ev);
    }
    /* 3. Token overlap against monument names and waypoint labels. */
    const toks = eventTokens(ev);
    if (toks.length) {
      let best = null, bestScore = 0;
      pts.forEach(function (p) {
        const n = normName(p.name);
        let score = 0;
        toks.forEach(function (t) { if (n.indexOf(t) >= 0) score += t.length; });
        if (score > bestScore) { bestScore = score; best = p; }
      });
      if (best && bestScore >= 4) return pointToCam(best, ev);
    }
    /* 4. Generic built-in / last-resort framing so a cue never fails silently. */
    if (ev === "rome_reveal") return romeOverview(arr);
    if (state.lastCueFraming && (ev === "dome_reveal" || ev === "quote_card" || ev === "baptism_rus")) {
      const last = Object.assign({}, state.lastCueFraming);
      if (ev === "dome_reveal") last.scale = zoomToScale(200);
      if (ev === "quote_card" || ev === "baptism_rus") last.scale = Math.min(last.scale, zoomToScale(140));
      return last;
    }
    if (arr.focus && arr.focus.lat != null) {
      return { lon: arr.focus.lon, lat: arr.focus.lat, scale: zoomToScale(arr.focus.zoom || 130), label: arr.title || "" };
    }
    const lastWp = (arr.route || []).filter(function (w) { return w.filmed !== false; }).slice(-1)[0];
    if (lastWp) return pointToCam(lastWp, ev);
    return null;
  }

  function filmedStart(arr) {
    const route = (arr && arr.route) || [];
    const filmed = route.filter(function (w) { return w.filmed !== false; });
    return filmed[0] || route[0] || null;
  }

  function easeCameraTo(to, ms) {
    if (!to) return;
    state.lastCueFraming = to;
    const from = { lon: state.cam.lon, lat: state.cam.lat, scale: state.cam.scale };
    const dur = ms || (window.RomaMotion ? RomaMotion.flyToDuration(from, to, { w: state.w, h: state.h }) : (state.reduced ? 400 : 900));
    const t0 = performance.now();
    const fly = function (now) {
      const t = clamp((now - t0) / dur, 0, 1);
      camTo(from, to, t);
      draw();
      if (t < 1 && state.arrivalAnim && state.arrivalAnim.fly === fly) requestAnimationFrame(fly);
    };
    if (state.arrivalAnim) state.arrivalAnim.fly = fly;
    requestAnimationFrame(fly);
  }

  function playArrival(idOrYear, opts) {
    const arr = findArrival(idOrYear);
    if (!arr || (!(arr.route && arr.route.length) && !(arr.monuments && arr.monuments.length))) return false;
    opts = opts || {};
    if (arr.year != null && !opts.keepYear) setYear(arr.year, { silent: true, skipBattles: true, skipFacts: true });
    applyArrivalStyle(arr);
    applyEraStyle(arr.year || state.year);
    const rec = opts.rec || arrivalVoice(arr.id) || null;
    const startPt = filmedStart(arr);
    if (startPt && !opts.keepCamera) {
      state.cam.lon = startPt.lon;
      state.cam.lat = startPt.lat;
      state.cam.scale = zoomToScale(startPt.zoom || 50);
    }
    const pts = ((arr.route || []).filter(function (w) { return w.filmed !== false; })).map(function (w) {
      return { lon: w.lon, lat: w.lat, scale: zoomToScale(w.zoom), label: w.label, cue_event: w.cue_event, note: w.note };
    });
    const hasCues = !!(rec && rec.cues && rec.cues.length);
    state.arrivalAnim = {
      arr: arr,
      rec: rec,
      pts: pts,
      i: 0,
      from: { lon: state.cam.lon, lat: state.cam.lat, scale: state.cam.scale },
      to: pts[0] || null,
      t0: null,
      segMs: Math.max(900, (opts.duration || 8000) / Math.max(pts.length, 1)),
      waitingForCue: hasCues && !opts.timed,
      timed: !!opts.timed || !hasCues,
      done: false,
      pullback: arr.pullback,
      onDone: opts.onDone || null,
      fly: null
    };
    state.lastCueFraming = pts[0] ? { lon: pts[0].lon, lat: pts[0].lat, scale: pts[0].scale, label: pts[0].label } : null;
    showArrivalCaption(arr, startPt && startPt.label);
    draw();
    if (!opts.silent) startArrivalVoice(arr, rec, opts);
    if (!state.arrivalAnim.waitingForCue) startArrivalSeg();
    requestAnimationFrame(tickArrival);
    /* If cues never arrive, fall back to a timed flight along the filmed route. */
    if (hasCues && !opts.timed) {
      cueTimers.push(setTimeout(function () {
        if (state.arrivalAnim && state.arrivalAnim.arr === arr && !state.arrivalAnim.done && state.arrivalAnim.waitingForCue && state.arrivalAnim.i === 0) {
          state.arrivalAnim.timed = true;
          state.arrivalAnim.waitingForCue = false;
          startArrivalSeg();
        }
      }, 4000));
    }
    post("rome-atlas/arrival", { id: arr.id, action: "start" });
    return true;
  }

  function startArrivalVoice(arr, rec, opts) {
    const used = rec || arrivalVoice(arr.id);
    if (!used && !(opts && opts.kind === "title_card")) return;
    const kind = (opts && opts.kind) || "arrival";
    const id = (kind === "title_card") ? "title_card" : arr.id;
    startVoice({ kind: kind, id: id, year: arr.year, title: (used && used.title) || arr.title, rec: used || rec, action: "start" });
    const audio = $("#voiceAudio");
    /* v8: no audio.onended here. The single 'ended' listener (apOnEnded) finishes the title or arrival. */
    if (state.muted || !audio) scheduleArrivalFallback(used || rec);
  }
  function scheduleArrivalFallback(rec) {
    const cues = (rec && rec.cues) || [];
    const dur = recDuration(rec) || 50;
    cues.forEach(function (c) {
      const sec = cueSeconds(c);
      if (sec == null) return;
      cueTimers.push(setTimeout(function () { cue(c); }, sec * 1000));
    });
    cueTimers.push(setTimeout(function () {
      if (state.titleActive) finishTitle(true);
      else finishArrival();
    }, (dur + 0.4) * 1000));
  }

  function startArrivalSeg() {
    const a = state.arrivalAnim;
    if (!a || a.i >= a.pts.length) return finishArrival();
    a.from = { lon: state.cam.lon, lat: state.cam.lat, scale: state.cam.scale };
    a.to = a.pts[a.i];
    a.t0 = null;
    a.waitingForCue = false;
    if (a.to && a.to.label) showArrivalCaption(a.arr, a.to.label);
  }

  function tickArrival(now) {
    const a = state.arrivalAnim;
    if (!a || a.done) return;
    if (a.waitingForCue || a.fly) { requestAnimationFrame(tickArrival); return; }
    if (!a.timed) { requestAnimationFrame(tickArrival); return; }
    if (!a.to) return finishArrival();
    if (a.t0 == null) a.t0 = now;
    const t = clamp((now - a.t0) / a.segMs, 0, 1);
    camTo(a.from, a.to, t);
    draw();
    if (t >= 1) {
      a.i += 1;
      if (a.i >= a.pts.length) return finishArrival();
      const next = a.pts[a.i];
      if (next && next.cue_event && !a.timed) {
        a.waitingForCue = true;
        a.from = { lon: state.cam.lon, lat: state.cam.lat, scale: state.cam.scale };
        a.to = next;
        requestAnimationFrame(tickArrival);
        return;
      }
      startArrivalSeg();
    }
    requestAnimationFrame(tickArrival);
  }

  function goToArrivalWaypoint(cueName) {
    const a = state.arrivalAnim;
    if (!a) return false;
    const idx = a.pts.findIndex(function (p) { return p.cue_event && p.cue_event === cueName; });
    if (idx < 0) return false;
    a.i = idx;
    a.waitingForCue = false;
    a.timed = false;
    startArrivalSeg();
    return true;
  }

  function finishArrival() {
    const a = state.arrivalAnim;
    if (!a || a.done) return;
    a.done = true;
    const arr = a.arr;
    showArrivalCaption(arr, arr.title);
    if (arr.pullback !== "settle" && !state.titleActive) {
      const home = { lon: state.camHome.lon, lat: state.camHome.lat, scale: state.camHome.scale };
      const from = { lon: state.cam.lon, lat: state.cam.lat, scale: state.cam.scale };
      const t0 = performance.now();
      const fly = function (now) {
        const t = clamp((now - t0) / 2800, 0, 1);
        camTo(from, home, t);
        draw();
        if (t < 1) requestAnimationFrame(fly);
        else { hideArrivalCaption(); post("rome-atlas/arrival", { id: arr.id, action: "end" }); }
      };
      requestAnimationFrame(fly);
    } else {
      post("rome-atlas/arrival", { id: arr.id, action: "end" });
    }
    if (a.onDone) a.onDone(arr);
    state.arrivalAnim = null;
  }

  function cue(nameOrObj) {
    if (nameOrObj == null || nameOrObj === "") return false;
    const rec = (typeof nameOrObj === "object") ? nameOrObj : { event: String(nameOrObj) };
    const ev = rec.event || rec.cue_event || rec.name || "";
    post("rome-atlas/cue", { event: ev, cue_event: ev, monument: rec.monument || "", source: "api" });

    if (ev === "title_roma_rise") {
      const r = $("#romaTitle");
      const w = $("#romaWrap");
      if (r) r.classList.add("rise");
      if (w) w.classList.add("sweep");
      return true;
    }
    if (ev === "she_wolf_reveal") {
      const wolf = $("#sheWolfCoin");
      if (wolf) {
        wolf.classList.add("on");
        setTimeout(function () { wolf.classList.remove("on"); }, 4200);
      }
      return true;
    }
    if (ev === "begin_timeline") {
      if (state.titleActive) finishTitle(true);
      else finishArrival();
      return true;
    }
    if (ev === "rome_reveal") {
      const bloom = $("#cityBloom");
      if (bloom) { bloom.classList.add("on"); setTimeout(function () { bloom.classList.remove("on"); }, 3200); }
    }
    if (ev === "quote_card") {
      const arr = (state.arrivalAnim && state.arrivalAnim.arr) || findArrival("constantinople-987");
      const q = quoteForCue(arr, ev) || (arr && { text: arr.quote, source: arr.source });
      if (arr) showArrivalCaption(arr, arr.title, q);
    }

    let arr = state.arrivalAnim && state.arrivalAnim.arr;
    if (!arr) {
      arr = state.arrivals.find(function (ar) {
        if (rec.monument && (ar.monuments || []).some(function (m) { return m.name === rec.monument; })) return true;
        if (ev && (ar.route || []).some(function (w) { return w.cue_event === ev; })) return true;
        return false;
      }) || null;
    }
    const to = resolveCueFraming(arr, rec);
    if (to) {
      if (state.arrivalAnim) state.arrivalAnim.waitingForCue = false;
      if (to.label) showArrivalCaption(arr, to.label, quoteForCue(arr, ev));
      easeCameraTo(to, state.reduced ? 400 : 2000);
      return true;
    }
    return ev === "rome_reveal" || ev === "quote_card";
  }

  /* ---- Title screen ---- */
  function getTitleCard() {
    return (state.voice && state.voice.title_card) || null;
  }
  function showTitleScreen() {
    const rec = getTitleCard() || {};
    const kicker = $("#titleKicker");
    if (kicker && rec.framing) kicker.textContent = rec.framing;
    const ts = $("#titleScreen");
    if (ts) { ts.classList.remove("off", "hiding"); }
    document.body.classList.add("title-mode");
    document.body.classList.remove("epilogue-mode", "title-flying");
    const epi = $("#epilogueScreen");
    if (epi) epi.classList.add("off");
    state.titleActive = true;
    state.titlePlaying = false;
    const r = $("#romaTitle");
    if (r) r.classList.remove("rise");
    const w = $("#romaWrap");
    if (w) w.classList.remove("sweep");
    /* Backdrop is the 357 adventus year (Aurelian Walls stand; title audio is the 357 arrival). */
    setYear(357, { silent: true, skipBattles: true, skipFacts: true });
    fitCam();
    const start = filmedStart(findArrival("rome-357"));
    if (start) {
      state.cam.lon = start.lon; state.cam.lat = start.lat; state.cam.scale = zoomToScale((start.zoom || 50) * 0.7);
    } else {
      state.cam.scale = state.camHome.scale * 0.78;
      state.cam.lon = 16; state.cam.lat = 38.5;
    }
    applyArrivalStyle(findArrival("rome-357"));
    const begin = $("#btnBegin");
    if (begin) begin.textContent = "Enter";
    draw();
    post("rome-atlas/title", { action: "show" });
  }
  function beginTitle() {
    if (!state.titleActive) return;
    finishTitle(true);
    return;
    if (state.titlePlaying) { finishTitle(false); return; }
    state.titlePlaying = true;
    document.body.classList.add("title-flying");
    const rec = getTitleCard() || arrivalVoice("rome-357") || {};
    const dur = recDuration(rec) || 52.78;
    const begin = $("#btnBegin");
    if (begin) begin.textContent = "Skip";
    playArrival("rome-357", {
      rec: rec,
      kind: "title_card",
      keepYear: true,
      onDone: function () { /* hold until begin_timeline or audio end */ }
    });
    post("rome-atlas/title", { action: "begin", duration: dur, clip: (rec && rec.audio) || "audio/title_card.mp3" });
  }

  const _voiceRecord = voiceRecord;
  voiceRecord = function (kind, id, year) {
    if (kind === "title_card") return getTitleCard() || arrivalVoice("rome-357");
    if (kind === "arrival") return arrivalVoice(id) || (id === "rome-357" ? getTitleCard() : null);
    return _voiceRecord(kind, id, year);
  };

  function finishTitle(startEra) {
    if (!state.titleActive) return;
    state.titleActive = false;
    state.titlePlaying = false;
    document.body.classList.remove("title-flying");
    const audio = $("#voiceAudio");
    if (audio) { audio.onended = null; try { audio.pause(); } catch (e) {} }
    if (state.arrivalAnim) { state.arrivalAnim.onDone = null; state.arrivalAnim.done = true; state.arrivalAnim = null; }
    const ts = $("#titleScreen");
    if (ts) ts.classList.add("hiding");
    document.body.classList.remove("title-mode");
    hideArrivalCaption();
    setTimeout(function () { if (ts) ts.classList.add("off"); }, 180);
    post("rome-atlas/title", { action: "end" });
    if (startEra !== false) goStop(0, true);
  }

  /* ---- 1453 epilogue ---- */
  function showEpilogue() {
    const el = $("#epilogueScreen");
    if (!el) return;
    document.body.classList.add("epilogue-mode", "lettering-byzantine-greek", "palette-byzantine");
    el.classList.remove("off", "hiding");
    post("rome-atlas/epilogue", { action: "show", year: 1453 });
  }
  function startConstantinopleClose() {
    const from = { lon: state.cam.lon, lat: state.cam.lat, scale: state.cam.scale };
    const to = { lon: 28.98, lat: 41.01, scale: 160 };
    const t0 = performance.now();
    const bloom = $("#cityBloom");
    if (bloom) bloom.classList.add("on");
    const step = function (now) {
      const t = clamp((now - t0) / 2800, 0, 1);
      camTo(from, to, t);
      draw();
      if (t < 1) requestAnimationFrame(step);
      else {
        if (bloom) bloom.classList.remove("on");
        showEpilogue();
      }
    };
    requestAnimationFrame(step);
  }
  function restartAtlas() {
    const epi = $("#epilogueScreen");
    if (epi) { epi.classList.add("hiding"); setTimeout(function () { epi.classList.add("off"); }, 1000); }
    document.body.classList.remove("epilogue-mode");
    hideArrivalCaption();
    showTitleScreen();
  }

  const __goStop = goStop;
  goStop = function (i, fromNav) {
    const stops = state.stops.length ? state.stops : buildStops();
    if (!stops.length) return;
    i = clamp(i, 0, stops.length - 1);
    const s = stops[i];
    if (s && s.type === "arrival") {
      state.stopIndex = i;
      setYear(s.year, { silent: true, skipBattles: true, skipFacts: true });
      showArrivalCaption(s.arrival, s.arrival && s.arrival.title);
      if (fromNav && state.voiceAutoplay) playArrival(s.arrival.id);
      else if (s.arrival && s.arrival.focus) {
        applyArrivalStyle(s.arrival);
        state.cam.lon = s.arrival.focus.lon;
        state.cam.lat = s.arrival.focus.lat;
        state.cam.scale = zoomToScale(s.arrival.focus.zoom);
        draw();
      }
      post("rome-atlas/stop", { index: i, type: s.type, year: s.year, key: s.key });
      /* Constantinople close stays on 1453; arrivals do not trigger it. */
      return;
    }
    const prevYear = state.year;
    __goStop(i, fromNav);
    if (s && s.year === 1453 && fromNav) {
      /* original goStop already ran; close screen is hooked below */
    }
  };

  const __buildStops = buildStops;
  buildStops = function () {
    const stops = __buildStops() || [];
    (state.arrivals || []).forEach(function (arr) {
      if (arr.year == null) return;
      const key = "arrival:" + arr.id;
      if (stops.some(function (s) { return s.key === key; })) return;
      stops.push({ type: "arrival", year: arr.year, key: key, arrival: arr });
    });
    stops.sort(function (a, b) { return yearToIndex(a.year) - yearToIndex(b.year) || String(a.key).localeCompare(b.key); });
    state.stops = stops;
    return stops;
  };

  /* When Next/Back lands on AD 1453 (the last era or a 1453 stop), play the close. */
  const __goStopEnd = goStop;
  goStop = function (i, fromNav) {
    __goStopEnd(i, fromNav);
    const s = state.stops[state.stopIndex];
    if (s && s.year === 1453 && fromNav && s.type !== "arrival" && !state.titleActive) {
      startConstantinopleClose();
    }
  };

  function hookFireVoiceCue() {
    const _fireVoiceCue = typeof fireVoiceCue === "function" ? fireVoiceCue : null;
    if (!_fireVoiceCue) return;
    fireVoiceCue = function (c, fallback) {
      _fireVoiceCue(c, fallback);
      if (c) cue(c);
    };
  }
  hookFireVoiceCue();

  const __setYear = setYear;
  setYear = function (y, opts) {
    opts = opts || {};
    if (!opts.keepSync && state.syncRun && typeof stopNarrationSync === "function") stopNarrationSync();
    __setYear(y, opts);
    applyEraStyle(y);
  };

  const _loadAll = loadAll;
  loadAll = async function () {
    await _loadAll();
    const inlineA = readInline("arrivals");
    const inlineE = readInline("era-styles");
    if (inlineA) loadArrivals(inlineA);
    if (inlineE) loadEraStyles(inlineE);
    try {
      const [a, e] = await Promise.all([tryFetch("arrivals.json"), tryFetch("era-styles.json")]);
      if (a) loadArrivals(a);
      if (e) loadEraStyles(e);
    } catch (err) { /* offline / file:// */ }
    if (typeof ingestVoice === "function" && state.voice && voiceScriptsData()) {
      /* arrivals already ingested if voice was loaded; nothing else */
    }
    buildStops();
  };
  function voiceScriptsData() { return state.voice; }

  const _ingestVoiceBookends = ingestVoice;
  ingestVoice = function (data) {
    _ingestVoiceBookends(data);
    if (!data || typeof data !== "object") return;
    if (!state.voice) state.voice = {};
    state.voice.title_card = data.title_card || state.voice.title_card || null;
    state.voice.arrivals = data.arrivals || state.voice.arrivals || {};
  };

  const __onMessage = typeof onMessage === "function" ? onMessage : function () {};
  onMessage = function (e) {
    __onMessage(e);
    const m = e && e.data;
    if (!m || typeof m !== "object") return;
    const t = String(m.type || m.action || "").replace(/^rome-atlas\//, "");
    if (t === "playArrival") playArrival(m.id || m.year);
    else if (t === "loadArrivals" && m.data) loadArrivals(m.data);
    else if (t === "loadEraStyles" && m.data) loadEraStyles(m.data);
    else if (t === "cue") cue(m.name || m.event || m.cue_event || m);
    else if (t === "restart") restartAtlas();
  };
  window.addEventListener("message", onMessage);


  if (!themeForYear.__eraStyled) {
    const _themeForYear = themeForYear;
    themeForYear = function (y) {
      const th = _themeForYear(y);
      const st = (state.eraStyles || {})[((typeof eraAt === "function" && eraAt(y)) || {}).id] ||
        (state.eraStyles || {})[ERA_STYLE_ALIASES[th.id]] || styleForYear(y);
      const mt = (st && st.map_treatment) || {};
      const pal = (st && st.palette) || {};
      if (mt.parchment_tint) th.land = mt.parchment_tint;
      const g = mt.border_glow || palHex(pal, "secondary") || palHex(pal, "accent");
      if (g) th.accent = g;
      return th;
    };
    themeForYear.__eraStyled = true;
    themeForYear.__base = _themeForYear;
  }

  function bindBookends() {
    const b = $("#btnBegin");
    if (b) b.addEventListener("click", beginTitle);
    const sk = $("#btnTitleSkip");
    if (sk) sk.addEventListener("click", function (ev) { ev.stopPropagation(); finishTitle(true); });
    const ts = $("#titleScreen");
    if (ts) ts.addEventListener("click", function (e) {
      if (e.target && (e.target.id === "btnBegin" || e.target.id === "btnTitleSkip" || (e.target.closest && e.target.closest("button")))) return;
      finishTitle(true);
    });
    if (ts) ts.addEventListener("pointerdown", function () {
      try { localStorage.setItem("roma-atlas-visited", "1"); } catch (e) {}
    });
    const rs = $("#btnRestart");
    if (rs) rs.addEventListener("click", restartAtlas);
  }

  /* ---------- background music ---------- */
  var ERA_MUSIC_IDS = ["founding-legend","kingdom","early-republic","mediterranean-expansion","late-republic","principate","crisis","tetrarchy-constantine","western-fall","justinian","middle-byzantine","late-byzantine"];
  var MUSIC_XFADE_MS = 2500, MUSIC_BASE = 0.33, MUSIC_LS = "roma-atlas-music";

  function defaultMusicManifest() {
    var tracks = { battle: "music/battle.mp3", title: "music/title.mp3", arrival_constantinople: "music/arrival_constantinople.mp3" };
    ERA_MUSIC_IDS.forEach(function (id) { tracks["era_" + id] = "music/era_" + id + ".mp3"; });
    return { tracks: tracks, volume: MUSIC_BASE };
  }
  function readMusicPref() {
    try {
      var v = localStorage.getItem(MUSIC_LS);
      if (v === "0" || v === "false") return false;
      if (v === "1" || v === "true") return true;
    } catch (e) {}
    return true;
  }
  function saveMusicPref() {
    try { localStorage.setItem(MUSIC_LS, state.musicOn ? "1" : "0"); } catch (e) {}
  }

  state.musicOn = readMusicPref();
  state.musicVolume = MUSIC_BASE;
  state.musicUnlocked = false;
  state.musicManifest = defaultMusicManifest();
  state.musicTrack = null;
  state.voicePending = false;
  state.musicDuckDb = -22;
  state.musicDuckInMs = 600;
  state.musicDuckOutMs = 1200;

  function ensureMusicEls() {
    var a = $("#musicA"), b = $("#musicB");
    if (!a) { a = document.createElement("audio"); a.id = "musicA"; a.preload = "none"; a.loop = true; (document.body || document.documentElement).appendChild(a); }
    if (!b) { b = document.createElement("audio"); b.id = "musicB"; b.preload = "none"; b.loop = true; (document.body || document.documentElement).appendChild(b); }
    a.loop = true; b.loop = true;
    a.setAttribute("playsinline", ""); b.setAttribute("playsinline", "");
    return [a, b];
  }
  var _mEls = ensureMusicEls();
  var musicCh = [{ el: _mEls[0], gain: 0 }, { el: _mEls[1], gain: 0 }];
  var musicFront = 0, musicFade = null, musicDuck = { value: 0, from: 0, to: 0, t0: 0, dur: 600 }, musicMixRaf = 0;
  var musicMissing = {}, musicLoadGen = 0;

  function hintTrack(block) {
    if (!block || typeof block !== "object") return null;
    var t = block.track || block.file || block.src || block.audio || block.clip || block.path;
    return (typeof t === "string" && t) ? t : null;
  }
  function hintVolume(block) {
    if (!block || typeof block !== "object") return null;
    var v = block.volume != null ? block.volume : block.gain;
    if (v != null && isFinite(+v)) return Math.max(0, Math.min(1, +v));
    return null;
  }
  function musicBlockFor(key) {
    var g = (state.eraStyleGlobal && state.eraStyleGlobal.music) || {};
    if (!key) return g;
    if (key === "battle") return g.battle || null;
    if (key === "title" || key === "arrival_constantinople") return g[key] || g.title || null;
    if (key.indexOf("era_") === 0) {
      var st = (state.eraStyles && state.eraStyles[key.slice(4)]) || {};
      return st.music || null;
    }
    return null;
  }
  function applyMusicStyleHints() {
    var g = (state.eraStyleGlobal && state.eraStyleGlobal.music) || {};
    var d = g.ducking || {};
    var db = d.level_under_narration_db;
    if (Array.isArray(db) && db.length) {
      var nums = db.map(Number).filter(isFinite);
      if (nums.length) state.musicDuckDb = (Math.min.apply(null, nums) + Math.max.apply(null, nums)) / 2;
    } else if (db != null && isFinite(+db)) state.musicDuckDb = +db;
    if (d.fade_down_when_clip_starts_s != null && isFinite(+d.fade_down_when_clip_starts_s)) state.musicDuckInMs = Math.max(0, +d.fade_down_when_clip_starts_s * 1000);
    if (d.fade_back_s != null && isFinite(+d.fade_back_s)) state.musicDuckOutMs = Math.max(0, +d.fade_back_s * 1000);
  }
  function baseMusicVol() {
    var key = state.musicTrack || desiredMusicTrack();
    var v = hintVolume(musicBlockFor(key));
    if (v != null) return v;
    return state.musicVolume;
  }
  function musicEffVol() {
    var base = baseMusicVol();
    var db = state.musicDuckDb != null ? state.musicDuckDb : -22;
    // db is the music level relative to the narration (beds ~-18.4 LUFS, voice ~-16.6 LUFS)
    var ducked = Math.min(base, Math.pow(10, (db + 1.8) / 20));
    return base + (ducked - base) * musicDuck.value;
  }
  function applyMusicVol() {
    var ev = state.musicUnlocked ? musicEffVol() : 0;
    musicCh.forEach(function (ch) {
      var v = ev * ch.gain;
      if (v < 0) v = 0;
      if (v > 1) v = 1;
      try { ch.el.volume = v; } catch (e) {}
      if (ch.gain <= 0.0001 && v <= 0.0001 && !ch.el.paused) {
        try { ch.el.pause(); } catch (e2) {}
      }
    });
  }
  function tickMusicMix(now) {
    var busy = false;
    if (musicFade) {
      var t = Math.min(1, (now - musicFade.t0) / musicFade.dur);
      if (musicFade.toSilent) {
        musicFade.out.gain = musicFade.out0 * (1 - t);
        musicFade.in.gain = musicFade.in0 * (1 - t);
        if (t >= 1) {
          musicFade.out.gain = 0;
          musicFade.in.gain = 0;
          try { musicFade.out.el.pause(); } catch (e) {}
          try { musicFade.in.el.pause(); } catch (e2) {}
          musicFade = null;
        } else busy = true;
      } else {
        var k = t;
        musicFade.out.gain = musicFade.out0 * Math.cos(k * Math.PI / 2);
        musicFade.in.gain = musicFade.in0 + (1 - musicFade.in0) * Math.sin(k * Math.PI / 2);
        if (t >= 1) {
          musicFade.out.gain = 0;
          musicFade.in.gain = 1;
          try { if (!musicFade.out.el.paused) musicFade.out.el.pause(); } catch (e) {}
          musicFront = musicFade.inIdx;
          musicFade = null;
        } else busy = true;
      }
    }
    if (musicDuck.to !== musicDuck.value) {
      var td = Math.min(1, (now - musicDuck.t0) / Math.max(1, musicDuck.dur));
      musicDuck.value = musicDuck.from + (musicDuck.to - musicDuck.from) * td;
      if (td >= 1) musicDuck.value = musicDuck.to;
      else busy = true;
    }
    applyMusicVol();
    musicMixRaf = busy ? requestAnimationFrame(tickMusicMix) : 0;
  }
  function kickMusicMix() {
    if (!musicMixRaf) musicMixRaf = requestAnimationFrame(tickMusicMix);
  }
  function setMusicDuck(on) {
    var to = on ? 1 : 0;
    if (musicDuck.to === to && Math.abs(musicDuck.value - to) < 0.001) return;
    musicDuck.from = musicDuck.value;
    musicDuck.to = to;
    musicDuck.dur = on ? (state.musicDuckInMs || 600) : (state.musicDuckOutMs || 1200);
    musicDuck.t0 = performance.now();
    kickMusicMix();
  }
  function narrationPlaying() {
    var a = $("#voiceAudio");
    if (state.muted || !a) return false;
    if (state.voicePending) return true;
    return !a.paused && !a.ended && !!a.src;
  }
  function syncMusicDuck() { setMusicDuck(narrationPlaying()); }

  function musicUrl(key) {
    if (!key) return null;
    var tracks = (state.musicManifest && state.musicManifest.tracks) || {};
    var hint = hintTrack(musicBlockFor(key));
    if (hint) return hint;
    if (tracks[key]) return String(tracks[key]);
    if (key.indexOf("era_") === 0 || key === "battle" || key === "title" || key === "arrival_constantinople") return "music/" + key + ".mp3";
    return null;
  }
  function desiredMusicTrack() {
    if (!state.musicOn) return null;
    if (state.battleAnim) return "battle";
    var arr = state.arrivalAnim && state.arrivalAnim.arr;
    if (arr && arr.id === "constantinople-987") return "arrival_constantinople";
    if (arr || state.titleActive || document.body.classList.contains("title-mode") || document.body.classList.contains("title-flying")) return "title";
    var era = (typeof eraAt === "function" && eraAt(state.year)) || null;
    if (era && era.id) return "era_" + era.id;
    return null;
  }
  function activeMusicCh() {
    return musicFade && !musicFade.toSilent ? musicFade.in : musicCh[musicFront];
  }

  function startMusicCrossfade(toCh, fromCh) {
    if (toCh === fromCh) {
      toCh.gain = Math.max(toCh.gain, 0.0001);
      musicFade = { t0: performance.now(), dur: 700, out: musicCh[1 - musicCh.indexOf(toCh)], out0: 0, in: toCh, in0: toCh.gain, inIdx: musicCh.indexOf(toCh) };
    } else {
      musicFade = {
        t0: performance.now(),
        dur: (fromCh.gain <= 0.0001) ? 700 : MUSIC_XFADE_MS,
        out: fromCh, out0: fromCh.gain,
        in: toCh, in0: toCh.gain, inIdx: musicCh.indexOf(toCh)
      };
    }
    kickMusicMix();
    try {
      toCh.el.volume = Math.max(0, musicEffVol() * toCh.gain);
      var p = toCh.el.play();
      if (p && p.catch) p.catch(function () {});
    } catch (e) {}
  }

  function srcMatches(el, url) {
    if (!el || !url) return false;
    var s = el.getAttribute("src") || "";
    if (s === url) return true;
    try {
      if (el.currentSrc === url) return true;
      if (url.indexOf("://") < 0 && url.indexOf("data:") !== 0 && el.currentSrc && el.currentSrc.indexOf(url) !== -1) return true;
    } catch (e) {}
    return false;
  }

  function tryStartBed(key, url, gen) {
    var cur = activeMusicCh();
    if (cur.el.getAttribute("data-music-key") === key && cur.gain > 0.05) return;
    var back = cur === musicCh[0] ? musicCh[1] : musicCh[0];
    function fail() {
      if (gen !== musicLoadGen) return;
      if (!musicMissing[url]) { musicMissing[url] = true; console.warn("music missing", url); }
      if (cur.gain <= 0.0001) {
        state.musicTrack = null;
        post("rome-atlas/music", { track: null });
      }
    }
    function ok() {
      if (gen !== musicLoadGen) return;
      back.el.setAttribute("data-music-key", key);
      startMusicCrossfade(back, cur);
      if (state.musicTrack !== key) {
        state.musicTrack = key;
        post("rome-atlas/music", { track: key });
      }
    }
    if (musicMissing[url]) { fail(); return; }
    if (srcMatches(back.el, url) && back.el.readyState >= 2) { ok(); return; }
    var settled = false;
    var onOk = function () {
      if (settled) return;
      settled = true;
      back.el.removeEventListener("canplay", onOk);
      back.el.removeEventListener("error", onErr);
      ok();
    };
    var onErr = function () {
      if (settled) return;
      settled = true;
      back.el.removeEventListener("canplay", onOk);
      back.el.removeEventListener("error", onErr);
      fail();
    };
    back.el.addEventListener("canplay", onOk);
    back.el.addEventListener("error", onErr);
    try {
      back.el.loop = true;
      back.el.src = url;
      back.el.load();
    } catch (e) { onErr(); }
  }

  function fadeMusicOut() {
    musicLoadGen += 1;
    var cur = musicCh[musicFront];
    var other = musicCh[1 - musicFront];
    musicFade = {
      t0: performance.now(), dur: 600, toSilent: true,
      out: cur, out0: cur.gain,
      in: other, in0: other.gain, inIdx: musicFront
    };
    kickMusicMix();
    if (state.musicTrack != null) {
      state.musicTrack = null;
      post("rome-atlas/music", { track: null });
    }
  }

  function syncMusicBed() {
    if (!state.musicOn || !state.musicUnlocked) return;
    var key = desiredMusicTrack();
    if (!key) return;
    var url = musicUrl(key);
    if (!url) return;
    var cur = activeMusicCh();
    if (state.musicTrack === key && cur.gain > 0.05 && cur.el.getAttribute("data-music-key") === key) return;
    musicLoadGen += 1;
    tryStartBed(key, url, musicLoadGen);
  }

  function unlockMusic() {
    if (state.musicUnlocked) { syncMusicBed(); return; }
    state.musicUnlocked = true;
    musicCh.forEach(function (ch) {
      try {
        var p = ch.el.play();
        if (p && p.catch) p.catch(function () {});
        if (ch.gain <= 0) ch.el.pause();
      } catch (e) {}
    });
    syncMusicBed();
  }

  function syncMusicUI() {
    var btn = $("#btnMusic");
    if (!btn) return;
    btn.classList.toggle("active", !state.musicOn);
    if (!btn.querySelector("svg")) btn.textContent = state.musicOn ? "Music" : "Music off";
    btn.setAttribute("aria-pressed", state.musicOn ? "true" : "false");
    btn.setAttribute("aria-label", state.musicOn ? "Music on" : "Music off");
  }

  function loadMusic(obj) {
    if (!obj || typeof obj !== "object") return state.musicManifest;
    if (!state.musicManifest) state.musicManifest = defaultMusicManifest();
    if (obj.tracks && typeof obj.tracks === "object") {
      Object.keys(obj.tracks).forEach(function (k) {
        if (typeof obj.tracks[k] === "string") state.musicManifest.tracks[k] = obj.tracks[k];
      });
    }
    Object.keys(obj).forEach(function (k) {
      if (k === "tracks" || k === "volume") return;
      if (typeof obj[k] === "string") state.musicManifest.tracks[k] = obj[k];
    });
    if (obj.volume != null && isFinite(+obj.volume)) {
      state.musicVolume = Math.max(0, Math.min(1, +obj.volume));
      state.musicManifest.volume = state.musicVolume;
      applyMusicVol();
    }
    if (state.musicUnlocked && state.musicOn) {
      var cur = activeMusicCh();
      var key = state.musicTrack || desiredMusicTrack();
      var url = musicUrl(key);
      if (key && url && !srcMatches(cur.el, url)) {
        state.musicTrack = null;
        cur.el.removeAttribute("data-music-key");
      }
      syncMusicBed();
    }
    return state.musicManifest;
  }

  var _loadEraStylesM = loadEraStyles;
  loadEraStyles = function (obj) {
    var r = _loadEraStylesM(obj);
    applyMusicStyleHints();
    if (state.musicUnlocked && state.musicOn) syncMusicBed();
    return r;
  };

  syncMusicUI();

  var _getOptionsM = getOptions;
  getOptions = function () {
    var o = _getOptionsM();
    o.music = !!state.musicOn;
    o.musicVolume = state.musicVolume;
    return o;
  };
  var _setOptionsM = setOptions;
  setOptions = function (o) {
    var musicTouched = false;
    if (o && typeof o === "object") {
      if (o.musicVolume != null && isFinite(+o.musicVolume)) {
        state.musicVolume = Math.max(0, Math.min(1, +o.musicVolume));
        state.musicManifest.volume = state.musicVolume;
        musicTouched = true;
      }
      if (o.music != null) {
        state.musicOn = !!o.music;
        saveMusicPref();
        musicTouched = true;
      }
    }
    _setOptionsM(o);
    syncMusicUI();
    if (musicTouched) {
      if (!state.musicOn) fadeMusicOut();
      else { applyMusicVol(); syncMusicBed(); }
    } else applyMusicVol();
    return getOptions();
  };
  var _syncSettingsUIM = syncSettingsUI;
  syncSettingsUI = function () { _syncSettingsUIM(); syncMusicUI(); };

  var _beginTitleM = beginTitle;
  beginTitle = function () { unlockMusic(); return _beginTitleM(); };
  var _showTitleM = showTitleScreen;
  showTitleScreen = function () { var r = _showTitleM(); if (state.musicUnlocked) syncMusicBed(); return r; };
  var _finishTitleM = finishTitle;
  finishTitle = function (startEra) { unlockMusic(); var r = _finishTitleM(startEra); syncMusicBed(); return r; };
  var _restartM = restartAtlas;
  restartAtlas = function () { var r = _restartM(); if (state.musicUnlocked) syncMusicBed(); return r; };
  var _playArrivalM = playArrival;
  playArrival = function (idOrYear, opts) { var r = _playArrivalM(idOrYear, opts); if (r && state.musicUnlocked) syncMusicBed(); return r; };
  var _finishArrivalM = finishArrival;
  finishArrival = function () { var r = _finishArrivalM(); syncMusicBed(); return r; };
  var _playBattleM = playBattle;
  playBattle = function (idOrYear, opts) { var r = _playBattleM(idOrYear, opts); if (r) syncMusicBed(); return r; };
  var _skipBattleM = skipBattle;
  skipBattle = function (silent) { var r = _skipBattleM(silent); syncMusicBed(); return r; };
  var _updateBattleAnimM = updateBattleAnim;
  updateBattleAnim = function (now) {
    var had = !!state.battleAnim;
    _updateBattleAnimM(now);
    if (had !== !!state.battleAnim) syncMusicBed();
  };
  var _setYearM = setYear;
  setYear = function (y, opts) {
    var prev = ((typeof eraAt === "function" && eraAt(state.year)) || {}).id;
    var r = _setYearM(y, opts);
    var next = ((typeof eraAt === "function" && eraAt(state.year)) || {}).id;
    if (prev !== next) syncMusicBed();
    return r;
  };
  var _tryPlayClipM = tryPlayClip;
  tryPlayClip = function (candidates, done) {
    state.voicePending = !!(candidates && candidates.length && !state.muted);
    if (state.voicePending) syncMusicDuck();
    return _tryPlayClipM(candidates, function (ok) {
      if (!ok) state.voicePending = false;
      syncMusicDuck();
      if (done) done(ok);
    });
  };

  (function hookVoiceDuck() {
    var audio = $("#voiceAudio");
    if (!audio || audio.__musicDuckHooked) return;
    audio.__musicDuckHooked = true;
    ["play", "playing"].forEach(function (ev) {
      audio.addEventListener(ev, function () { state.voicePending = false; syncMusicDuck(); });
    });
    ["pause", "ended", "error", "emptied"].forEach(function (ev) {
      audio.addEventListener(ev, function () {
        if (ev === "pause" && state.voicePending) return;
        if (ev !== "pause") state.voicePending = false;
        syncMusicDuck();
      });
    });
  })();

  var _loadAllM = loadAll;
  loadAll = async function () {
    await _loadAllM();
    var inlineM = readInline("music");
    if (inlineM) loadMusic(inlineM);
    try {
      var m = await tryFetch("music.json");
      if (m) loadMusic(m);
    } catch (err) {}
  };

  if ((function () {
    try {
      var q = parseQuery();
      return !!(q.notitle || q.year || q.previewBattle || q.battle);
    } catch (e) { return false; }
  })()) document.body.classList.remove("title-mode", "title-flying");

  function onFirstMusicGesture() {
    var ts = $("#titleScreen");
    var titleUp = document.body.classList.contains("title-mode") && !state.titlePlaying && ts && !ts.classList.contains("off") && !ts.classList.contains("hiding");
    if (titleUp) return;
    unlockMusic();
  }
  document.addEventListener("pointerdown", onFirstMusicGesture, true);
  document.addEventListener("click", onFirstMusicGesture, true);
  var musicBtn = $("#btnMusic");
  if (musicBtn) {
    musicBtn.addEventListener("click", function () {
      var turnOn = !state.musicOn;
      if (turnOn) unlockMusic();
      setOptions({ music: turnOn });
    });
  }
  window.addEventListener("message", function (e) {
    var m = e && e.data;
    if (!m || typeof m !== "object") return;
    var t = String(m.type || m.action || "").replace(/^rome-atlas\//, "");
    if (t === "loadMusic") loadMusic(m.data || m.music || m);
  });

  window.RomeAtlas.setOptions = setOptions;
  window.RomeAtlas.getOptions = getOptions;
  window.RomeAtlas.loadMusic = loadMusic;
  window.RomeAtlas.playArrival = playArrival;
  window.RomeAtlas.restart = restartAtlas;

  window.RomeAtlas.playArrival = playArrival;
  window.RomeAtlas.loadArrivals = loadArrivals;
  window.RomeAtlas.loadEraStyles = loadEraStyles;
  window.RomeAtlas.cue = cue;
  window.RomeAtlas.showTitle = showTitleScreen;
  window.RomeAtlas.restart = restartAtlas;

  const __init = init;
  init = async function () {
    bindBookends();
    await __init();
    if ("serviceWorker" in navigator && location.protocol !== "file:") {
      navigator.serviceWorker.register("sw.js", { scope: "./" }).catch(function () {});
    }
    const q = parseQuery();
    if (q.year || q.previewBattle || q.battle || q.notitle) {
      const ts = $("#titleScreen");
      if (ts) ts.classList.add("off");
      document.body.classList.remove("title-mode", "title-flying");
      return;
    }
    var seen = false;
    try {
      seen = localStorage.getItem("roma.introSeen.v2") === "1" || localStorage.getItem("roma-atlas-visited") === "1";
    } catch (e) {}
    const ts = $("#titleScreen");
    if (ts) ts.classList.add("off");
    if (seen) {
      document.body.classList.remove("title-mode", "title-flying");
      document.documentElement.classList.add("intro-returning");
      state.titleActive = false;
      try { goStop(0, true); } catch (e) {}
      return;
    }
    /* Motion flourish owns the intro. Title audio is not gated on it. */
    state.titleActive = true;
    document.body.classList.add("title-mode");
    window.dispatchEvent(new Event("roma-intro-ready"));
  };











  /* ===== Narration sync: map animations locked to the voice ===== */
  var NARRATION_SYNC_INLINE = null;
  state.narrationSync = state.narrationSync || { clips: {} };
  state.syncRun = null;
  state.syncYear = null;
  state.syncPulses = [];
  state.syncRoutes = [];
  state.syncFlashes = [];
  state.syncPins = [];
  state.syncLabels = [];
  state.syncHighlights = [];
  state.syncSplits = [];
  state.syncFade = null;
  state.syncFly = null;
  state.syncHome = null;
  state.syncSavedYear = null;
  state._unknownSyncActions = state._unknownSyncActions || {};

  function loadNarrationSync(obj) {
    if (!obj || typeof obj !== "object") return false;
    var clips = obj.clips || obj;
    if (!clips || typeof clips !== "object") return false;
    state.narrationSync = obj;
    if (!state.narrationSync.clips) state.narrationSync.clips = clips;
    return true;
  }

  function syncClipId(kind, id, year) {
    if (kind === "era" || kind === "moment") return "era:" + (id || "");
    if (kind === "battle") return "battle:" + String(year != null ? year : id);
    if (kind === "beat" || kind === "spotlight") {
      var sid = id || "caesar-augustus";
      if (String(sid).indexOf("caesar-augustus") >= 0) return "spotlight:caesar-augustus_" + year;
      return "spotlight:" + sid + "_" + year;
    }
    if (kind === "title" || kind === "title_card") return "title:title_card";
    if (kind === "arrival") return "arrival:" + id;
    if (kind && String(kind).indexOf(":") >= 0) return kind;
    return null;
  }

  function findSyncClip(kind, id, year) {
    var pack = (state.narrationSync && state.narrationSync.clips) || {};
    var cid = syncClipId(kind, id, year);
    if (cid && pack[cid]) return pack[cid];
    if (kind === "battle" && pack["battle:" + id]) return pack["battle:" + id];
    return null;
  }

  function stopNarrationSync(opts) {
    opts = opts || {};
    var run = state.syncRun;
    if (run && run.raf) {
      try { cancelAnimationFrame(run.raf); } catch (e) {}
    }
    state.syncRun = null;
    state.syncFly = null;
    if (!opts.keepVisuals) {
      state.syncPulses = [];
      state.syncRoutes = [];
      state.syncFlashes = [];
      state.syncPins = [];
      state.syncLabels = [];
      state.syncHighlights = [];
      state.syncSplits = [];
      state.syncFade = null;
      hideNameCard();
      hideLatinReveal();
    }
    if (!opts.keepYear) {
      state.syncYear = null;
      state.syncSavedYear = null;
    }
  }

  function startNarrationSync(kind, id, year, opts) {
    opts = opts || {};
    var clip = opts.clip || findSyncClip(kind, id, year);
    stopNarrationSync({ keepYear: false, keepVisuals: false });
    if (!clip) return false;
    var audio = $("#voiceAudio");
    var run = {
      clip: clip,
      kind: clip.kind || kind,
      id: clip.id,
      fired: {},
      fallback: !!opts.fallback,
      t0: performance.now() - (opts.at != null ? opts.at * 1000 : 0),
      duration: clip.duration || recDuration(voiceRecord(kind, id, year)) || 30,
      raf: 0,
      lastT: -1,
      paused: false,
      virtual: opts.virtual != null ? opts.virtual : null
    };
    state.syncRun = run;
    state.syncHome = { lon: state.cam.lon, lat: state.cam.lat, scale: state.cam.scale };
    state.syncSavedYear = state.year;
    if (clip.border && clip.border.startYear != null && kind !== "battle") {
      state.syncYear = clip.border.startYear;
    }
    applySyncPhases(clip);
    if (opts.at != null) applySyncAt(opts.at, { jump: true });
    run.raf = requestAnimationFrame(tickNarrationSync);
    return true;
  }

  function applySyncPhases(clip) {
    if (!clip || !clip.phases || !clip.phases.length) return;
    var a = state.battleAnim;
    if (!a) return;
    var cues = (a.voiceCues || []).slice();
    var by = {};
    cues.forEach(function (c) { if (c.cue_event) by[c.cue_event] = c; });
    clip.phases.forEach(function (p) {
      var ev = p.id || p.cue_event;
      if (!ev || p.t == null) return;
      if (by[ev]) {
        by[ev].seconds = p.t;
        by[ev].approx_seconds = p.t;
      } else {
        var c = { cue_event: ev, event: ev, seconds: p.t, line: p.label || ev, interpolated: !!p.interpolated };
        cues.push(c);
        by[ev] = c;
      }
    });
    a.voiceCues = cues;
    a.voiceDur = clip.duration || a.voiceDur;
  }

  function syncClock(now) {
    var run = state.syncRun;
    if (!run) return 0;
    if (run.virtual != null) return run.virtual;
    var audio = $("#voiceAudio");
    if (!run.fallback && audio && audio.src && isFinite(audio.currentTime) && (audio.currentTime > 0 || !audio.paused || !audio.ended)) {
      return audio.currentTime;
    }
    if (run.paused && run.lastT >= 0) return run.lastT;
    return Math.max(0, ((now || performance.now()) - run.t0) / 1000);
  }

  function borderYearAt(border, t, duration) {
    if (!border) return null;
    var cues = (border.cues || []).slice().sort(function (a, b) { return a.t - b.t; });
    var y0 = border.startYear;
    var y1 = border.endYear;
    if (y0 == null && !cues.length) return null;
    if (!cues.length) {
      var u = duration > 0 ? clamp(t / duration, 0, 1) : 0;
      return lerpYear(y0, y1, u);
    }
    var pts = [];
    if (y0 != null) pts.push({ t: 0, year: y0 });
    cues.forEach(function (c) { pts.push({ t: c.t, year: c.year }); });
    if (y1 != null && pts[pts.length - 1].t < duration) pts.push({ t: duration, year: y1 });
    if (t <= pts[0].t) return pts[0].year;
    for (var i = 0; i < pts.length - 1; i++) {
      var a = pts[i], b = pts[i + 1];
      if (t >= a.t && t <= b.t) {
        var u = (b.t - a.t) > 1e-4 ? (t - a.t) / (b.t - a.t) : 1;
        /* Ease so the morph accelerates into the cue word. */
        var k = easeHeavy(u);
        return lerpYear(a.year, b.year, k);
      }
    }
    return pts[pts.length - 1].year;
  }

  function lerpYear(a, b, t) {
    if (a == null) return b;
    if (b == null) return a;
    var ia = yearToIndex(a), ib = yearToIndex(b);
    return indexToYear(ia + (ib - ia) * t);
  }

  function syncActionType(a) {
    return String((a && (a.type || a.action)) || "").replace(/-/g, "_");
  }

  function fireSyncAction(a, t, jump) {
    if (!a) return;
    var typ = syncActionType(a);
    var tgt = resolveSyncTarget(a);
    if (typ === "fly_to" || typ === "flyTo") {
      if (state.arrivalAnim) return;
      if (state.battleAnim && !jump) return;
      if (state.reduced && !jump) return;
      if (tgt) syncFlyTo(tgt.lon, tgt.lat, a.scale || tgt.scale, a.ms || 1600, jump);
    } else if (typ === "pulse") {
      if (tgt) addSyncPulse(Object.assign({}, a, tgt), jump ? 0.45 : 0);
    } else if (typ === "pin") {
      if (tgt) addSyncPin(Object.assign({}, a, tgt));
    } else if (typ === "label") {
      addSyncLabel(Object.assign({}, a, tgt || {}));
    } else if (typ === "highlight_city" || typ === "highlightCity") {
      if (tgt) addSyncHighlight(Object.assign({}, a, tgt));
      if (tgt && !state.reduced && !state.arrivalAnim && !state.battleAnim && typ === "highlight_city") {
        /* highlight_city may already come with a separate fly_to; only fly if this action carries zoom. */
        if (a.scale && !jump) syncFlyTo(tgt.lon, tgt.lat, a.scale, a.ms || 1600, jump);
      }
    } else if (typ === "draw_route" || typ === "route") {
      startSyncRoute(a.route || a.route_id || (a.target && a.target.route_id), a.ms || 2400, t, jump, a.disputed);
      if (a.also_route || a.also_route_id) startSyncRoute(a.also_route || a.also_route_id, a.ms || 2400, t + 0.3, jump, a.disputed);
    } else if (typ === "battleFlash" || typ === "play_battle" || typ === "playBattle") {
      /* Mid-clip: flash the pin. Do not call playBattle() and steal the current voice. Phase times are applied at clip start. */
      addSyncFlash(Object.assign({}, a, tgt || {}));
      if (tgt) addSyncPulse(Object.assign({}, a, tgt, { style: a.style || "glow" }), jump ? 0.45 : 0);
    } else if (typ === "person") {
      showNameCard(a.names || [a.name || a.label], a.ms || 3000);
    } else if (typ === "split_line" || typ === "splitLine" || typ === "split_line_395") {
      addSyncSplit(a);
    } else if (typ === "fade_era" || typ === "fade") {
      state.syncFade = { t0: performance.now(), ms: a.ms || 1400 };
    } else if (typ === "territory_expand" || typ === "territory_shrink") {
      if (a.year != null) state.syncYear = a.year;
      if (tgt) addSyncPulse(Object.assign({}, a, tgt), jump ? 0.45 : 0);
      if (tgt && !state.reduced && !state.arrivalAnim && !state.battleAnim && typ === "territory_expand") {
        if (a.scale) syncFlyTo(tgt.lon, tgt.lat, a.scale, a.ms || 1800, jump);
      }
    } else if (a.unknown || typ) {
      if (typ && !state._unknownSyncActions[typ]) {
        state._unknownSyncActions[typ] = 1;
        try { console.warn("Unknown narration action:", typ); } catch (e) {}
      }
    }
  }

  function resolveSyncTarget(a) {
    if (!a) return null;
    if (a.lat != null && a.lon != null) return { lat: a.lat, lon: a.lon, scale: a.scale };
    var tgt = a.target || {};
    if (tgt.lat != null && tgt.lon != null) return { lat: tgt.lat, lon: tgt.lon, scale: tgt.zoom || tgt.scale };
    var name = a.label || a.name || tgt.label || a.city;
    if (!name) return null;
    var want = String(name).toLowerCase();
    var cities = (typeof CITIES !== "undefined" && CITIES) || [];
    for (var i = 0; i < cities.length; i++) {
      if (String(cities[i].name).toLowerCase() === want) return { lat: cities[i].lat, lon: cities[i].lon, scale: 70 };
    }
    if (typeof findBattle === "function") {
      var b = findBattle(a.battle || a.battle_year || name);
      if (b && b.lat != null) return { lat: b.lat, lon: b.lon, scale: 90 };
    }
    return null;
  }

  function addSyncPin(a) {
    state.syncPins = (state.syncPins || []).filter(function (p) { return !(p.label && a.label && p.label === a.label); });
    state.syncPins.push({
      lon: a.lon, lat: a.lat, label: a.label || "",
      disputed: !!a.disputed, t0: performance.now(), ms: a.ms || 4000
    });
  }
  function addSyncLabel(a) {
    if (a.lat == null && (a.label || (a.names && a.names.length))) {
      showNameCard(a.names || [a.label], a.ms || 2500);
      return;
    }
    if (a.lat == null) return;
    state.syncLabels.push({
      lon: a.lon, lat: a.lat, label: a.label || "",
      disputed: !!a.disputed, t0: performance.now(), ms: a.ms || 2500
    });
  }
  function addSyncHighlight(a) {
    state.syncHighlights.push({
      lon: a.lon, lat: a.lat, label: a.label || "",
      t0: performance.now(), ms: a.ms || 2500, disputed: !!a.disputed
    });
  }
  function addSyncSplit(a) {
    var line = a.line || (a.target && a.target.line) || [];
    if (!line.length) return;
    state.syncSplits.push({
      line: line, label: a.label || "", t0: performance.now(),
      ms: a.ms || 3000, year: a.year, note: a.note
    });
  }


  function syncFlyTo(lon, lat, scale, ms, jump) {
    if (lon == null || lat == null) return;
    var toScale = scale == null ? Math.max(state.cam.scale, 36) : scale;
    if (toScale < 8) toScale = (state.camHome && state.camHome.scale || 18) * toScale;
    toScale = clamp(toScale, 14, 280);
    /* Skip tiny moves. */
    var d = Math.abs(state.cam.lon - lon) + Math.abs(state.cam.lat - lat);
    if (d < 0.35 && Math.abs(state.cam.scale - toScale) < 6) {
      state.cam.lon = lon; state.cam.lat = lat; state.cam.scale = toScale;
      state.syncFly = null;
      return;
    }
    if (jump || (ms && ms < 80)) {
      state.cam.lon = lon; state.cam.lat = lat; state.cam.scale = toScale;
      state.syncFly = null;
      return;
    }
    state.syncFly = {
      from: { lon: state.cam.lon, lat: state.cam.lat, scale: state.cam.scale },
      to: { lon: lon, lat: lat, scale: toScale },
      t0: performance.now(),
      ms: Math.max(1200, Math.min(ms || 1600, 2200))
    };
  }

  function addSyncPulse(a, age) {
    state.syncPulses.push({
      lon: a.lon, lat: a.lat, label: a.label || "",
      disputed: !!a.disputed, style: a.style || "glow",
      t0: performance.now() - (age || 0) * 1000,
      ms: a.ms || 2400
    });
    if (state.syncPulses.length > 10) state.syncPulses.shift();
  }

  function addSyncFlash(a) {
    var lon = a.lon, lat = a.lat;
    if ((lon == null || lat == null) && a.battle && typeof findBattle === "function") {
      var b = findBattle(a.battle);
      if (b) { lon = b.lon; lat = b.lat; }
    }
    if (lon == null) return;
    state.syncFlashes.push({ lon: lon, lat: lat, t0: performance.now(), ms: 900, disputed: !!a.disputed, battle: a.battle });
  }

  function startSyncRoute(id, ms, t, jump, disputed) {
    if (!id) return;
    var rt = (state.routes || []).find(function (r) { return r.id === id; });
    if (!rt || !rt.waypoints || rt.waypoints.length < 2) return;
    state.syncRoutes = state.syncRoutes.filter(function (s) { return s.id !== id || s.progress < 1; });
    var rec = {
      id: id, route: rt, t0: t, ms: ms || 2400,
      progress: jump ? 1 : 0,
      disputed: disputed != null ? !!disputed : !!(rt.waypoints || []).some(function (w) { return w.disputed; })
    };
    state.syncRoutes.push(rec);
  }

  function showNameCard(names, ms) {
    var el = $("#nameCard");
    if (!el) return;
    var list = (names || []).filter(Boolean);
    if (!list.length) return;
    el.textContent = list.join("  ·  ");
    el.classList.add("on");
    el.setAttribute("data-until", String(performance.now() + (ms || 3000)));
  }
  function hideNameCard() {
    var el = $("#nameCard");
    if (el) { el.classList.remove("on"); el.removeAttribute("data-until"); }
  }

  function actionMs(a) {
    if (!a) return 2500;
    if (a.ms) return a.ms;
    var typ = syncActionType(a);
    if (typ === "person") return 3000;
    if (typ === "pin") return 4000;
    if (typ === "pulse") return 2400;
    if (typ === "label" || typ === "highlight_city" || typ === "highlightCity") return 2500;
    if (typ === "draw_route" || typ === "route") return 2400;
    if (typ === "fade_era" || typ === "fade") return 1400;
    if (typ === "play_battle" || typ === "playBattle" || typ === "battleFlash") return 3000;
    if (typ === "split_line" || typ === "splitLine" || typ === "split_line_395") return 1e9;
    return 2500;
  }
  function overlayActive(a, t) {
    var ms = actionMs(a);
    return t + 1e-4 >= a.t && t < a.t + ms / 1000 + 0.04;
  }
  function overlayClock(a, t) {
    /* Age the visual as if it started at narration time a.t. */
    return performance.now() - Math.max(0, t - a.t) * 1000;
  }
  function reconcileSyncOverlays(t, jump) {
    var run = state.syncRun;
    if (!run || !run.clip) return;
    var pulses = [], pins = [], labels = [], highlights = [], flashes = [], splits = [], routes = [];
    var person = null, fade = null, latestFly = null, terrYear = null;
    (run.clip.actions || []).forEach(function (a) {
      if (a.t == null || t + 1e-4 < a.t) return;
      var typ = syncActionType(a);
      var tgt = resolveSyncTarget(a) || {};
      var active = overlayActive(a, t);
      var clock = overlayClock(a, t);
      var rec = Object.assign({}, a, tgt, { t0: clock, startT: a.t, ms: actionMs(a) });
      if (typ === "person") {
        if (active) person = a; /* later person supersedes */
      } else if (typ === "pulse" && active && rec.lon != null) {
        rec.style = a.style || "glow";
        pulses.push(rec);
      } else if (typ === "pin" && active && rec.lon != null) {
        pins.push(rec);
      } else if (typ === "label") {
        if (active && rec.lon != null) labels.push(rec);
        else if (active && rec.lon == null && !person) person = { names: a.names || [a.label], ms: actionMs(a), t: a.t };
      } else if ((typ === "highlight_city" || typ === "highlightCity") && active && rec.lon != null) {
        highlights.push(rec);
      } else if ((typ === "battleFlash" || typ === "play_battle" || typ === "playBattle") && active) {
        if (rec.lon != null) { flashes.push(Object.assign({}, rec, { ms: 900 })); pulses.push(Object.assign({}, rec, { style: a.style || "glow" })); }
      } else if (typ === "draw_route" || typ === "route") {
        var ids = [a.route || a.route_id || (a.target && a.target.route_id)];
        if (a.also_route || a.also_route_id) ids.push(a.also_route || a.also_route_id);
        ids.forEach(function (id, ix) {
          if (!id) return;
          var rt = (state.routes || []).find(function (r) { return r.id === id; });
          if (!rt || !rt.waypoints || rt.waypoints.length < 2) return;
          var start = a.t + (ix ? 0.3 : 0);
          var ms = a.ms || 2400;
          routes.push({
            id: id, route: rt, t0: start, ms: ms,
            progress: clamp((t - start) / (ms / 1000), 0, 1),
            disputed: a.disputed != null ? !!a.disputed : !!(rt.waypoints || []).some(function (w) { return w.disputed; })
          });
        });
      } else if (typ === "split_line" || typ === "splitLine" || typ === "split_line_395") {
        var line = a.line || (a.target && a.target.line) || [];
        if (line.length) splits.push({ line: line, label: a.label || "", t0: clock, ms: actionMs(a), year: a.year, note: a.note });
      } else if ((typ === "fade_era" || typ === "fade") && active) {
        fade = { t0: clock, ms: a.ms || 1400 };
      } else if (typ === "territory_expand" || typ === "territory_shrink") {
        if (a.year != null) terrYear = a.year;
        if (active && rec.lon != null) pulses.push(Object.assign({}, rec, { style: a.style || "glow" }));
      } else if (typ === "fly_to" || typ === "flyTo") {
        latestFly = { a: a, tgt: tgt };
      }
    });
    if (pulses.length > 10) pulses = pulses.slice(-10);
    state.syncPulses = pulses;
    state.syncPins = pins;
    state.syncLabels = labels;
    state.syncHighlights = highlights;
    state.syncFlashes = flashes;
    state.syncSplits = splits;
    state.syncRoutes = routes;
    state.syncFade = fade;
    if (person) {
      var left = Math.max(120, (person.t + actionMs(person) / 1000 - t) * 1000);
      showNameCard(person.names || [person.name || person.label], left);
    } else {
      hideNameCard();
    }
    if (terrYear != null && !(run.clip.border && run.clip.border.cues && run.clip.border.cues.length)) {
      state.syncYear = terrYear;
    }
    if (jump && latestFly && latestFly.tgt && latestFly.tgt.lon != null) {
      if (!state.arrivalAnim && !(state.battleAnim && !jump) && !(state.reduced && !jump)) {
        syncFlyTo(latestFly.tgt.lon, latestFly.tgt.lat, latestFly.a.scale || latestFly.tgt.scale, latestFly.a.ms || 1600, true);
      }
    }
  }

  function applySyncAt(t, opts) {
    opts = opts || {};
    var run = state.syncRun;
    if (!run || !run.clip) return;
    var clip = run.clip;
    var jump = !!opts.jump || (run.lastT >= 0 && (t + 0.05 < run.lastT || (t - run.lastT) > 0.55));
    if (jump) {
      run.fired = {};
      if (!opts.keepFly) state.syncFly = null;
    }
    reconcileSyncOverlays(t, jump);
    (clip.actions || []).forEach(function (a, i) {
      if (a.t == null || t < a.t) return;
      var typ = syncActionType(a);
      if (typ === "pulse" || typ === "pin" || typ === "label" || typ === "highlight_city" || typ === "highlightCity" || typ === "person" || typ === "battleFlash" || typ === "play_battle" || typ === "playBattle" || typ === "draw_route" || typ === "route" || typ === "split_line" || typ === "splitLine" || typ === "split_line_395" || typ === "fade_era" || typ === "fade") return;
      if (run.fired[i]) return;
      run.fired[i] = true;
      if (typ === "territory_expand" || typ === "territory_shrink") {
        /* Year + optional fly already / also handled; only start a fly once. */
        var tgt = resolveSyncTarget(a);
        if (tgt && a.scale && !state.reduced && !state.arrivalAnim && !state.battleAnim && typ === "territory_expand") {
          syncFlyTo(tgt.lon, tgt.lat, a.scale, a.ms || 1800, jump);
        }
        return;
      }
      fireSyncAction(a, t, jump);
    });
    if (clip.border) {
      var y = borderYearAt(clip.border, t, run.duration);
      if (y != null) {
        state.syncYear = y;
        var yr = $("#yearReadout");
        if (yr && state.syncRun) {
          var yi = Math.round(y);
          if (yi === 0) yi = (y >= 0 ? 1 : -1);
          yr.textContent = formatYear(yi);
        }
      }
    }
    run.lastT = t;
  }

  function tickNarrationSync(now) {
    var run = state.syncRun;
    if (!run) return;
    var audio = $("#voiceAudio");
    if (audio && !run.fallback && !run.virtual && audio.paused && !audio.ended && audio.currentTime > 0) {
      run.paused = true;
    } else {
      run.paused = false;
    }
    var t = syncClock(now);
    applySyncAt(t, { jump: false });
    /* Camera flight */
    if (state.syncFly) {
      var f = state.syncFly;
      var u = clamp((now - f.t0) / f.ms, 0, 1);
      camTo(f.from, f.to, u);
      if (u >= 1) state.syncFly = null;
    }
    var card = $("#nameCard");
    if (card && card.classList.contains("on")) {
      var until = +card.getAttribute("data-until");
      if (until && now > until) hideNameCard();
    }
    /* Drop expired pulses */
    var alive = [];
    (state.syncPulses || []).forEach(function (p) {
      if (now - p.t0 < p.ms + 200) alive.push(p);
    });
    state.syncPulses = alive;
    state.syncFlashes = (state.syncFlashes || []).filter(function (p) { return now - p.t0 < p.ms; });
    state.syncPins = (state.syncPins || []).filter(function (p) { return now - p.t0 < (p.ms || 4000) + 200; });
    state.syncLabels = (state.syncLabels || []).filter(function (p) { return now - p.t0 < (p.ms || 2500) + 200; });
    state.syncHighlights = (state.syncHighlights || []).filter(function (p) { return now - p.t0 < (p.ms || 2500) + 200; });
    state.syncSplits = (state.syncSplits || []).filter(function (p) { return now - p.t0 < (p.ms || 3000) + 400; });
    if (run.virtual != null) {
      var hold = now - 520;
      (state.syncPulses || []).forEach(function (p) { p.t0 = hold; });
      (state.syncPins || []).forEach(function (p) { p.t0 = hold; });
      (state.syncLabels || []).forEach(function (p) { p.t0 = hold; });
      (state.syncHighlights || []).forEach(function (p) { p.t0 = hold; });
      (state.syncFlashes || []).forEach(function (p) { p.t0 = hold; });
      if (state.syncFade) state.syncFade.t0 = now - Math.min(400, (state.syncFade.ms || 1400) * 0.4);
    }
    draw();
    if (t >= (run.duration || 0) + 0.35 && run.virtual == null && (run.fallback || (audio && audio.ended))) {
      finishNarrationSync();
      return;
    }
    run.raf = requestAnimationFrame(tickNarrationSync);
  }

  function finishNarrationSync() {
    var run = state.syncRun;
    var back = !state.arrivalAnim && !state.battleAnim && !state.reduced && state.syncHome;
    stopNarrationSync({ keepVisuals: false, keepYear: true });
    hideNameCard();
    hideLatinReveal();
    if (back && state.syncHome) {
      /* soft hold, then the next stop will take over */
    }
  }

  function drawNarrationOverlays() {
    if (!ctx) return;
    /* Routes in progress, on top of the year-based routes. */
    (state.syncRoutes || []).forEach(function (s) {
      var wps = (s.route && s.route.waypoints) || [];
      if (wps.length < 2) return;
      var total = 0, segs = [];
      for (var i = 1; i < wps.length; i++) {
        var dx = wps[i].lon - wps[i - 1].lon, dy = wps[i].lat - wps[i - 1].lat;
        var len = Math.sqrt(dx * dx + dy * dy) || 0.001;
        segs.push(len);
        total += len;
      }
      var remain = (s.progress || 0) * total;
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = s.route.color || "#e6c98a";
      ctx.globalAlpha = 0.95;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      var started = false;
      for (var i = 1; i < wps.length; i++) {
        var part = segs[i - 1];
        var a = wps[i - 1], b = wps[i];
        var pa = toScreen(a.lon, a.lat);
        if (!started) { ctx.moveTo(pa[0], pa[1]); started = true; }
        if (remain >= part) {
          var pb = toScreen(b.lon, b.lat);
          if (b.disputed || a.disputed) ctx.setLineDash([7, 5]);
          else ctx.setLineDash([]);
          ctx.lineTo(pb[0], pb[1]);
          remain -= part;
        } else {
          var u = remain / part;
          var lon = a.lon + (b.lon - a.lon) * u, lat = a.lat + (b.lat - a.lat) * u;
          var pb = toScreen(lon, lat);
          if (b.disputed || a.disputed) ctx.setLineDash([7, 5]);
          else ctx.setLineDash([]);
          ctx.lineTo(pb[0], pb[1]);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = "#f3ead2";
          ctx.beginPath(); ctx.arc(pb[0], pb[1], 3.2, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
          return;
        }
      }
      ctx.stroke();
      ctx.setLineDash([]);
      var last = wps[wps.length - 1];
      var pl = toScreen(last.lon, last.lat);
      ctx.fillStyle = "#f3ead2";
      ctx.beginPath(); ctx.arc(pl[0], pl[1], 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });

    var now = performance.now();
    (state.syncPulses || []).forEach(function (p) {
      if (p.lon == null) return;
      var age = (now - p.t0) / p.ms;
      if (age < 0 || age > 1.15) return;
      var pt = toScreen(p.lon, p.lat);
      var r = 8 + easeHeavy(Math.min(age, 1)) * (p.style === "destroy" ? 42 : 28);
      var alpha = age > 1 ? 1.15 - age : (1 - age * 0.55);
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      var col = p.style === "destroy" ? "220, 70, 50" : (p.disputed ? "201, 164, 74" : "230, 201, 138");
      var grd = ctx.createRadialGradient(pt[0], pt[1], 2, pt[0], pt[1], r);
      grd.addColorStop(0, "rgba(" + col + ",0.55)");
      grd.addColorStop(0.55, "rgba(" + col + ",0.22)");
      grd.addColorStop(1, "rgba(" + col + ",0)");
      ctx.fillStyle = grd;
      ctx.beginPath(); ctx.arc(pt[0], pt[1], r, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath();
      ctx.arc(pt[0], pt[1], Math.max(3, r * 0.55), 0, Math.PI * 2);
      ctx.strokeStyle = p.disputed ? "rgba(201,164,74,0.9)" : "rgba(243,234,210,0.85)";
      ctx.lineWidth = 1.4;
      if (p.disputed) ctx.setLineDash([4, 3]);
      ctx.stroke();
      ctx.setLineDash([]);
      if (p.label && age < 0.92) {
        ctx.font = "600 12px Cinzel, Palatino, Georgia, serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "rgba(243,234,210," + (0.95 * Math.max(0, 1 - age * 0.3)) + ")";
        ctx.shadowColor = "rgba(0,0,0,0.65)";
        ctx.shadowBlur = 6;
        ctx.fillText(p.label, pt[0], pt[1] - r * 0.35 - 8);
        ctx.shadowBlur = 0;
      }
      ctx.restore();
    });

    (state.syncFlashes || []).forEach(function (p) {
      var age = (now - p.t0) / p.ms;
      if (age > 1) return;
      if (p.lon == null) return;
      var pt = toScreen(p.lon, p.lat);
      ctx.save();
      ctx.globalAlpha = 1 - age;
      ctx.strokeStyle = "#ffe9a0";
      ctx.lineWidth = 2;
      var r = 6 + age * 26;
      ctx.beginPath(); ctx.arc(pt[0], pt[1], r, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(pt[0] - 7, pt[1] - 7); ctx.lineTo(pt[0] + 7, pt[1] + 7);
      ctx.moveTo(pt[0] + 7, pt[1] - 7); ctx.lineTo(pt[0] - 7, pt[1] + 7);
      ctx.stroke();
      ctx.restore();
    });

    (state.syncPins || []).forEach(function (p) {
      if (p.lon == null) return;
      var age = (now - p.t0) / (p.ms || 4000);
      if (age > 1.15) return;
      var pt = toScreen(p.lon, p.lat);
      ctx.save();
      ctx.globalAlpha = age > 1 ? 1.15 - age : 1;
      ctx.fillStyle = p.disputed ? "#c9a44a" : "#f3ead2";
      ctx.strokeStyle = p.disputed ? "rgba(201,164,74,0.95)" : "rgba(212,175,55,0.95)";
      ctx.lineWidth = 1.6;
      if (p.disputed) ctx.setLineDash([4, 3]);
      ctx.beginPath(); ctx.arc(pt[0], pt[1], 5.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.setLineDash([]);
      if (p.label) {
        ctx.font = "600 11px Cinzel, Palatino, Georgia, serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "rgba(243,234,210,0.95)";
        ctx.shadowColor = "rgba(0,0,0,0.65)";
        ctx.shadowBlur = 5;
        ctx.fillText(p.label, pt[0], pt[1] - 12);
        ctx.shadowBlur = 0;
      }
      ctx.restore();
    });

    (state.syncLabels || []).forEach(function (p) {
      if (p.lon == null || !p.label) return;
      var age = (now - p.t0) / (p.ms || 2500);
      if (age > 1.1) return;
      var pt = toScreen(p.lon, p.lat);
      ctx.save();
      ctx.globalAlpha = age > 1 ? 1.1 - age : 0.96;
      ctx.font = "600 12px Cinzel, Palatino, Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#f3ead2";
      ctx.shadowColor = "rgba(0,0,0,0.75)";
      ctx.shadowBlur = 6;
      ctx.fillText(p.label, pt[0], pt[1] - 16);
      ctx.shadowBlur = 0;
      ctx.restore();
    });

    (state.syncHighlights || []).forEach(function (p) {
      if (p.lon == null) return;
      var age = (now - p.t0) / (p.ms || 2500);
      if (age > 1.1) return;
      var pt = toScreen(p.lon, p.lat);
      var r = 10 + Math.sin(Math.min(age, 1) * Math.PI) * 16;
      ctx.save();
      ctx.globalAlpha = age > 1 ? 1.1 - age : 0.9;
      var grd = ctx.createRadialGradient(pt[0], pt[1], 2, pt[0], pt[1], r + 8);
      grd.addColorStop(0, "rgba(230,201,138,0.55)");
      grd.addColorStop(1, "rgba(230,201,138,0)");
      ctx.fillStyle = grd;
      ctx.beginPath(); ctx.arc(pt[0], pt[1], r + 8, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#e6c98a";
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(pt[0], pt[1], r, 0, Math.PI * 2); ctx.stroke();
      if (p.label) {
        ctx.font = "600 12px Cinzel, Palatino, Georgia, serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "#f3ead2";
        ctx.fillText(p.label, pt[0], pt[1] - r - 8);
      }
      ctx.restore();
    });

    (state.syncSplits || []).forEach(function (s) {
      var age = (now - s.t0) / (s.ms || 3000);
      if (age > 1.25) return;
      var line = s.line || [];
      if (line.length < 2) return;
      var vis = Math.min(1, age < 1 ? 0.35 + age * 0.7 : 1);
      var fade = age > 1 ? 1.25 - age : 1;
      var nDraw = Math.max(2, Math.ceil(line.length * vis));
      ctx.save();
      ctx.globalAlpha = 0.95 * fade;
      /* A clean administrative line, never a tear. */
      ctx.strokeStyle = "rgba(243,234,210,0.92)";
      ctx.lineWidth = 2.2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.setLineDash([]);
      ctx.beginPath();
      for (var i = 0; i < nDraw; i++) {
        var pt = toScreen(line[i].lon, line[i].lat);
        if (i === 0) ctx.moveTo(pt[0], pt[1]);
        else ctx.lineTo(pt[0], pt[1]);
      }
      ctx.stroke();
      ctx.strokeStyle = "rgba(212,177,90,0.45)";
      ctx.lineWidth = 5;
      ctx.globalAlpha = 0.45 * fade;
      ctx.stroke();
      if (s.label && fade > 0.4) {
        var mid = line[Math.floor((nDraw - 1) / 2)];
        var mp = toScreen(mid.lon, mid.lat);
        ctx.globalAlpha = fade;
        ctx.font = "600 11px Cinzel, Palatino, Georgia, serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "#f3ead2";
        ctx.fillText(s.label, mp[0] + 12, mp[1]);
      }
      ctx.restore();
    });

    if (state.syncFade) {
      var age = (now - state.syncFade.t0) / (state.syncFade.ms || 1400);
      if (age > 1) state.syncFade = null;
      else {
        var u = age < 0.45 ? age / 0.45 : (1 - (age - 0.45) / 0.55);
        ctx.save();
        ctx.fillStyle = "rgba(12,8,16," + (0.38 * u) + ")";
        ctx.fillRect(0, 0, state.w, state.h);
        var g = ctx.createRadialGradient(state.w / 2, state.h / 2, state.h * 0.15, state.w / 2, state.h / 2, state.h * 0.7);
        g.addColorStop(0, "rgba(212,177,90," + (0.06 * u) + ")");
        g.addColorStop(1, "rgba(12,8,16," + (0.28 * u) + ")");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, state.w, state.h);
        ctx.restore();
      }
    }
  }

  /* Hook draw, regions, voice, navigation. */
  var _drawSync = draw;
  draw = function () {
    var a = state.battleAnim;
    var close = battleCloseUp(a);
    if (close) {
      state.battleAnim = null;
      state.battleTerrain = 1;
      _drawSync();
      state.battleAnim = a;
      state.battleTerrain = 0;
      drawBattleBackdrop(a);
      if (typeof drawBattleAnim === "function") drawBattleAnim(a);
    } else {
      _drawSync();
    }
    drawNarrationOverlays();
    tickLatinReveal();
  };

  var _fitCamSync = fitCam;
  fitCam = function () {
    var hold = state.cam && (state.syncRun || state.syncFly || state.arrivalAnim || state.battleAnim);
    var saved = hold ? { lon: state.cam.lon, lat: state.cam.lat, scale: state.cam.scale } : null;
    _fitCamSync();
    if (saved) {
      state.cam.lon = saved.lon;
      state.cam.lat = saved.lat;
      state.cam.scale = saved.scale;
    }
  };

  var _regionsAtSync = regionsAt;
  regionsAt = function (year) {
    var y = (state.syncYear != null && isFinite(state.syncYear)) ? state.syncYear : year;
    var regs = _regionsAtSync(y);
    if (state.battleTerrain || battleCloseUp()) {
      return (regs || []).map(function (r) {
        return Object.assign({}, r, { alpha: (r.alpha == null ? 1 : r.alpha) * 0.1 });
      });
    }
    return regs;
  };

  var _hookAudioCueSyncN = hookAudioCueSync;
  hookAudioCueSync = function (cues, duration) {
    _hookAudioCueSyncN(cues, duration);
    var lv = state.lastVoice || {};
    startNarrationSync(lv.kind, lv.id, lv.year, { fallback: false });
    hookSyncSeek();
  };
  var _hookFallbackCueSyncN = hookFallbackCueSync;
  hookFallbackCueSync = function (cues, duration) {
    _hookFallbackCueSyncN(cues, duration);
    var lv = state.lastVoice || {};
    startNarrationSync(lv.kind, lv.id, lv.year, { fallback: true });
  };

  var _clearVoiceCuesN = clearVoiceCues;
  clearVoiceCues = function () {
    _clearVoiceCuesN();
    stopNarrationSync();
  };

  var _goStopN = goStop;
  goStop = function (i, fromNav) {
    stopNarrationSync();
    hideNameCard();
    hideLatinReveal();
    return _goStopN(i, fromNav);
  };
  var _skipBattleN = skipBattle;
  skipBattle = function (silent) {
    stopNarrationSync();
    return _skipBattleN(silent);
  };

  var _playBattleN = playBattle;
  playBattle = function (idOrYear, opts) {
    var ok = _playBattleN(idOrYear, opts);
    var a = state.battleAnim;
    if (ok && a && a.battle) {
      var clip = findSyncClip("battle", a.battle.id, a.battle.year);
      if (clip) applySyncPhases(clip);
    }
    return ok;
  };


  function battleFieldSpan(a) {
    var lons = [], lats = [];
    function add(lon, lat) {
      if (lon != null && lat != null && isFinite(lon) && isFinite(lat)) { lons.push(lon); lats.push(lat); }
    }
    if (a && a.target) add(a.target.lon, a.target.lat);
    (a && a.units || []).forEach(function (u) { add(u.lon, u.lat); });
    var phases = (a && a.tactics && a.tactics.phases) || [];
    phases.forEach(function (ph) {
      (ph.units || []).forEach(function (u) {
        add(u.lon, u.lat);
        if (u.to) add(u.to.lon, u.to.lat);
      });
    });
    if (!lons.length) return 0.04;
    return Math.max(
      Math.max.apply(null, lons) - Math.min.apply(null, lons),
      Math.max.apply(null, lats) - Math.min.apply(null, lats),
      0.008
    );
  }
  function battleFieldScale(a) {
    var span = battleFieldSpan(a);
    var fit = 0.52 * Math.min(state.w || 1400, state.h || 900) / span;
    return Math.max(120, Math.min(fit, 16000));
  }
  function applyBattleFieldCam(a) {
    if (!a) return;
    var sc = battleFieldScale(a);
    if (!a.target) a.target = { lon: state.cam.lon, lat: state.cam.lat, scale: sc };
    else {
      a.target.scale = Math.max(a.target.scale || 0, sc);
    }
    state.cam.lon = a.target.lon;
    state.cam.lat = a.target.lat;
    state.cam.scale = a.target.scale;
  }
  function voiceTimedTactics(a, dur) {
    var cues = a.voiceCues || [];
    var byCue = {};
    cues.forEach(function (c) {
      var ev = c.cue_event;
      var sec = (typeof cueSeconds === "function") ? cueSeconds(c) : (c.seconds != null ? c.seconds : c.approx_seconds);
      if (ev && sec != null) byCue[ev] = sec;
    });
    var phases = ((a.tactics && a.tactics.phases) || []).map(function (ph) {
      var ev = ph.cue_event || ph.id;
      var startSec;
      if (ev && byCue[ev] != null) startSec = byCue[ev];
      else startSec = (ph.t <= 1.01 ? ph.t * dur : ph.t);
      return Object.assign({}, ph, { t: dur > 0 ? startSec / dur : ph.t });
    });
    return { phases: phases };
  }
  function poseBattleToVoice(a, tSec) {
    if (!a || !a.tactics || typeof interpolateTactics !== "function") return;
    var dur = a.voiceDur || 8;
    a.midT = dur > 0 ? clamp(tSec / dur, 0, 1) : (a.midT || 0);
    a.units = interpolateTactics(voiceTimedTactics(a, dur), a.midT, true);
  }


  var _playBattleField = playBattle;
  playBattle = function (idOrYear, opts) {
    var ok = _playBattleField(idOrYear, opts);
    var a = state.battleAnim;
    if (a) {
      applyBattleFieldCam(a);
      if (opts && opts.preview) {
        a.preview = true;
        a.cardShown = true;
        if (typeof hideCard === "function") hideCard();
      }
    }
    return ok;
  };

  var _updateBattleAnimHold = updateBattleAnim;
  updateBattleAnim = function (now) {
    var a = state.battleAnim;
    var frozen = a && (a.preview || (state.syncRun && state.syncRun.virtual != null));
    var tSeek = null;
    if (frozen) {
      tSeek = (state.syncRun && state.syncRun.virtual != null) ? state.syncRun.virtual : (a.holdT || 0);
      a.intro = 0;
      a.outro = 0;
      a.cardShown = true;
      a.duration = Math.max(a.duration || 0, ((a.voiceDur || 30) + 8) * 1000);
      if (!a._rafZero) a._rafZero = 1;
      a.t0 = now - tSeek * 1000;
      applyBattleFieldCam(a);
    }
    _updateBattleAnimHold(now);
    a = state.battleAnim || a;
    if (frozen && a) {
      if (!state.battleAnim) state.battleAnim = a;
      applyBattleFieldCam(a);
      poseBattleToVoice(a, tSeek);
      if (typeof hideCard === "function") hideCard();
      if (document.documentElement && document.documentElement.dataset) {
        document.documentElement.dataset.cam = [state.cam.lon.toFixed(2), state.cam.lat.toFixed(2), Math.round(state.cam.scale)].join(",");
    if (state.battleAnim) document.documentElement.dataset.midT = (state.battleAnim.midT != null ? state.battleAnim.midT.toFixed(3) : "");
        document.documentElement.dataset.midT = (a.midT != null ? a.midT.toFixed(3) : "");
      }
    } else if (a && a.tactics && a.voiceDur) {
      var tSec = a.midT != null ? a.midT * a.voiceDur : 0;
      poseBattleToVoice(a, tSec);
    }
  };


  var _currentPhaseLabelSync = currentPhaseLabel;
  currentPhaseLabel = function (a) {
    if (!a || !a.tactics || !a.tactics.phases) return _currentPhaseLabelSync(a);
    var dur = a.voiceDur || 0;
    var tSec = (a.midT != null && dur) ? a.midT * dur : null;
    if (tSec == null) return _currentPhaseLabelSync(a);
    var cues = a.voiceCues || [];
    var byCue = {};
    cues.forEach(function (c) {
      var ev = c.cue_event;
      var sec = (typeof cueSeconds === "function") ? cueSeconds(c) : (c.seconds != null ? c.seconds : c.approx_seconds);
      if (ev && sec != null) byCue[ev] = sec;
    });
    var lab = a.tactics.phases[0].label || a.tactics.phases[0].title || "";
    a.tactics.phases.forEach(function (ph) {
      var ev = ph.cue_event || ph.id;
      var startSec;
      if (ev && byCue[ev] != null) startSec = byCue[ev];
      else startSec = (ph.t <= 1.01 && dur ? ph.t * dur : ph.t);
      if (tSec >= startSec) lab = ph.label || ph.title || lab;
    });
    return lab;
  };


  function battleCloseUp(a) {
    a = a || state.battleAnim;
    return !!(a && a.target && (a.fuller || (state.cam && state.cam.scale >= 180)));
  }
  function terrainNotes(a) {
    return String((a && a.tactics && (a.tactics.terrain_notes || a.tactics.terrain || a.tactics.notes)) || "");
  }
  function fieldBBox(a) {
    var lons = [], lats = [];
    function add(lon, lat) {
      if (lon != null && lat != null && isFinite(lon) && isFinite(lat)) { lons.push(lon); lats.push(lat); }
    }
    if (a && a.target) add(a.target.lon, a.target.lat);
    (a && a.units || []).forEach(function (u) { add(u.lon, u.lat); });
    (((a && a.tactics && a.tactics.phases) || [])).forEach(function (ph) {
      (ph.units || []).forEach(function (u) {
        add(u.lon, u.lat);
        if (u.to) add(u.to.lon, u.to.lat);
      });
    });
    if (!lons.length) return null;
    var minLon = Math.min.apply(null, lons), maxLon = Math.max.apply(null, lons);
    var minLat = Math.min.apply(null, lats), maxLat = Math.max.apply(null, lats);
    var pad = Math.max((maxLon - minLon), (maxLat - minLat), 0.008) * 0.35;
    return { minLon: minLon - pad, maxLon: maxLon + pad, minLat: minLat - pad, maxLat: maxLat + pad };
  }
  function hash2(x, y) {
    var n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
    return n - Math.floor(n);
  }
  function valueNoise(x, y) {
    var x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    var sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    var a = hash2(x0, y0), b = hash2(x0 + 1, y0), c = hash2(x0, y0 + 1), d = hash2(x0 + 1, y0 + 1);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  }
  function fbm(x, y) {
    var v = 0, amp = 0.5, fx = x, fy = y, i;
    for (i = 0; i < 4; i++) { v += amp * valueNoise(fx, fy); fx *= 2.07; fy *= 2.07; amp *= 0.5; }
    return v;
  }
  function drawBattleBackdrop(a) {
    if (!ctx || !a) return;
    var w = state.w, h = state.h;
    ctx.save();
    /* Muted parchment veil over the faded territory. */
    ctx.fillStyle = "rgba(196, 172, 132, 0.55)";
    ctx.fillRect(0, 0, w, h);
    var grd = ctx.createRadialGradient(w * 0.5, h * 0.48, 20, w * 0.5, h * 0.48, Math.max(w, h) * 0.7);
    grd.addColorStop(0, "rgba(232, 214, 176, 0.18)");
    grd.addColorStop(1, "rgba(92, 68, 44, 0.28)");
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, w, h);
    /* Cached, lightweight relief (soft noise + a few contour bands). */
    var tile = getReliefTile(w, h);
    if (tile) ctx.drawImage(tile, 0, 0, w, h);
    ctx.restore();
    drawBattleGroundFeatures(a);
  }
  var _reliefTile = null, _reliefKey = "";
  function getReliefTile(w, h) {
    var key = Math.round(w) + "x" + Math.round(h);
    if (_reliefTile && _reliefKey === key) return _reliefTile;
    var cw = Math.max(2, Math.floor(w / 2)), ch = Math.max(2, Math.floor(h / 2));
    var c = document.createElement("canvas");
    c.width = cw; c.height = ch;
    var g = c.getContext("2d");
    var img = g.createImageData(cw, ch);
    var d = img.data, x, y, i, v, r, gv, b, a;
    for (y = 0; y < ch; y++) {
      for (x = 0; x < cw; x++) {
        v = fbm(x * 0.04, y * 0.04);
        r = 188 + v * 36;
        gv = 162 + v * 22;
        b = 122 + v * 10;
        a = 48 + v * 44;
        i = (y * cw + x) * 4;
        d[i] = r; d[i + 1] = gv; d[i + 2] = b; d[i + 3] = a;
      }
    }
    g.putImageData(img, 0, 0);
    /* Subtle contour bands, drawn as short isolated marks so they do not streak. */
    g.strokeStyle = "rgba(92, 68, 42, 0.18)";
    g.lineWidth = 0.7;
    var levels = [0.38, 0.52, 0.66], li, t;
    for (li = 0; li < levels.length; li++) {
      t = levels[li];
      for (y = 2; y < ch - 2; y += 3) {
        for (x = 2; x < cw - 2; x += 3) {
          v = fbm(x * 0.04, y * 0.04);
          if (Math.abs(v - t) < 0.012) {
            g.beginPath();
            g.moveTo(x - 1.5, y + (v - t) * 8);
            g.lineTo(x + 1.5, y - (v - t) * 8);
            g.stroke();
          }
        }
      }
    }
    _reliefTile = c; _reliefKey = key;
    return c;
  }
  function drawBattleGroundFeatures(a) {
    var notes = terrainNotes(a);
    var box = fieldBBox(a);
    if (!box || !ctx) return;
    var hasRiver = /river|aufidus|ofanto|nile|danube|tiber|rhine|euphrates|tigris|stream|flumen|água|watercourse/i.test(notes);
    var hasHill = /hill|ridge|slope|heights|mount|knoll|escarp/i.test(notes);
    /* River along the higher-latitude flank (Cannae: Aufidus by the cavalry fight). */
    if (hasRiver) {
      var yLat = box.maxLat - (box.maxLat - box.minLat) * 0.08;
      var i, n = 8, pts = [];
      for (i = 0; i <= n; i++) {
        var u = i / n;
        var lon = box.minLon + (box.maxLon - box.minLon) * u;
        var lat = yLat + Math.sin(u * Math.PI * 1.4) * (box.maxLat - box.minLat) * 0.08;
        pts.push(toScreen(lon, lat));
      }
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = "rgba(70, 100, 120, 0.55)";
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.stroke();
      ctx.strokeStyle = "rgba(156, 188, 204, 0.7)";
      ctx.lineWidth = 3.2;
      ctx.stroke();
      ctx.restore();
    }
    if (hasHill) {
      var cx = (box.minLon + box.maxLon) / 2;
      var cy = box.minLat + (box.maxLat - box.minLat) * 0.18;
      var p = toScreen(cx, cy);
      var r = Math.max(28, (box.maxLon - box.minLon) * state.cam.scale * 0.35);
      ctx.save();
      var g = ctx.createRadialGradient(p[0], p[1] - r * 0.2, 4, p[0], p[1], r);
      g.addColorStop(0, "rgba(130, 100, 70, 0.28)");
      g.addColorStop(1, "rgba(130, 100, 70, 0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
  var _drawBattleAnimUnits = drawBattleAnim;
  drawBattleAnim = function (a) {
    if (!a) return;
    /* Keep engine particles / effects, replace unit glyphs. */
    var fr = a.forces || { roman: 1, enemy: 1 };
    var maxF = Math.max(fr.roman, fr.enemy, 1);
    (a.units || []).forEach(function (u) {
      if (u.lat == null) return;
      var p = toScreen(u.lon, u.lat);
      var roman = /roman|rome|west|east|byz/.test(String(u.side));
      var sizeBase = 12 + 16 * ((roman ? fr.roman : fr.enemy) / maxF);
      var scatter = u.scatter || 0;
      var bits = scatter > 0.15 ? 5 : 3;
      var fill = roman ? "#9a2a2a" : "#2f4d6e";
      var rim = roman ? "#3a1010" : "#152232";
      var i, jx, jy, w, h;
      /* Block formation: a tight cluster of rectangles. */
      var cols = scatter > 0.15 ? 1 : 2;
      var rows = scatter > 0.15 ? bits : 2;
      var k = 0;
      for (var r = 0; r < rows; r++) {
        for (var c = 0; c < cols; c++) {
          jx = (c - (cols - 1) / 2) * (sizeBase * 0.55);
          jy = (r - (rows - 1) / 2) * (sizeBase * 0.38);
          if (scatter) { jx += (k - 2) * 7 * scatter; jy += ((k % 3) - 1) * 6 * scatter; }
          w = sizeBase * (roman ? 1 : 0.95) * (1 - scatter * 0.4);
          h = sizeBase * 0.58 * (1 - scatter * 0.4);
          ctx.save();
          ctx.globalAlpha = scatter ? 1 - scatter * 0.75 : 1;
          ctx.fillStyle = fill;
          ctx.strokeStyle = rim;
          ctx.lineWidth = 1.35;
          if (typeof roundRect === "function") {
            roundRect(p[0] - w / 2 + jx, p[1] - h / 2 + jy, w, h, 2);
            ctx.fill(); ctx.stroke();
          } else {
            ctx.fillRect(p[0] - w / 2 + jx, p[1] - h / 2 + jy, w, h);
            ctx.strokeRect(p[0] - w / 2 + jx, p[1] - h / 2 + jy, w, h);
          }
          ctx.restore();
          k++;
        }
      }
      /* Small side-coloured banner. */
      if (scatter < 0.5) {
        var bx = p[0] + sizeBase * 0.15, by = p[1] - sizeBase * 0.7;
        ctx.save();
        ctx.strokeStyle = rim;
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(bx, p[1] - sizeBase * 0.2); ctx.lineTo(bx, by); ctx.stroke();
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + 9, by + 4);
        ctx.lineTo(bx, by + 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        var tag = unitBannerLabel(u);
        if (tag) {
          ctx.font = "9px Palatino, Georgia, serif";
          ctx.fillStyle = "rgba(20,12,10,0.78)";
          var tw = ctx.measureText(tag).width;
          ctx.fillRect(p[0] - tw / 2 - 3, p[1] + sizeBase * 0.55, tw + 6, 11);
          ctx.fillStyle = "#f3ead2";
          ctx.fillText(tag, p[0] - tw / 2, p[1] + sizeBase * 0.55 + 9);
        }
        ctx.restore();
      }
    });
    (a.particles || []).forEach(function (p) {
      ctx.save();
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, 2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });
    if (a.fuller && a.midT > 0.02 && a.midT < 0.95) {
      var label = a.tactics ? currentPhaseLabel(a) : a.battle.name;
      if (label) {
        var lp = toScreen(a.target.lon, a.target.lat);
        ctx.save();
        ctx.font = "13px Palatino, Georgia, serif";
        var tw = ctx.measureText(label).width;
        ctx.fillStyle = "rgba(12,10,8,0.72)";
        ctx.fillRect(lp[0] - tw / 2 - 8, lp[1] - 52, tw + 16, 20);
        ctx.fillStyle = "#d4b15a";
        ctx.fillText(label, lp[0] - tw / 2, lp[1] - 38);
        ctx.restore();
      }
    }
  };
  function unitBannerLabel(u) {
    var n = String(u.name || "").replace(/\(.*?\)/g, "").trim();
    var m = n.match(/velites|legion(?:s|aries)?|infantry|cavalry|slingers?|elephants?|skirmishers?|archers?|cohorts?|fleet|engines?/i);
    if (m) return m[0].charAt(0).toUpperCase() + m[0].slice(1).toLowerCase();
    var parts = n.split(/\s+/).filter(Boolean);
    return parts.length ? parts[parts.length - 1] : "";
  }

  function hookSyncSeek() {
    var audio = $("#voiceAudio");
    if (!audio || audio._syncSeekHook) return;
    audio._syncSeekHook = true;
    audio.addEventListener("seeked", function () {
      if (!state.syncRun) return;
      var t = audio.currentTime || 0;
      applySyncAt(t, { jump: true });
      draw();
    });
  }

  /* ---------- Latin line + translation reveal ---------- */
  function latinKey(id) {
    return String(id || "").replace(/^latin[_:]/, "");
  }
  function tokenizeLine(s) {
    return String(s || "").trim().split(/\s+/).filter(Boolean);
  }
  function latinWordTimes(id, latin, duration) {
    var key = latinKey(id);
    var words = tokenizeLine(latin);
    var clips = (state.voiceTimings && state.voiceTimings.clips) || {};
    var rec = clips["latin_" + key] || clips[key] || clips["latin:" + key];
    var timed = (rec && rec.words) || [];
    var out = [], i, t;
    if (timed.length && words.length) {
      for (i = 0; i < words.length; i++) {
        t = (timed[Math.min(i, timed.length - 1)] || {}).t;
        if (t == null) t = (duration || 3) * (i / Math.max(1, words.length));
        out.push({ w: words[i], t: t });
      }
      return out;
    }
    var dur = duration || 3;
    for (i = 0; i < words.length; i++) {
      out.push({ w: words[i], t: dur * (i / Math.max(1, words.length)) });
    }
    return out;
  }
  function englishWordTimes(english, duration) {
    var words = tokenizeLine(english);
    var dur = duration || 3;
    return words.map(function (w, i) {
      return { w: w, t: 0.15 + (dur * 0.85) * (i / Math.max(1, words.length)) };
    });
  }
  function ensureLatinDom() {
    var el = $("#latinLine");
    if (!el) {
      el = document.createElement("div");
      el.id = "latinLine";
      el.setAttribute("aria-hidden", "true");
      var host = $("#app") || document.body;
      host.appendChild(el);
    }
    var audio = $("#latinAudio");
    if (!audio) {
      audio = document.createElement("audio");
      audio.id = "latinAudio";
      audio.preload = "none";
      document.body.appendChild(audio);
    }
    return { el: el, audio: audio };
  }
  function hideLatinReveal() {
    var dom = ensureLatinDom();
    if (dom.el) { dom.el.classList.remove("on"); dom.el.innerHTML = ""; }
    if (dom.audio) { try { dom.audio.pause(); } catch (e) {} }
    state.latinRun = null;
  }
  function startLatinReveal(id, opts) {
    opts = opts || {};
    var lines = (state.voice && state.voice.latin_lines) || {};
    var key = latinKey(id);
    var L = lines[key] || lines[id] || null;
    if (!L) return false;
    var dur = L.duration_seconds || opts.duration || 3;
    var lat = latinWordTimes(key, L.latin, dur);
    var en = englishWordTimes(L.english || L.translation || "", dur);
    var dom = ensureLatinDom();
    var html = "<div class='ll-latin'>";
    lat.forEach(function (w, i) {
      html += "<span class='ll-w' data-i='" + i + "'>" + (typeof esc === "function" ? esc(w.w) : w.w) + "</span> ";
    });
    html += "</div><div class='ll-en'>";
    en.forEach(function (w, i) {
      html += "<span class='ll-w' data-e='" + i + "'>" + (typeof esc === "function" ? esc(w.w) : w.w) + "</span> ";
    });
    html += "</div>";
    if (L.source) html += "<div class='ll-src'>" + (typeof esc === "function" ? esc(L.source) : L.source) + "</div>";
    dom.el.innerHTML = html;
    dom.el.classList.add("on");
    state.latinRun = { id: key, latin: lat, en: en, duration: dur, t0: performance.now(), fallback: !!opts.fallback };
    if (!state.muted && !opts.silent && L.audio && dom.audio) {
      try {
        dom.audio.src = L.audio;
        dom.audio.currentTime = opts.at || 0;
        var play = dom.audio.play();
        if (play && play.catch) play.catch(function () { if (state.latinRun) state.latinRun.fallback = true; });
      } catch (err) { state.latinRun.fallback = true; }
    } else {
      state.latinRun.fallback = true;
    }
    tickLatinReveal();
    return true;
  }
  function latinClock() {
    var run = state.latinRun;
    if (!run) return 0;
    var audio = $("#latinAudio");
    if (audio && audio.src && !run.fallback && isFinite(audio.currentTime) && (audio.currentTime > 0 || !audio.paused)) {
      return audio.currentTime;
    }
    return Math.max(0, (performance.now() - run.t0) / 1000);
  }
  function tickLatinReveal() {
    var run = state.latinRun;
    if (!run) return;
    var el = $("#latinLine");
    if (!el) return;
    var t = latinClock();
    var spans = el.querySelectorAll(".ll-latin .ll-w");
    run.latin.forEach(function (w, i) {
      if (spans[i]) spans[i].classList.toggle("on", t + 0.02 >= w.t);
    });
    var es = el.querySelectorAll(".ll-en .ll-w");
    run.en.forEach(function (w, i) {
      if (es[i]) es[i].classList.toggle("on", t + 0.02 >= w.t);
    });
    var enBox = el.querySelector(".ll-en");
    if (enBox) enBox.classList.toggle("on", t >= (run.en[0] ? run.en[0].t : 0.2));
    if (t >= (run.duration || 3) + 0.6) {
      var audio = $("#latinAudio");
      if (!audio || audio.ended || audio.paused || run.fallback) hideLatinReveal();
    }
  }
  function latinHookHit(L, cue) {
    if (!L) return false;
    var hook = String(L.play_after || "");
    var line = String((cue && (cue.line || cue.event || "")) || "");
    var title = String((cue && (cue.event_title || cue.event || cue.title)) || "");
    var blob = (line + " " + title).toLowerCase();
    var quoted = hook.match(/cue '([^']+)'/) || hook.match(/after '([^']+)'/) || hook.match(/right after '([^']+)'/);
    if (quoted && line && line.toLowerCase().indexOf(quoted[1].toLowerCase()) >= 0) return true;
    if (L.event_title && (title === L.event_title || blob.indexOf(String(L.event_title).toLowerCase()) >= 0)) return true;
    if (/title_card/.test(hook) && /capital of the world/i.test(line)) return true;
    if (/zela/i.test(hook) && /zela/i.test(blob)) return true;
    if (/ides/i.test(hook) && /ides of march|you too|teknon/i.test(blob)) return true;
    if (/give me back my legions/i.test(hook) && /give me back my legions/i.test(blob)) return true;
    return false;
  }
  var _maybePlayLatinN = maybePlayLatin;
  maybePlayLatin = function (c) {
    try { if (_maybePlayLatinN) _maybePlayLatinN(c); } catch (err) {}
    var lines = (state.voice && state.voice.latin_lines) || {};
    Object.keys(lines).forEach(function (k) {
      var L = lines[k];
      if (latinHookHit(L, c)) {
        if (state.latinRun && state.latinRun.id === latinKey(k)) return;
        startLatinReveal(k);
      }
    });
  };

  function previewNarrationSync(clipId, t) {
    var pack = (state.narrationSync && state.narrationSync.clips) || {};
    var clip = pack[clipId];
    if (!clip) return false;
    var kind = clip.kind;
    var savedReduced = state.reduced;
    state.reduced = false;
    if (kind === "battle") {
      var y = clip.year != null ? clip.year : clip.id;
      setYear(y, { silent: true, skipBattles: true, skipFacts: true });
      playBattle(y, { manual: true, preview: true });
      var a = state.battleAnim;
      if (a) {
        a.preview = true;
        a.holdT = t;
        a.intro = 0;
        a.outro = 0;
        a.cardShown = true;
        applySyncPhases(clip);
        a.voiceDur = clip.duration;
        a.duration = ((clip.duration || 30) + 8) * 1000;
        a.midT = clip.duration ? clamp(t / clip.duration, 0, 1) : 0;
        a.t0 = performance.now() - (t * 1000);
        a._rafZero = performance.now() - (t * 1000);
        applyBattleFieldCam(a);
        poseBattleToVoice(a, t);
        if (typeof hideCard === "function") hideCard();
        if (typeof updateBattleAnim === "function") updateBattleAnim(performance.now());
        if (typeof hideCard === "function") hideCard();
        applyBattleFieldCam(a);
        poseBattleToVoice(a, t);
      }
    } else if (clip.year != null) {
      setYear(clip.year, { silent: true, skipBattles: true, skipFacts: true });
    } else if (clip.border && clip.border.startYear != null) {
      setYear(clip.border.startYear, { silent: true, skipBattles: true, skipFacts: true });
    }
    startNarrationSync(kind, clip.id, clip.year, { clip: clip, virtual: t, at: t, fallback: true });
    applySyncAt(t, { jump: true });
    if (state.syncFly) {
      var f = state.syncFly;
      state.cam.lon = f.to.lon; state.cam.lat = f.to.lat; state.cam.scale = f.to.scale;
      state.syncFly = null;
    }
    (state.syncRoutes || []).forEach(function (s) {
      s.progress = clamp((t - s.t0) / (s.ms / 1000), 0, 1);
    });
    if (clip.border) state.syncYear = borderYearAt(clip.border, t, clip.duration || 30);
    var hold = performance.now() - 520;
    (state.syncPulses || []).forEach(function (p) { p.t0 = hold; });
    (state.syncPins || []).forEach(function (p) { p.t0 = hold; });
    (state.syncLabels || []).forEach(function (p) { p.t0 = hold; });
    (state.syncHighlights || []).forEach(function (p) { p.t0 = hold; });
    (state.syncFlashes || []).forEach(function (p) { p.t0 = hold; });
    draw();
    document.documentElement.dataset.syncPreview = "1";
    document.documentElement.dataset.cam = [state.cam.lon.toFixed(2), state.cam.lat.toFixed(2), Math.round(state.cam.scale)].join(",");
    state.reduced = savedReduced;
    return true;
  }

  var _loadAllN = loadAll;
  loadAll = async function () {
    await _loadAllN();
    var inline = readInline("narration-sync");
    if (inline) loadNarrationSync(inline);
    try {
      var man = await tryFetch("narration-manifest.json");
      if (man) applyNarrationManifest(man);
    } catch (err) {}
    try {
      var data = await tryFetch("narration-sync.json");
      if (data) loadNarrationSync(data);
    } catch (err) {}
    try {
      var vt = readInline("voice-timings") || await tryFetch("voice-timings.json");
      if (vt && vt.clips) state.voiceTimings = vt;
    } catch (err) {}
    ensureLatinDom();
  };

  function applyNarrationManifest(man) {
    if (!man || typeof man !== "object") return;
    state.narrationManifest = man;
    var clips = Array.isArray(man.clips) ? man.clips : [];
    clips.forEach(function (c) {
      if (!c || !c.id) return;
      var rec = {
        title: c.title,
        script: c.script,
        audio: c.audio,
        duration_seconds: c.duration,
        cues: c.cues || [],
        voice: c.voice
      };
      if (c.kind === "era" && c.era) state.voice.eras[c.era] = Object.assign({}, state.voice.eras[c.era] || {}, rec);
      else if (c.kind === "battle" && c.year != null) state.voice.battles[String(c.year)] = Object.assign({}, state.voice.battles[String(c.year)] || {}, rec);
      else if (c.kind === "title") state.voice.title_card = Object.assign({}, state.voice.title_card || {}, rec);
      else if (c.kind === "arrival" && c.place) {
        state.voice.arrivals = state.voice.arrivals || {};
        state.voice.arrivals[c.place] = Object.assign({}, state.voice.arrivals[c.place] || {}, rec);
      } else if (c.kind === "spotlight" && c.year != null) {
        var sid = c.spotlight || "caesar-augustus";
        state.voice.spotlights[sid] = state.voice.spotlights[sid] || { beats: {} };
        if (!state.voice.spotlights[sid].beats) state.voice.spotlights[sid].beats = {};
        state.voice.spotlights[sid].beats[String(c.year)] = Object.assign({}, (state.voice.spotlights[sid].beats[String(c.year)] || {}), rec);
      }
      if (c.words && c.words.length) {
        state.voiceTimings = state.voiceTimings || { clips: {} };
        state.voiceTimings.clips = state.voiceTimings.clips || {};
        var key = String(c.audio || c.id).split("/").pop().replace(/\.mp3$/i, "");
        state.voiceTimings.clips[key] = { audio: c.audio, words: c.words };
      }
    });
  }

  window.RomeAtlas.loadNarrationSync = loadNarrationSync;
  window.RomeAtlas.previewNarrationSync = previewNarrationSync;
  window.RomeAtlas.startLatinReveal = startLatinReveal;
  window.RomeAtlas.startNarrationSync = startNarrationSync;
  window.RomeAtlas.stopNarrationSync = stopNarrationSync;
  window.RomeAtlas.playBattle = function (idOrYear, opts) {
    return playBattle(idOrYear, opts || { manual: true });
  };

  window.addEventListener("message", function (e) {
    var m = e && e.data;
    if (!m || typeof m !== "object") return;
    var typ = String(m.type || m.action || "").replace(/^rome-atlas\//, "");
    if (typ === "loadNarrationSync" && (m.data || m.sync)) loadNarrationSync(m.data || m.sync);
    if (typ === "previewNarrationSync") previewNarrationSync(m.clip || m.id, m.t || m.seconds || 0);
  });

  /* Query helper: ?notitle=1&syncPreview=era:mediterranean-expansion&t=12.8 */
  var _initSyncPrev = init;
  init = async function () {
    await _initSyncPrev();
    try {
      var q = parseQuery();
      if (q.syncPreview) {
        var t = parseFloat(q.t || q.seconds || 0) || 0;
        setTimeout(function () { previewNarrationSync(q.syncPreview, t); }, 40);
      }
      if (q.latin || q.latinPreview) {
        var lt = parseFloat(q.t || q.seconds || 0) || 0;
        setTimeout(function () {
          startLatinReveal(q.latin || q.latinPreview, { fallback: true, silent: true, at: lt });
          if (state.latinRun) { state.latinRun.t0 = performance.now() - lt * 1000; tickLatinReveal(); }
        }, 80);
      }
    } catch (err) {}
  };


  /* ===================== v8: Roman map art pass ===================== */
  var ART = {
    mix: 0, mixTo: 0, mixT: 0, anim: 0,
    C: {
      parchment: "#DCC9A0", parchmentLight: "#E9DBB9", parchmentDark: "#C4AC7E", ink: "#2B2118", sepia: "#4A3826", faded: "#6D5A43",
      sea: "#1a2428", seaDeep: "#101618", seaShallow: "#24343a", river: "#3d6a68", riverDark: "#2c5250", coast: "#8a8078",
      road: "#B5342A", roadLight: "#CE5642", mountain: "#B98A4E", mountainPink: "#C99A8A", mountainInk: "#8E6A3E", forest: "#7E8F5A",
      gold: "#D4AF37", porphyry: "#66023C", mosaicLand: "#E2CC9A", mosaicSea: "#24343a"
    },
    pois: [], poiSource: "built-in", hits: [], style: null, artifacts: [], poiOpen: null
  };
  var ROMAN_MOUNTAINS = [
    { n: "ALPES", p: [[7.0,44.1],[6.9,44.9],[7.0,45.9],[8.0,46.3],[9.0,46.4],[10.3,46.5],[11.5,46.8],[12.8,46.7],[13.8,46.4]] },
    { n: "APENNINVS", p: [[8.5,44.4],[9.8,44.3],[11.0,44.0],[12.3,43.4],[13.2,42.6],[14.0,41.9],[15.0,41.0],[15.8,40.3],[16.2,39.4],[16.1,38.5]] },
    { n: "PYRENAEI", p: [[-1.7,43.1],[-0.5,42.9],[0.7,42.7],[1.8,42.5],[2.9,42.4]] },
    { n: "ATLAS", p: [[-9.0,30.8],[-7.5,31.3],[-5.5,32.5],[-3.5,33.5],[-1.0,34.5],[1.5,35.4],[4.0,35.8],[6.5,35.6],[8.5,35.4]] },
    { n: "TAVRVS", p: [[29.5,37.0],[31.5,37.2],[33.5,37.0],[35.0,37.3],[36.5,37.8],[38.5,38.2],[40.5,38.4]] },
    { n: "HAEMVS", p: [[22.5,43.3],[24.0,42.8],[25.5,42.7],[27.0,42.7]] },
    { n: "CARPATES", p: [[18.5,49.3],[20.5,49.4],[22.5,49.0],[24.0,48.0],[25.2,47.3],[25.8,46.2],[25.0,45.5],[23.5,45.4],[22.3,45.0]] },
    { n: "CAVCASVS", p: [[37.5,44.6],[40.0,43.6],[42.5,43.0],[44.5,42.6],[46.5,41.9],[48.5,41.0]] },
    { n: "ZAGRVS", p: [[45.0,37.5],[46.0,35.5],[47.5,34.0],[49.0,32.5],[50.5,31.0],[52.0,29.5]] },
    { n: "PINDVS", p: [[20.3,40.6],[21.0,39.8],[21.6,39.0],[21.9,38.4]] },
    { n: "LIBANVS", p: [[35.8,34.6],[35.9,34.0],[35.6,33.4]] },
    { n: "", p: [[14.5,45.5],[16.0,44.5],[17.5,43.6],[19.0,42.8],[20.0,42.0]] },
    { n: "", p: [[31.5,41.0],[34.5,41.3],[37.5,40.8],[40.5,40.6]] }
  ];
  var ROMAN_RIVERS = [
    { n: "TIBERIS", p: [[12.0,43.8],[12.2,43.2],[12.4,42.6],[12.5,42.1],[12.47,41.9],[12.25,41.74]] },
    { n: "PADVS", p: [[7.1,44.7],[7.7,45.05],[8.6,45.1],[9.7,45.1],[10.6,45.0],[11.6,44.95],[12.4,44.95]] },
    { n: "RHENVS", p: [[9.5,46.8],[9.5,47.4],[8.6,47.6],[7.6,47.6],[7.6,48.6],[8.2,49.0],[8.4,49.6],[8.25,50.0],[7.6,50.4],[7.0,50.9],[6.6,51.6],[5.9,51.9],[4.5,51.9]] },
    { n: "DANVVIVS", p: [[8.5,48.0],[10.0,48.4],[12.1,49.0],[13.5,48.6],[16.4,48.2],[17.8,47.8],[19.0,47.5],[18.9,46.0],[19.5,45.2],[20.4,44.8],[22.0,44.6],[22.6,44.0],[24.0,43.7],[26.0,43.9],[27.9,44.1],[28.3,45.3],[29.6,45.2]] },
    { n: "RHODANVS", p: [[8.3,46.5],[7.0,46.2],[6.15,46.2],[5.4,45.8],[4.83,45.75],[4.8,44.9],[4.7,44.0],[4.6,43.5]] },
    { n: "NILVS", p: [[32.9,24.0],[32.6,25.7],[31.5,26.8],[31.2,27.6],[30.8,28.6],[31.25,30.05],[30.7,31.0],[30.3,31.4]] },
    { n: "EVPHRATES", p: [[38.8,39.5],[38.5,38.0],[38.0,37.0],[38.1,36.0],[39.5,35.6],[40.5,34.9],[41.6,34.4],[42.5,33.6],[43.8,32.6],[44.4,32.0],[45.5,31.2],[47.0,30.9],[48.0,30.4]] },
    { n: "TIGRIS", p: [[40.0,38.3],[42.0,37.3],[43.1,36.3],[43.6,35.0],[44.3,33.6],[44.4,33.3],[45.5,32.6],[46.5,31.6],[47.0,31.0]] },
    { n: "IBERVS", p: [[-4.1,43.0],[-2.9,42.6],[-1.9,42.1],[-0.9,41.65],[0.2,41.2],[0.8,40.7]] },
    { n: "BAETIS", p: [[-3.3,37.8],[-4.8,37.9],[-6.0,37.4],[-6.35,36.8]] },
    { n: "BAGRADAS", p: [[8.0,36.3],[9.0,36.5],[9.8,36.8],[10.2,37.1]] }
  ];
  var R_ = [12.49, 41.88];
  var ROMAN_ROADS = [
    { n: "VIA APPIA", from: -312, p: [R_, [13.25,41.29], [14.25,41.08], [14.78,41.13], [15.82,40.96], [17.24,40.47], [17.94,40.63]] },
    { n: "VIA AVRELIA", from: -241, p: [R_, [11.8,42.09], [11.29,42.41], [10.4,43.72], [8.93,44.41]] },
    { n: "VIA FLAMINIA", from: -220, p: [R_, [12.52,42.52], [13.01,43.84], [12.57,44.06]] },
    { n: "VIA AEMILIA", from: -187, p: [[12.57,44.06], [11.34,44.49], [10.93,44.65], [10.33,44.8], [9.69,45.05]] },
    { n: "VIA POSTVMIA", from: -148, p: [[8.93,44.41], [8.86,44.9], [9.69,45.05], [10.02,45.13], [10.99,45.44], [13.37,45.77]] },
    { n: "VIA EGNATIA", from: -146, p: [[19.45,41.32], [20.8,41.1], [22.95,40.64], [23.85,40.82], [24.28,41.01], [26.6,40.9], [28.98,41.01]] },
    { n: "VIA DOMITIA", from: -118, p: [[6.64,44.9], [5.7,44.4], [4.8,43.95], [4.36,43.84], [3.0,43.18], [2.8,42.5]] },
    { n: "VIA AVGVSTA", from: -8, p: [[2.8,42.5], [1.25,41.12], [-0.38,39.47], [-0.98,37.6], [-4.78,37.88], [-5.99,37.39], [-6.29,36.53]] },
    { n: "VIA AGRIPPA", from: -20, p: [[4.63,43.68], [4.83,45.76], [5.04,47.32], [6.18,48.69], [6.64,49.75], [6.96,50.94]] },
    { n: "VIA CLAVDIA AVGVSTA", from: 47, p: [[12.4,45.5], [11.12,46.07], [10.9,48.37]] },
    { n: "VIA TRAIANA", from: 109, p: [[14.78,41.13], [15.55,41.2], [16.07,41.22], [16.87,41.12], [17.94,40.63]] },
    { n: "VIA SEBASTE", from: -6, p: [[30.7,36.9], [30.55,37.75], [31.9,38.0], [32.48,37.87]] },
    { n: "STRATA DIOCLETIANA", from: 300, p: [[36.3,33.5], [38.27,34.55], [38.8,35.9]] }
  ];
  var SEA_LABELS = [
    { t: "MARE NOSTRVM", lon: 17.0, lat: 34.6, s: 1.5 },
    { t: "OCEANVS", lon: -11.2, lat: 41.5, s: 1.35, rot: -1.5708 },
    { t: "PONTVS EVXINVS", lon: 34.6, lat: 43.3, s: 1.0 },
    { t: "MARE ADRIATICVM", lon: 15.9, lat: 42.9, s: 0.62, rot: -0.68 },
    { t: "MARE TYRRHENVM", lon: 11.6, lat: 39.9, s: 0.62 },
    { t: "MARE AEGAEVM", lon: 25.2, lat: 38.6, s: 0.55, rot: -1.3 },
    { t: "MARE IONIVM", lon: 18.6, lat: 37.6, s: 0.6 },
    { t: "OCEANVS GERMANICVS", lon: 3.6, lat: 55.6, s: 0.85 },
    { t: "MARE CASPIVM", lon: 50.8, lat: 41.6, s: 0.7, rot: -1.45 },
    { t: "SINVS ARABICVS", lon: 37.6, lat: 21.8, s: 0.55, rot: -1.05 },
    { t: "SINVS PERSICVS", lon: 50.6, lat: 27.6, s: 0.55, rot: -0.6 }
  ];
  var REGION_LABELS = [
    { t: "ITALIA", lon: 14.6, lat: 41.4, rot: -0.85 }, { t: "GALLIA", lon: 2.6, lat: 46.6 }, { t: "HISPANIA", lon: -4.3, lat: 39.8 },
    { t: "AFRICA", lon: 8.6, lat: 33.6 }, { t: "AEGYPTVS", lon: 30.4, lat: 26.4 }, { t: "GRAECIA", lon: 22.1, lat: 39.4, rot: -0.9 },
    { t: "ASIA", lon: 29.4, lat: 38.7 }, { t: "SYRIA", lon: 37.6, lat: 35.2, rot: -1.2 }, { t: "GERMANIA", lon: 10.5, lat: 51.8 },
    { t: "BRITANNIA", lon: -1.9, lat: 52.6 }, { t: "DACIA", lon: 24.4, lat: 46.1 }, { t: "MAVRETANIA", lon: -4.4, lat: 33.0 },
    { t: "ARABIA", lon: 42.0, lat: 26.5 }, { t: "MESOPOTAMIA", lon: 42.1, lat: 35.6, rot: -0.5 }, { t: "ARMENIA", lon: 42.6, lat: 39.9 },
    { t: "CAPPADOCIA", lon: 35.4, lat: 38.9 }, { t: "PANNONIA", lon: 18.3, lat: 46.6 }, { t: "THRACIA", lon: 25.6, lat: 41.9 },
    { t: "LIBYA", lon: 20.5, lat: 29.0 }, { t: "SARMATIA", lon: 33.5, lat: 49.5 }
  ];
  var STIPPLE = [
    { k: "desert", c: [10, 27.2], r: [13, 3.6], n: 420, label: "DESERTA LIBYAE" },
    { k: "desert", c: [27.6, 25.8], r: [4.2, 3.4], n: 120 },
    { k: "desert", c: [43, 27.4], r: [6.5, 4.2], n: 220 },
    { k: "desert", c: [39.4, 32.6], r: [3, 1.6], n: 70 },
    { k: "forest", c: [11.2, 50.4], r: [3.8, 1.2], n: 16, label: "SILVA HERCYNIA" },
    { k: "forest", c: [5.7, 50.0], r: [1.2, 0.5], n: 5 },
    { k: "forest", c: [8.7, 52.0], r: [1.1, 0.4], n: 4 },
    { k: "forest", c: [16.5, 52.5], r: [3.2, 1.2], n: 9 }
  ];

  /* Built-in points of interest (Peutinger-style vignettes). `act` = [[from,to],...], to null = still standing. */
  var BUILTIN_POIS = [
    { id: "roma", la: "ROMA", gr: "Ῥώμη", en: "Rome", lon: 12.48, lat: 41.89, act: [[-753, null]], type: "roma", rank: 1, note: "Caput mundi: the city on the Tiber that gave the empire its name. The Peutinger Table enthrones her as a goddess in a medallion." },
    { id: "carthago", la: "CARTHAGO", gr: "Καρχηδών", en: "Carthage", lon: 10.32, lat: 36.85, act: [[-814, -146], [-29, 698]], type: "city", rank: 1, note: "Phoenician rival of Rome, razed in 146 BC; refounded as a Roman colony under Augustus, it became the great city of Roman Africa until the Arab conquest of 698." },
    { id: "alexandria", la: "ALEXANDRIA", gr: "Ἀλεξάνδρεια", en: "Alexandria", lon: 29.92, lat: 31.2, act: [[-331, null]], type: "city", rank: 1, note: "Founded by Alexander in 331 BC; capital of the Ptolemies, then Rome's granary city and home of the great Library." },
    { id: "pharos", la: "PHAROS", gr: "Φάρος", en: "Lighthouse of Alexandria", lon: 29.885, lat: 31.214, act: [[-280, 1323]], type: "pharos", rank: 3, dx: -14, note: "One of the Seven Wonders, finished about 280 BC; damaged by earthquakes and gone by the 14th century." },
    { id: "antiochia", la: "ANTIOCHIA", gr: "Ἀντιόχεια", en: "Antioch", lon: 36.16, lat: 36.2, act: [[-300, null]], type: "antioch", rank: 1, note: "Seleucid capital on the Orontes, later the great city of Roman Syria. The Peutinger Table shows her Tyche seated above the swimming river god." },
    { id: "athenae", la: "ATHENAE", gr: "Ἀθῆναι", en: "Athens", lon: 23.73, lat: 37.98, act: [[-1000, null]], type: "temple", rank: 1, note: "City of the Parthenon and the schools of philosophy, where Romans of the elite went to study." },
    { id: "byzantium", la: "BYZANTIVM", gr: "Βυζάντιον", en: "Byzantium", lon: 28.98, lat: 41.01, act: [[-667, 329]], type: "city", rank: 2, note: "Greek colony on the Bosporus, refounded by Constantine as his new capital in AD 330." },
    { id: "constantinopolis", la: "CONSTANTINOPOLIS", gr: "Κωνσταντινούπολις", en: "Constantinople", lon: 28.98, lat: 41.01, act: [[330, 1453]], type: "cpl", rank: 1, note: "New Rome, dedicated by Constantine in 330; capital of the Eastern Roman Empire until its fall on 29 May 1453." },
    { id: "hagia_sophia", la: "HAGIA SOPHIA", gr: "Ἁγία Σοφία", en: "Hagia Sophia", lon: 28.98, lat: 41.008, act: [[537, null]], type: "church", rank: 3, minScale: 70, dy: 16, note: "Justinian's Great Church, dedicated in 537, for nearly a thousand years the largest church in the world." },
    { id: "massilia", la: "MASSILIA", gr: "Μασσαλία", en: "Marseille", lon: 5.37, lat: 43.3, act: [[-600, null]], type: "port", rank: 2, note: "Greek colony of Phocaea, Rome's old ally in the West; taken by Caesar in 49 BC." },
    { id: "londinium", la: "LONDINIVM", en: "London", lon: -0.09, lat: 51.51, act: [[47, null]], type: "city", rank: 2, note: "Founded soon after the Claudian invasion of AD 43; burned by Boudica in 60 or 61, then the chief city of Britannia." },
    { id: "lugdunum", la: "LVGDVNVM", en: "Lyon", lon: 4.83, lat: 45.76, act: [[-43, null]], type: "city", rank: 2, note: "Colony founded 43 BC at the meeting of Rhône and Saône; seat of the Altar of the Three Gauls." },
    { id: "mediolanum", la: "MEDIOLANVM", en: "Milan", lon: 9.19, lat: 45.46, act: [[-222, null]], type: "city", rank: 2, note: "Gallic town taken by Rome in 222 BC; an imperial residence from the late 3rd century, where Constantine and Licinius met in 313." },
    { id: "ravenna", la: "RAVENNA", en: "Ravenna", lon: 12.2, lat: 44.42, act: [[-89, null]], type: "city", rank: 2, note: "Base of the Adriatic fleet; capital of the Western Empire from 402 and later of the Byzantine exarchate until 751." },
    { id: "treveri", la: "AVGVSTA TREVERORVM", en: "Trier", lon: 6.64, lat: 49.75, act: [[-16, null]], type: "city", rank: 2, note: "Founded under Augustus; an imperial capital in the 4th century, guarding the Rhine frontier." },
    { id: "hierosolyma", la: "HIEROSOLYMA", gr: "Ἱεροσόλυμα", en: "Jerusalem", lon: 35.23, lat: 31.78, act: [[-1000, null]], type: "temple", rank: 2, note: "Taken by Pompey in 63 BC; the Temple was destroyed by Titus in AD 70 and the city refounded as Aelia Capitolina about 130." },
    { id: "ephesus", la: "EPHESVS", gr: "Ἔφεσος", en: "Ephesus", lon: 27.34, lat: 37.94, act: [[-1000, 1300]], type: "temple", rank: 2, note: "Seat of the governor of Asia and of the Temple of Artemis, one of the Seven Wonders." },
    { id: "syracusae", la: "SYRACVSAE", gr: "Συράκουσαι", en: "Syracuse", lon: 15.29, lat: 37.08, act: [[-734, null]], type: "city", rank: 2, note: "Greatest Greek city of Sicily; taken by Rome in 212 BC, when Archimedes was killed." },
    { id: "corinthus", la: "CORINTHVS", gr: "Κόρινθος", en: "Corinth", lon: 22.93, lat: 37.91, act: [[-900, -146], [-44, null]], type: "city", rank: 3, note: "Sacked by Mummius in 146 BC, the same year as Carthage; refounded by Caesar as a colony in 44 BC." },
    { id: "tarraco", la: "TARRACO", en: "Tarragona", lon: 1.25, lat: 41.12, act: [[-218, null]], type: "city", rank: 2, note: "Base of the Scipios from 218 BC; capital of Hispania Tarraconensis." },
    { id: "gades", la: "GADES", gr: "Γάδειρα", en: "Cádiz", lon: -6.29, lat: 36.53, act: [[-1100, null]], type: "port", rank: 3, note: "Ancient Phoenician port beyond the Pillars of Hercules; allied to Rome from 206 BC." },
    { id: "nicomedia", la: "NICOMEDIA", gr: "Νικομήδεια", en: "İzmit", lon: 29.92, lat: 40.77, act: [[-264, null]], type: "city", rank: 3, note: "Capital of Bithynia and Diocletian's eastern residence." },
    { id: "thessalonica", la: "THESSALONICA", gr: "Θεσσαλονίκη", en: "Thessaloniki", lon: 22.94, lat: 40.64, act: [[-315, null]], type: "city", rank: 2, note: "Chief city of Macedonia on the Via Egnatia; Galerius built his palace and arch here." },
    { id: "sirmium", la: "SIRMIVM", en: "Sremska Mitrovica", lon: 19.61, lat: 44.97, act: [[-9, 582]], type: "city", rank: 3, note: "Imperial city on the Sava, birthplace of several emperors; fell to the Avars in 582." },
    { id: "aquileia", la: "AQVILEIA", en: "Aquileia", lon: 13.37, lat: 45.77, act: [[-181, 452]], type: "city", rank: 3, note: "Colony of 181 BC guarding the gateway to Italy; razed by Attila in 452." },
    { id: "pergamum", la: "PERGAMVM", gr: "Πέργαμον", en: "Pergamon", lon: 27.18, lat: 39.12, act: [[-300, null]], type: "temple", rank: 3, note: "Attalid capital bequeathed to Rome in 133 BC, becoming the province of Asia." },
    { id: "lepcis", la: "LEPCIS MAGNA", en: "Leptis Magna", lon: 14.29, lat: 32.64, act: [[-600, 700]], type: "city", rank: 3, note: "Birthplace of Septimius Severus, who lavished monuments on it." },
    { id: "cyrene", la: "CYRENE", gr: "Κυρήνη", en: "Cyrene", lon: 21.86, lat: 32.82, act: [[-631, 642]], type: "city", rank: 3, note: "Greek city of Libya, left to Rome in 96 BC." },
    { id: "damascus", la: "DAMASCVS", gr: "Δαμασκός", en: "Damascus", lon: 36.29, lat: 33.51, act: [[-1000, null]], type: "city", rank: 3, note: "Ancient Syrian city; lost to the Arabs in 634, then capital of the Umayyad caliphate." },
    { id: "palmyra", la: "PALMYRA", gr: "Παλμύρα", en: "Palmyra", lon: 38.27, lat: 34.55, act: [[-100, 1400]], type: "temple", rank: 3, note: "Caravan city of the desert. Under Zenobia it broke away (270–272) before Aurelian took it back." },
    { id: "ctesiphon", la: "CTESIPHON", gr: "Κτησιφῶν", en: "Ctesiphon", lon: 44.58, lat: 33.09, act: [[-120, 637]], type: "city", rank: 3, foreign: true, note: "Parthian and then Sasanian capital on the Tigris, sacked by Roman armies several times." },
    { id: "eboracum", la: "EBORACVM", en: "York", lon: -1.08, lat: 53.96, act: [[71, null]], type: "fort", rank: 3, note: "Legionary fortress where Constantine was acclaimed emperor in 306." },
    { id: "colonia", la: "COLONIA AGRIPPINA", en: "Cologne", lon: 6.96, lat: 50.94, act: [[50, null]], type: "city", rank: 3, note: "Colony of AD 50 on the Rhine, named for Agrippina, Claudius' wife." },
    { id: "vindobona", la: "VINDOBONA", en: "Vienna", lon: 16.37, lat: 48.21, act: [[15, null]], type: "fort", rank: 3, note: "Danube legionary fortress; Marcus Aurelius campaigned from here." },
    { id: "pyramides", la: "PYRAMIDES", gr: "Πυραμίδες", en: "Pyramids of Giza", lon: 31.13, lat: 29.98, act: [[-2560, null]], type: "pyramid", rank: 2, note: "Already two and a half thousand years old when Rome took Egypt in 30 BC; a sight for Roman tourists." },
    { id: "vallum_hadriani", la: "VALLVM HADRIANI", en: "Hadrian's Wall", lon: -2.3, lat: 55.0, act: [[122, 410]], type: "wall", rank: 2, path: [[-3.21,54.95],[-2.7,54.98],[-2.3,55.02],[-1.9,55.0],[-1.53,54.99]], note: "Begun in AD 122 on Hadrian's orders: 73 miles of stone from the Solway to the Tyne." },
    { id: "vallum_antonini", la: "VALLVM ANTONINI", en: "Antonine Wall", lon: -4.0, lat: 55.97, act: [[142, 162]], type: "wall", rank: 3, path: [[-4.45,55.93],[-4.0,55.98],[-3.6,56.0]], note: "Turf wall of Antoninus Pius, held for only about twenty years." },
    { id: "limes_germanicus", la: "LIMES GERMANICVS", en: "German frontier", lon: 9.2, lat: 49.3, act: [[83, 260]], type: "wall", rank: 3, path: [[7.5,50.4],[8.5,50.3],[8.9,49.5],[9.6,48.9],[10.4,48.95],[11.5,48.9],[12.0,48.95]], note: "Palisaded frontier between Rhine and Danube, given up around 260." },
    { id: "columnae_herculis", la: "COLVMNAE HERCVLIS", gr: "Ἡράκλειαι στῆλαι", en: "Pillars of Hercules", lon: -5.35, lat: 36.0, act: [[-2000, null]], type: "pillars", rank: 2, note: "The rocks of Gibraltar and Abila, edge of the known world, where the Inner Sea meets Ocean." },
    { id: "rubico", la: "RVBICO", en: "Rubicon", lon: 12.42, lat: 44.1, act: [[-200, null]], type: "river", rank: 3, note: "Little river marking Italy's border with Cisalpine Gaul. Caesar crossed it with an army in January 49 BC." },
    { id: "vesuvius", la: "VESVVIVS", en: "Vesuvius", lon: 14.43, lat: 40.82, act: [[-2000, null]], type: "volcano", rank: 3, note: "Erupted in AD 79, burying Pompeii and Herculaneum." },
    { id: "pompeii", la: "POMPEII", en: "Pompeii", lon: 14.49, lat: 40.75, act: [[-600, 79]], type: "city", rank: 3, minScale: 60, note: "Campanian town frozen by Vesuvius on its last day in AD 79." },
    { id: "pons_gardi", la: "PONS GARDI", en: "Pont du Gard", lon: 4.535, lat: 43.947, act: [[50, null]], type: "aqueduct", rank: 3, minScale: 50, note: "Three-tier aqueduct bridge carrying water to Nemausus (Nîmes), mid-1st century AD." },
    { id: "delphi", la: "DELPHI", gr: "Δελφοί", en: "Delphi", lon: 22.5, lat: 38.48, act: [[-800, 390]], type: "temple", rank: 3, note: "Oracle of Apollo, consulted by Romans as well as Greeks until the late 4th century." },
    { id: "ilium", la: "ILIVM", gr: "Ἴλιον", en: "Troy", lon: 26.24, lat: 39.96, act: [[-1200, 500]], type: "temple", rank: 3, note: "Troy of legend, from which Aeneas fled to Italy: the Romans' own origin story." }
  ];

  function artRng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function artDpr() { return canvas.width / (state.w || 1); }
  function geoXf() { var d = artDpr(), s = state.cam.scale; ctx.setTransform(d * s, 0, 0, d * s, d * (state.w / 2 - state.cam.lon * s), d * (state.h / 2 + state.cam.lat * s)); }
  function scrXf() { var d = artDpr(); ctx.setTransform(d, 0, 0, d, 0, 0); }
  function hexA(h, a) { var c = hexRgb(h); return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a + ")"; }
  function mixC(a, b, t) { return mixHex(a, b, clamp(t, 0, 1)); }

  function artBuild() {
    if (ART.built === COAST) return;
    ART.built = COAST;
    var P = new Path2D();
    (COAST.polys || []).forEach(function (p) {
      [p.e].concat(p.h || []).forEach(function (ring) {
        if (!ring || !ring.length) return;
        P.moveTo(ring[0][0], -ring[0][1]);
        for (var i = 1; i < ring.length; i++) P.lineTo(ring[i][0], -ring[i][1]);
        P.closePath();
      });
    });
    ART.land = P;
    var tc = document.createElement("canvas").getContext("2d");
    var isLand = function (lon, lat) { return tc.isPointInPath(P, lon, -lat, "evenodd"); };
    ART.isLand = isLand;
    var rnd = artRng(7);
    /* paper grain */
    var g = document.createElement("canvas"); g.width = g.height = 192;
    var gx = g.getContext("2d"), img = gx.createImageData(192, 192);
    for (var i = 0; i < img.data.length; i += 4) {
      var v = 200 + rnd() * 55;
      img.data[i] = v; img.data[i + 1] = v * 0.96; img.data[i + 2] = v * 0.88; img.data[i + 3] = 255;
    }
    gx.putImageData(img, 0, 0);
    gx.strokeStyle = "rgba(120,90,50,0.10)"; gx.lineWidth = 0.6;
    for (var f = 0; f < 46; f++) { var x = rnd() * 192, y = rnd() * 192; gx.beginPath(); gx.moveTo(x, y); gx.quadraticCurveTo(x + rnd() * 20 - 10, y + rnd() * 6 - 3, x + rnd() * 30 - 15, y + rnd() * 8 - 4); gx.stroke(); }
    ART.grain = ctx.createPattern(g, "repeat");
    /* mosaic tesserae (Madaba) */
    var mk = function (cols, seed) {
      var r2 = artRng(seed), c = document.createElement("canvas"); c.width = c.height = 60;
      var x2 = c.getContext("2d"); x2.fillStyle = "rgba(60,40,20,0.55)"; x2.fillRect(0, 0, 60, 60);
      for (var yy = 0; yy < 60; yy += 5) for (var xx = 0; xx < 60; xx += 5) {
        x2.fillStyle = cols[(r2() * cols.length) | 0];
        var o = (yy / 5) % 2 ? 2.5 : 0;
        x2.fillRect((xx + o) % 60 + 0.5, yy + 0.5, 4.1, 4.1);
        if (o && xx + o + 4.6 > 60) x2.fillRect(0, yy + 0.5, (xx + o + 4.6) - 60, 4.1);
      }
      return ctx.createPattern(c, "repeat");
    };
    var TC = ART.tessCols || ["#EADFC4", "#F4EFE0", "#C9A55B", "#A94B38", "#6F8B5E", "#4E7C86", "#2B2622"];
    ART.tessLand = mk([TC[0], TC[1], TC[2], TC[0], TC[2], TC[3]], 11);
    ART.tessSea = mk([TC[5], TC[5], TC[4], TC[1], TC[5]], 12);
    ART.tessFrame = mk(TC, 13);
    /* wash blobs */
    ART.blobs = [];
    for (var b = 0; b < 10; b++) ART.blobs.push({ lon: -14 + rnd() * 68, lat: 19 + rnd() * 42, r: 3 + rnd() * 6, c: [183, 154, 104], a: 0.04 + rnd() * 0.04 });
    /* open-sea wave glyphs */
    ART.waves = [];
    for (var lo = -15; lo <= 54; lo += 1.35) for (var la = 18.5; la <= 62; la += 1.15) {
      var jx = lo + (rnd() - 0.5) * 0.9, jy = la + (rnd() - 0.5) * 0.7;
      if (isLand(jx, jy) || isLand(jx + 0.6, jy) || isLand(jx - 0.6, jy) || isLand(jx, jy + 0.5) || isLand(jx, jy - 0.5)) continue;
      ART.waves.push([jx, jy]);
    }
    /* stipple */
    ART.stip = [];
    STIPPLE.forEach(function (s) {
      var pts = [], tries = 0;
      while (pts.length < s.n && tries++ < s.n * 6) {
        var a = rnd() * 6.283, rr = Math.sqrt(rnd());
        var x3 = s.c[0] + Math.cos(a) * s.r[0] * rr, y3 = s.c[1] + Math.sin(a) * s.r[1] * rr;
        if (isLand(x3, y3)) pts.push([x3, y3, rnd()]);
      }
      ART.stip.push({ k: s.k, pts: pts, label: s.label, c: s.c });
    });
  }

  function artMixTarget(y) {
    var e = eraAt(y) || {}, pe = ART.perEra && ART.perEra[e.id];
    if (pe && pe.blend && pe.blend.madaba != null) return +pe.blend.madaba;
    return ({ justinian: 0.4, "middle-byzantine": 0.55, "late-byzantine": 0.7 })[e.id] || 0;
  }
  function artTickMix() {
    var now = performance.now(), y = artYear();
    var to = artMixTarget(y), land = hexRgb(artLandTarget(y));
    if (ART.mixT === 0 || !ART.landRgb) { ART.mix = to; ART.mixT = now; ART.landRgb = land.slice(); return; }
    var dt = Math.min(0.1, (now - ART.mixT) / 1000); ART.mixT = now;
    var k = 1 - Math.exp(-dt / 0.8), moving = false;
    if (Math.abs(to - ART.mix) < 0.003) ART.mix = to; else { ART.mix += (to - ART.mix) * k; moving = true; }
    for (var i = 0; i < 3; i++) { var d = land[i] - ART.landRgb[i]; if (Math.abs(d) < 0.6) ART.landRgb[i] = land[i]; else { ART.landRgb[i] += d * k; moving = true; } }
    if (moving) artWant();
  }

  var _bgCache = null, _bgKey = "";
  function artBackground(th) {
    artBuild();
    artTickMix();
    var landKey = ART.landRgb ? ART.landRgb.map(function (v) { return Math.round(v); }).join(",") : "";
    var coastKey = (COAST && COAST.polys && COAST.polys.length) ? COAST.polys.length : 0;
    var key = [state.w, state.h, state.cam.lon.toFixed(2), state.cam.lat.toFixed(2), state.cam.scale.toFixed(2), (ART.mix || 0).toFixed(2), canvas.width, canvas.height, coastKey, landKey, ART.built === COAST ? 1 : 0].join("|");
    if (_bgCache && _bgKey === key && coastKey) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(_bgCache, 0, 0);
      ctx.restore();
      scrXf();
      return;
    }
    artBackgroundPaint(th);
    try {
      if (!_bgCache) _bgCache = document.createElement("canvas");
      if (_bgCache.width !== canvas.width || _bgCache.height !== canvas.height) {
        _bgCache.width = canvas.width;
        _bgCache.height = canvas.height;
      }
      var g = _bgCache.getContext("2d");
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, _bgCache.width, _bgCache.height);
      g.drawImage(canvas, 0, 0);
      _bgKey = coastKey ? key : "";
    } catch (e) { _bgKey = ""; }
    scrXf();
  }
  function artBackgroundPaint(th) {
    var w = state.w, h = state.h, s = state.cam.scale, m = ART.mix, C = ART.C;
    var tl = toScreen(0, 0), d = artDpr();
    var anchor = function (pat) { if (pat && pat.setTransform) pat.setTransform(new DOMMatrix([1, 0, 0, 1, (tl[0] % 384), (tl[1] % 384)])); return pat; };
    /* sea */
    scrXf();
    var sea = mixC(C.sea, C.mosaicSea, m);
    var gr = ctx.createRadialGradient(w * 0.5, h * 0.45, Math.min(w, h) * 0.1, w * 0.5, h * 0.5, Math.max(w, h) * 0.8);
    gr.addColorStop(0, mixC(sea, "#24343a", 0.18)); gr.addColorStop(1, mixC(C.seaDeep, C.mosaicSea, m));
    ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h);
    if (m > 0.01) { ctx.save(); ctx.globalAlpha = 0.16 * m; ctx.fillStyle = anchor(ART.tessSea); ctx.fillRect(0, 0, w, h); ctx.restore(); }
    ctx.save(); ctx.globalAlpha = 0.06; ctx.globalCompositeOperation = "multiply"; ctx.fillStyle = anchor(ART.grain); ctx.fillRect(0, 0, w, h); ctx.restore();
    /* coastal ripple bands (engraved hatching) */
    ctx.save(); geoXf(); ctx.lineJoin = "round";
    ctx.strokeStyle = "rgba(232,240,226,0.10)"; ctx.lineWidth = 26 / s; ctx.stroke(ART.land);
    ctx.strokeStyle = "rgba(232,240,226,0.13)"; ctx.lineWidth = 15 / s; ctx.stroke(ART.land);
    ctx.setLineDash([1.1 / s, 2.6 / s]); ctx.strokeStyle = "rgba(28,62,56,0.30)"; ctx.lineWidth = 9 / s; ctx.stroke(ART.land);
    ctx.setLineDash([]); ctx.strokeStyle = "rgba(240,244,232,0.28)"; ctx.lineWidth = 3.2 / s; ctx.stroke(ART.land);
    ctx.restore();
    /* open-sea wave marks */
    if (m < 0.9) {
      scrXf(); ctx.save(); ctx.strokeStyle = "rgba(30,64,58," + (0.15 * (1 - m)) + ")"; ctx.lineWidth = 0.8;
      var ws = clamp(s * 0.22, 2.4, 6);
      ctx.beginPath();
      ART.waves.forEach(function (p) {
        var q = toScreen(p[0], p[1]); if (q[0] < -10 || q[1] < -10 || q[0] > w + 10 || q[1] > h + 10) return;
        ctx.moveTo(q[0] - ws * 1.6, q[1]); ctx.quadraticCurveTo(q[0] - ws * 0.8, q[1] - ws * 0.7, q[0], q[1]); ctx.quadraticCurveTo(q[0] + ws * 0.8, q[1] - ws * 0.7, q[0] + ws * 1.6, q[1]);
      });
      ctx.stroke(); ctx.restore();
    }
    /* land */
    var land = mixC(artLandHex(), C.mosaicLand, m * 0.3);
    ctx.save(); geoXf();
    ctx.shadowColor = "rgba(40,28,14,0.35)"; ctx.shadowBlur = 3 * d; ctx.fillStyle = land; ctx.fill(ART.land, "evenodd");
    ctx.shadowBlur = 0; ctx.shadowColor = "transparent";
    ctx.clip(ART.land, "evenodd");
    scrXf();
    ART.blobs.forEach(function (b) {
      var q = toScreen(b.lon, b.lat), r = b.r * s; if (q[0] + r < 0 || q[1] + r < 0 || q[0] - r > w || q[1] - r > h) return;
      var g2 = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], r);
      g2.addColorStop(0, "rgba(" + b.c[0] + "," + b.c[1] + "," + b.c[2] + "," + (b.a * (1 - m * 0.5)) + ")"); g2.addColorStop(1, "rgba(" + b.c[0] + "," + b.c[1] + "," + b.c[2] + ",0)");
      ctx.fillStyle = g2; ctx.fillRect(q[0] - r, q[1] - r, r * 2, r * 2);
    });
    ctx.globalCompositeOperation = "multiply";
    ctx.globalAlpha = 0.1; ctx.fillStyle = anchor(ART.grain); ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "source-over";
    if (m > 0.01) { ctx.globalAlpha = 0.2 * m; ctx.fillStyle = anchor(ART.tessLand); ctx.fillRect(0, 0, w, h); }
    ctx.globalAlpha = 1;
    geoXf();
    ctx.strokeStyle = "rgba(118,80,40,0.16)"; ctx.lineWidth = 16 / s; ctx.stroke(ART.land);
    ctx.strokeStyle = "rgba(110,72,36,0.22)"; ctx.lineWidth = 5 / s; ctx.stroke(ART.land);
    ctx.restore();
    /* double ink coastline */
    ctx.save(); geoXf(); ctx.lineJoin = "round";
    ctx.strokeStyle = C.coast; ctx.lineWidth = [1.2, 1.4, 1.6, 1.6][artBand()] / s; ctx.stroke(ART.land);
    ctx.restore();
    scrXf();
    artStipple(); artRivers(); artMountains();
  }

  function artStipple() {
    var s = state.cam.scale, w = state.w, h = state.h;
    ART.stip.forEach(function (S) {
      if (S.k === "desert") {
        ctx.fillStyle = "rgba(150,104,50,0.45)";
        var r = clamp(s * 0.035, 0.6, 1.4);
        S.pts.forEach(function (p) { var q = toScreen(p[0], p[1]); if (q[0] < 0 || q[1] < 0 || q[0] > w || q[1] > h) return; ctx.fillRect(q[0], q[1], r, r); });
      } else {
        var t = clamp(s * 0.17, 2.2, 6);
        S.pts.forEach(function (p) {
          var q = toScreen(p[0], p[1]); if (q[0] < -8 || q[1] < -8 || q[0] > w + 8 || q[1] > h + 8) return;
          ctx.fillStyle = hexA(ART.C.forest, 0.6); ctx.beginPath(); ctx.arc(q[0], q[1] - t, t * 0.7, 0, 6.283); ctx.fill();
          ctx.strokeStyle = "rgba(60,44,24,0.5)"; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(q[0], q[1] - t * 0.4); ctx.lineTo(q[0], q[1] + t * 0.2); ctx.stroke();
        });
      }
      if (S.label && s >= 12 && s <= 70) { var q2 = toScreen(S.c[0], S.c[1]); artText(S.label, q2[0], q2[1] + 10, { size: clamp(s * 0.42, 7.5, 12), color: "rgba(110,76,40,0.7)", italic: true, spacing: 2.5 }); }
    });
  }

  function polyScreen(p) { return p.map(function (q) { return toScreen(q[0], q[1]); }); }
  function artRivers() {
    var s = state.cam.scale, b = artBand();
    (ART.rivers || ROMAN_RIVERS).forEach(function (rv, ri) {
      var pts = artRiverLine(rv.p, ri), n = pts.length;
      if (b >= 1 && rv.n && !artRiverPOI(rv.n)) {
        var mi = Math.floor(n / 2), a2 = pts[mi - 1] || pts[0], b2 = pts[mi];
        var ang = Math.atan2(b2[1] - a2[1], b2[0] - a2[0]); if (ang > 1.5708) ang -= Math.PI; if (ang < -1.5708) ang += Math.PI;
        artText(rv.n, (a2[0] + b2[0]) / 2, (a2[1] + b2[1]) / 2 - 7, { size: [12, 12, 13, 14][b], color: ART.C.riverDark, italic: true, spacing: 2, rot: ang, halo: true });
      }
    });
  }
  function artMountains() {
    var s = state.cam.scale, w = state.w, h = state.h, b = artBand();
    var sz = clamp(s * 0.22, 4, 11), gap = sz * 1.75, labels = ART.poiSource === "poi.json" ? 9 : 0;
    (ART.mountains || ROMAN_MOUNTAINS).forEach(function (mt, mi) {
      var pts = polyScreen(mt.p), carry = 0, k = 0;
      for (var i = 1; i < pts.length; i++) {
        var a = pts[i - 1], c = pts[i], dx = c[0] - a[0], dy = c[1] - a[1], L = Math.hypot(dx, dy) || 1;
        var d0 = carry;
        while (d0 < L) {
          var x = a[0] + dx * d0 / L, y = a[1] + dy * d0 / L;
          var row = (k++ % 2) ? 1 : -1, nx = -dy / L, ny = dx / L, off = 0;
          var px = x + nx * off, py = y + ny * off, ps = sz * (0.82 + ((k * 37 + mi * 11) % 7) / 18);
          if (px > -20 && py > -20 && px < w + 20 && py < h + 20) artPeak(px, py + ps * 0.4, ps);
          d0 += gap;
        }
        carry = d0 - L;
      }
      if (mt.n && b >= 1 && labels < 3) {
        var mid = pts[Math.floor(pts.length / 2)];
        if (mid[0] > 30 && mid[1] > 30 && mid[0] < w - 30 && mid[1] < h - 30) { labels++; artText(mt.n, mid[0], mid[1] + sz * 1.2, { size: [11, 11, 12, 13][b], color: ART.C.mountainInk, italic: true, spacing: 2.2, halo: true }); }
      }
    });
  }
  function artPeak(x, y, s) {
    var C = ART.C;
    ctx.beginPath(); ctx.moveTo(x - s * 0.62, y); ctx.quadraticCurveTo(x - s * 0.25, y - s * 0.55, x - s * 0.05, y - s); ctx.quadraticCurveTo(x + s * 0.3, y - s * 0.5, x + s * 0.62, y); ctx.closePath();
    ctx.fillStyle = mixC(C.mountain, "#C9A55B", ART.mix * 0.4); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - s * 0.44, y - s * 0.12); ctx.quadraticCurveTo(x - s * 0.2, y - s * 0.55, x - s * 0.06, y - s * 0.86);
    ctx.strokeStyle = hexA(C.mountainPink, 0.9); ctx.lineWidth = Math.max(0.8, s * 0.12); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - s * 0.62, y); ctx.quadraticCurveTo(x - s * 0.25, y - s * 0.55, x - s * 0.05, y - s); ctx.quadraticCurveTo(x + s * 0.3, y - s * 0.5, x + s * 0.62, y);
    ctx.strokeStyle = hexA(C.mountainInk, 0.85); ctx.lineWidth = Math.max(0.6, s * 0.07); ctx.stroke();
  }

  function artText(t, x, y, o) {
    o = o || {};
    ctx.save();
    ctx.translate(x, y); if (o.rot) ctx.rotate(o.rot);
    var fam = o.greek ? "'GFS Didot', 'GFS Neohellenic', Cardo, serif" : (o.italic ? "Cardo, 'EB Garamond', Georgia, serif" : "Cinzel, Georgia, serif");
    ctx.font = (o.italic ? "italic " : "") + (o.weight || (o.italic ? 400 : 600)) + " " + (o.size || 11) + "px " + fam;
    try { ctx.letterSpacing = (o.spacing != null ? o.spacing : 1.5) + "px"; } catch (e) {}
    ctx.textAlign = o.align || "center"; ctx.textBaseline = o.base || "middle";
    if (o.alpha != null) ctx.globalAlpha *= o.alpha;
    if (o.halo) { ctx.lineJoin = "round"; ctx.strokeStyle = o.haloColor || hexA(ART.C.parchmentLight, 0.85); ctx.lineWidth = o.haloW || 3; ctx.strokeText(t, 0, 0); }
    ctx.fillStyle = o.color || ART.C.ink; ctx.fillText(t, 0, 0);
    var wd = ctx.measureText(t).width;
    ctx.restore();
    return wd;
  }

  function artTerritories(regs) {
    regs.forEach(function (r) {
      var a = r.alpha == null ? 1 : r.alpha;
      ctx.save();
      ctx.beginPath(); r.rings.forEach(function (ring) { pathRing(ring, true); });
      ctx.globalCompositeOperation = "multiply";
      ctx.globalAlpha = a * 0.15; ctx.fillStyle = r.color; ctx.fill();
      ctx.globalCompositeOperation = "source-over";
      if (r.nonRoman) { ctx.globalAlpha = a * 0.22; var pat = hatchPattern(r.color); if (pat) { ctx.fillStyle = pat; ctx.fill(); } }
      ctx.clip();
      ctx.globalAlpha = a * 0.3; ctx.strokeStyle = r.color; ctx.lineWidth = 8; ctx.lineJoin = "round"; ctx.stroke();
      ctx.restore();
      ctx.save();
      ctx.beginPath(); r.rings.forEach(function (ring) { pathRing(ring, true); });
      ctx.globalAlpha = a * 0.85; ctx.lineJoin = "round";
      ctx.strokeStyle = r.nonRoman ? "rgba(70,70,70,0.75)" : mixHex(r.color, "#2a1608", 0.45);
      ctx.lineWidth = r.id === "east" && state.year >= 1450 ? 2.0 : 1.2;
      if (r.nonRoman) ctx.setLineDash([4, 3]);
      ctx.stroke();
      ctx.restore();
    });
  }

  function artRoads() {
    var y = artYear(), b = artBand(), C = ART.C, now = performance.now();
    ART.roadSeen = ART.roadSeen || {};
    var init = !ART.roadInit;
    ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
    artRoadList().forEach(function (rd) {
      var key = artNameKey(rd.n) || JSON.stringify(rd.p[0]);
      if (rd.from != null && y < rd.from) { delete ART.roadSeen[key]; return; }
      if (rd.to != null && y > rd.to) return;
      var major = (rd.imp || 2) >= 3, lw = (major ? [1.6, 2.0, 2.6, 3.2] : [0, 1.0, 1.4, 2.0])[b];
      if (!lw) return;
      if (ART.roadSeen[key] == null) ART.roadSeen[key] = init ? now - 1e6 : now;
      var prog = clamp((now - ART.roadSeen[key]) / 1600, 0, 1);
      if (prog < 1) artWant();
      var pts = polyScreen(rd.p), segs = [], tot = 0;
      for (var i = 1; i < pts.length; i++) { var L = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); segs.push(L); tot += L; }
      var lim = tot * prog, acc = 0;
      ctx.globalAlpha = 0.9 - ART.mix * 0.25;
      ctx.strokeStyle = b === 0 ? C.roadLight : C.road; ctx.lineWidth = lw;
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      var tickLen = [0, 4, 5, 6][b], nextTick = 18, ticks = [];
      for (var j = 1; j < pts.length && acc < lim; j++) {
        var a = pts[j - 1], c = pts[j], L2 = segs[j - 1], u = Math.min(1, (lim - acc) / (L2 || 1));
        var ex = a[0] + (c[0] - a[0]) * u, ey = a[1] + (c[1] - a[1]) * u;
        ctx.lineTo(ex, ey);
        if (tickLen) { while (nextTick < acc + L2 * u) { var f = (nextTick - acc) / (L2 || 1); ticks.push([a[0] + (c[0] - a[0]) * f, a[1] + (c[1] - a[1]) * f, (c[0] - a[0]) / (L2 || 1), (c[1] - a[1]) / (L2 || 1)]); nextTick += 20; } }
        acc += L2;
      }
      ctx.stroke();
      if (ticks.length) { ctx.lineWidth = 1; ctx.beginPath(); ticks.forEach(function (t) { ctx.moveTo(t[0] - t[3] * tickLen / 2, t[1] + t[2] * tickLen / 2); ctx.lineTo(t[0] + t[3] * tickLen / 2, t[1] - t[2] * tickLen / 2); }); ctx.stroke(); }
      if (b >= 2 && rd.n && prog >= 1 && pts.length > 1) {
        var k2 = Math.min(1, pts.length - 1), p0 = pts[k2 - 1], p1 = pts[k2];
        var ang = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]); if (ang > 1.5708) ang -= Math.PI; if (ang < -1.5708) ang += Math.PI;
        artText(rd.n, (p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2 - 7, { size: 10, color: C.road, italic: true, spacing: 1.4, rot: ang, halo: true });
      }
    });
    ART.roadInit = true;
    ctx.restore();
  }

  function artLabels() {
    var s = state.cam.scale, b = artBand(), w = state.w, h = state.h;
    var big = clamp(s * 0.78, 10, 30);
    SEA_LABELS.forEach(function (L) {
      var q = toScreen(L.lon, L.lat), sz = clamp(big * L.s, 9, 32);
      if (L.s < 1 && b === 0 && sz < 11) return;
      var alpha = s > 90 ? clamp(1 - (s - 90) / 80, 0, 1) : 1; if (alpha <= 0) return;
      artText(L.t, q[0], q[1], { size: sz, color: hexA(ART.C.riverDark, 0.7), spacing: sz * 0.22, rot: L.rot, alpha: alpha, italic: true });
    });
    if (s >= 9 && s <= 75) {
      var a2 = (s < 13 ? (s - 9) / 4 : 1) * (s > 55 ? 1 - (s - 55) / 20 : 1), n = 0, max = b >= 2 ? 3 : 5;
      REGION_LABELS.forEach(function (L) {
        var q = toScreen(L.lon, L.lat); if (n >= max || q[0] < 40 || q[1] < 40 || q[0] > w - 40 || q[1] > h - 40) return; n++;
        artText(L.t, q[0], q[1], { size: [14, 18, 22, 26][b], color: ART.C.road, spacing: [14, 18, 22, 26][b] * 0.3, rot: L.rot, alpha: a2 * 0.5, weight: 400 });
      });
    }
  }

  /* ---------- points of interest ---------- */
  function poiActiveAt(p, y) {
    if (p.act) { for (var i = 0; i < p.act.length; i++) { var a = p.act[i][0], b = p.act[i][1]; if ((a == null || y >= a) && (b == null || y <= b)) return true; } return false; }
    return y >= p.from && (p.until == null || y <= p.until);
  }
  function poiIconKind(t) {
    t = String(t || "city").toLowerCase();
    if (/^roma$|caput|rome/.test(t)) return "roma";
    if (/cpl|constantinop|new.?rome/.test(t)) return "cpl";
    if (/antioch|tyche/.test(t)) return "antioch";
    if (/pharos|lighthouse/.test(t)) return "pharos";
    if (/pyramid/.test(t)) return "pyramid";
    if (/wall|limes|vallum|frontier/.test(t)) return "wall";
    if (/church|basilica|cathedral|monaster|christian/.test(t)) return "church";
    if (/temple|sanctu|shrine|oracle|forum|monument|theat|amphi|arch|palace/.test(t)) return "temple";
    if (/aqued|bridge|pons/.test(t)) return "aqueduct";
    if (/fort|castr|camp|legion|garrison|fortress/.test(t)) return "fort";
    if (/port|harbo|haven|naval|fleet/.test(t)) return "port";
    if (/mine|quarr|metall/.test(t)) return "mine";
    if (/volcan|mount|mons|peak/.test(t)) return "volcano";
    if (/river|ford|crossing|rubic/.test(t)) return "river";
    if (/pillar|column|strait/.test(t)) return "pillars";
    if (/road|via/.test(t)) return "road";
    if (/capital/.test(t)) return "capital";
    return "city";
  }
  function poiVisible(p, s) {
    var min = p.minScale != null ? p.minScale : ({ 1: 0, 2: 14, 3: 34 })[p.rank || 2];
    return s >= min * 0.85 ? clamp((s - min * 0.85) / (min * 0.25 + 1), 0, 1) : 0;
  }
  function artPOIs() {
    var y = artYear(), b = artBand(), caps = artCaps(), w = state.w, h = state.h, C = ART.C, now = performance.now();
    var boxes = [], hits = [], icons = 0, labels = 0, greekFirst = y >= 476, local = b >= 2;
    ART.seen = ART.seen || {};
    var list = ART.pois.filter(function (p) { var on = poiActiveAt(p, y); if (!on) delete ART.seen[p.id]; return on && p.kind !== "road"; });
    list.sort(function (a, c) { return (c.kind === "tyche") - (a.kind === "tyche") || (c.imp - a.imp) || (a.order - c.order); });
    var hitBox = function (bx) { for (var i = 0; i < boxes.length; i++) { var o = boxes[i]; if (bx[0] < o[2] && bx[2] > o[0] && bx[1] < o[3] && bx[3] > o[1]) return true; } return false; };
    var placed = [];
    list.forEach(function (p) {
      var must = p.kind === "tyche";
      if (!must && p.imp < caps.minImp) return;
      var q = toScreen(p.lon, p.lat);
      if (!p.path && (q[0] < -40 || q[1] < -40 || q[0] > w + 40 || q[1] > h + 40)) return;
      if (ART.seen[p.id] == null) ART.seen[p.id] = ART.poiInit ? now : now - 1e6;
      var fade = clamp((now - ART.seen[p.id]) / 600, 0, 1); if (fade < 1) artWant();
      var dorm = poiDormant(p, y), disp = p.disputed && p.kind !== "tyche";
      var alpha = fade * (dorm ? 0.4 : disp ? 0.62 : 1);
      var kind = poiKind(p, y), linear = p.path && /^(wall|ribbon|chain|aqueduct|road)$/.test(kind);
      ctx.save(); ctx.globalAlpha = alpha;
      if (linear) {
        if (kind === "wall") artWallPath(p.path, "wall");
        else if (kind === "aqueduct") artWallPath(p.path, "aqueduct");
        else if (kind === "ribbon" && !p.dupLine) artRiverLine(p.path, p.order);
        else if (kind === "chain" && !p.dupLine) { var keep = ART.mountains; ART.mountains = [{ n: "", p: p.path }]; ctx.restore(); ctx.save(); ctx.globalAlpha = alpha; artMountains(); ART.mountains = keep; }
        ctx.restore();
        placed.push({ p: p, x: q[0], y: q[1], s: 0, kind: kind, alpha: alpha, linear: true, disp: disp, dorm: dorm });
        hits.push({ p: p, x: q[0], y: q[1], r: 16 });
        return;
      }
      if (kind === "strait") { ctx.restore(); placed.push({ p: p, x: q[0], y: q[1], s: 0, kind: kind, alpha: alpha, linear: true, disp: disp, dorm: dorm }); hits.push({ p: p, x: q[0], y: q[1], r: 16 }); return; }
      if (!must && icons >= caps.icons) { ctx.restore(); return; }
      var px = (ICON_PX[kind === "roma" || kind === "cpl" || kind === "antioch" ? "tyche" : kind] || ICON_PX.city)[clamp(p.imp, 1, 3) - 1];
      var s = px * [0.62, 0.8, 0.95, 1.08][b];
      var g = caps.gap / 2, ib = [q[0] - Math.max(g, s * 0.5), q[1] - Math.max(g, s * 0.9), q[0] + Math.max(g, s * 0.5), q[1] + Math.max(4, g * 0.3)];
      if (!must && hitBox(ib)) {
        if (b === 0) {
          var near = placed.filter(function (it) { return !it.linear && Math.hypot(it.x - q[0], it.y - q[1]) < 34; })[0];
          if (near) { near.cluster = (near.cluster || 1) + 1; hits.push({ p: p, x: q[0], y: q[1], r: 16, cluster: true }); }
        }
        ctx.restore(); return;
      }
      boxes.push(ib); icons++;
      artIcon(kind, q[0], q[1], s, y);
      if (disp) { ctx.setLineDash([1.5, 2.5]); ctx.strokeStyle = C.faded; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.arc(q[0], q[1] - s * 0.42, s * 0.62 + 2, 0, 6.283); ctx.stroke(); ctx.setLineDash([]); }
      var own = poiOwnerAt(p, y); if (own) { ctx.fillStyle = artOwnerColor(own); ctx.fillRect(q[0] - s * 0.35, q[1] + 2, s * 0.7, 2); }
      ctx.restore();
      placed.push({ p: p, x: q[0], y: q[1], s: s, kind: kind, alpha: alpha, disp: disp, dorm: dorm, cluster: 1 });
      hits.push({ p: p, x: q[0], y: q[1] - s * 0.45, r: Math.max(18, s * 0.7) });
    });
    if (b === 0) placed.forEach(function (it) {
      if (!it.cluster || it.cluster < 2) return;
      ctx.save();
      ctx.fillStyle = "rgba(42,16,51,0.88)";
      ctx.beginPath(); ctx.arc(it.x + it.s * 0.45, it.y - it.s * 0.7, 8, 0, 6.283); ctx.fill();
      ctx.fillStyle = "#f4efe6"; ctx.font = "600 9px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(String(it.cluster), it.x + it.s * 0.45, it.y - it.s * 0.7);
      ctx.restore();
    });
    /* labels second: drop labels, never icons */
    placed.forEach(function (it) {
      if (labels >= caps.labels) return;
      var p = it.p, nm = poiName(p, y), kind = it.kind, imp = p.imp, cap = kind === "roma" || kind === "cpl" || kind === "antioch";
      var east = (p.lon > 20 || p.id === "constantinople") && nm.gr;
      var grFirst = greekFirst && east && !it.linear;
      var main = grFirst ? artGreekCaps(nm.gr) : (it.linear ? nm.la : String(nm.la || nm.en || "").toUpperCase());
      var second = local ? (grFirst ? String(nm.la || "").toUpperCase() : (nm.gr && !it.linear ? artGreekCaps(nm.gr) : null)) : null;
      var o;
      if (kind === "ribbon" || kind === "strait") o = { size: [12, 13, 14, 15][b], color: C.riverDark, italic: true, spacing: 2 };
      else if (kind === "chain") { if (b === 0) return; o = { size: [11, 11, 12, 13][b], color: C.mountainInk, italic: true, spacing: 2 }; }
      else if (kind === "wall" || kind === "aqueduct") { if (b === 0 && imp < 3) return; o = { size: [10, 11, 12, 12][b], color: C.sepia, italic: true, spacing: 1.2 }; }
      else if (cap) o = { size: [14, 16, 18, 20][b], color: C.road, weight: 700, spacing: 1.6 };
      else if (imp >= 3) o = { size: [12, 13, 14, 15][b], color: C.ink, weight: 600, spacing: 1.1 };
      else if (imp === 2) { var sz2 = [0, 11, 12, 13][b]; if (!sz2) return; o = { size: sz2, color: C.ink, weight: 400, spacing: 0.8 }; }
      else { var sz1 = [0, 0, 11, 12][b]; if (!sz1) return; o = { size: sz1, color: C.sepia, italic: true, spacing: 0.6 }; main = nm.la || nm.en; }
      if (grFirst) { o.greek = true; o.size += 1; o.italic = false; }
      if (it.disp || it.dorm) o.color = C.faded;
      o.halo = true; o.haloW = 3;
      ctx.save(); ctx.globalAlpha = it.alpha;
      ctx.font = (o.italic ? "italic " : "") + (o.weight || 600) + " " + o.size + "px " + (o.greek ? "'GFS Didot', serif" : o.italic ? "Cardo, serif" : "Cinzel, serif");
      try { ctx.letterSpacing = o.spacing + "px"; } catch (e) {}
      var tw = ctx.measureText(main).width;
      var off = it.linear ? 0 : it.s * 0.55 + 3;
      var cands = it.linear ? [[it.x, it.y, "center"]] : [[it.x + off, it.y - it.s * 0.42, "left"], [it.x - off, it.y - it.s * 0.42, "right"], [it.x, it.y + o.size * 0.85, "center"], [it.x, it.y - it.s - o.size * 0.7, "center"]];
      for (var c = 0; c < cands.length; c++) {
        var cx = cands[c][0], cy = cands[c][1], al = cands[c][2];
        var x0 = al === "left" ? cx : (al === "right" ? cx - tw : cx - tw / 2);
        var lb = [x0 - 2, cy - o.size * 0.62, x0 + tw + 2, cy + o.size * 0.62 + (second ? o.size : 0)];
        if (hitBox(lb)) continue;
        boxes.push(lb); labels++;
        artText(main, cx, cy, Object.assign({ align: al }, o));
        if (second) artText(second, cx, cy + o.size * 0.95, { size: Math.max(9, o.size - 3), align: al, greek: !grFirst, italic: false, weight: 400, color: o.color, spacing: 0.6, halo: true, alpha: 0.85 });
        break;
      }
      ctx.restore();
    });
    ART.poiInit = true;
    ART.hits = hits;
  }
  function artWallPath(path, kind) {
    var pts = polyScreen(path), C = ART.C, b = artBand();
    ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.beginPath(); pts.forEach(function (q, i) { if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); });
    if (kind === "wall") {
      ctx.strokeStyle = C.sepia; ctx.lineWidth = [2.0, 2.6, 3.0, 3.4][b]; ctx.stroke();
      ctx.fillStyle = C.sepia;
      var acc = 0;
      for (var i = 1; i < pts.length; i++) {
        var a = pts[i - 1], c = pts[i], L = Math.hypot(c[0] - a[0], c[1] - a[1]);
        for (var d = (14 - acc % 14); d < L; d += 14) { var x = a[0] + (c[0] - a[0]) * d / L, y = a[1] + (c[1] - a[1]) * d / L; ctx.fillRect(x - 1.2, y - 3.6, 2.4, 2.4); }
        acc += L;
      }
    } else {
      ctx.strokeStyle = C.sepia; ctx.lineWidth = 0.9; ctx.stroke();
      ctx.save(); ctx.translate(0, 2.2); ctx.stroke(); ctx.restore();
    }
    ctx.restore();
  }

  function artIcon(kind, x, y, s, yr) {
    var C = ART.C, ink = C.ink, wall = C.parchmentLight, roof = mixC(C.road, "#A94B38", ART.mix), gold = C.gold;
    ctx.save(); ctx.lineJoin = "round"; ctx.lineWidth = Math.max(0.8, s * 0.055); ctx.strokeStyle = ink;
    var R = function (x0, y0, w, h, f) { ctx.beginPath(); ctx.rect(x0, y0, w, h); ctx.fillStyle = f; ctx.fill(); ctx.stroke(); };
    var tri = function (x0, y0, x1, y1, x2, y2, f) { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.closePath(); ctx.fillStyle = f; ctx.fill(); ctx.stroke(); };
    ctx.shadowColor = "rgba(43,33,24,0.3)"; ctx.shadowBlur = 0; ctx.shadowOffsetX = 0.6; ctx.shadowOffsetY = 0.8;
    if (kind === "city") {
      var tw = s * 0.26, th2 = s * 0.6;
      R(x - s * 0.42, y - th2, tw, th2, wall); R(x + s * 0.16, y - th2, tw, th2, wall);
      ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
      tri(x - s * 0.46, y - th2, x - s * 0.29, y - th2 - s * 0.28, x - s * 0.12, y - th2, roof);
      tri(x + s * 0.12, y - th2, x + s * 0.29, y - th2 - s * 0.28, x + s * 0.46, y - th2, roof);
      R(x - s * 0.16, y - th2 * 0.55, s * 0.32, th2 * 0.55, wall);
      ctx.beginPath(); ctx.arc(x, y, s * 0.09, Math.PI, 0); ctx.fillStyle = ink; ctx.fill();
    } else if (kind === "roma" || kind === "cpl" || kind === "antioch") {
      var cy = y - s * 0.5, r = s * 0.48;
      ctx.beginPath(); ctx.arc(x, cy, r, 0, 6.283); ctx.fillStyle = wall; ctx.fill();
      ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
      ctx.lineWidth = Math.max(1.2, s * 0.05); ctx.strokeStyle = gold; ctx.stroke();
      ctx.beginPath(); ctx.arc(x, cy, r * 0.88, 0, 6.283); ctx.lineWidth = Math.max(0.6, s * 0.022); ctx.strokeStyle = ink; ctx.stroke();
      if (ART.mix > 0.05) { ctx.save(); ctx.globalAlpha *= Math.min(1, ART.mix * 1.5); ctx.beginPath(); ctx.arc(x, cy, r, 0, 6.283); ctx.arc(x, cy, r * 0.88, 0, 6.283, true); ctx.fillStyle = ART.tessFrame || gold; ctx.fill(); ctx.restore(); }
      artSeated(x - s * 0.02, cy + r * 0.6, s * 0.7, kind === "roma" ? "#9b2c2c" : kind === "cpl" ? "#66023C" : "#6F8B5E", kind !== "roma", kind === "roma");
      if (kind === "antioch") { ctx.strokeStyle = C.river; ctx.lineWidth = Math.max(1, s * 0.04); ctx.beginPath(); ctx.moveTo(x - r * 0.6, cy + r * 0.72); ctx.quadraticCurveTo(x, cy + r * 0.55, x + r * 0.6, cy + r * 0.72); ctx.stroke(); }
    } else if (kind === "temple" || kind === "church") {
      var bw = s * 0.9, bh = s * 0.5, x0 = x - bw / 2, y0 = y - bh;
      R(x0, y - s * 0.08, bw, s * 0.08, wall);
      ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
      if (kind === "temple") {
        for (var i = 0; i < 4; i++) R(x0 + bw * (0.08 + i * 0.25), y0, bw * 0.09, bh - s * 0.08, wall);
        tri(x0 - s * 0.04, y0, x, y0 - s * 0.3, x0 + bw + s * 0.04, y0, roof);
      } else {
        R(x0 + bw * 0.08, y0, bw * 0.84, bh - s * 0.08, wall);
        ctx.beginPath(); ctx.arc(x, y0, bw * 0.3, Math.PI, 0); ctx.closePath(); ctx.fillStyle = roof; ctx.fill(); ctx.stroke();
        if ((yr == null ? state.year : yr) >= 313) { ctx.beginPath(); ctx.moveTo(x, y0 - bw * 0.3); ctx.lineTo(x, y0 - bw * 0.52); ctx.moveTo(x - s * 0.08, y0 - bw * 0.44); ctx.lineTo(x + s * 0.08, y0 - bw * 0.44); ctx.stroke(); }
        ctx.fillStyle = ink; ctx.fillRect(x - s * 0.05, y - s * 0.3, s * 0.1, s * 0.22);
      }
    } else if (kind === "bath") {
      R(x - s * 0.45, y - s * 0.6, s * 0.9, s * 0.6, wall);
      ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
      ctx.beginPath(); ctx.rect(x - s * 0.2, y - s * 0.44, s * 0.4, s * 0.3); ctx.fillStyle = hexA(C.river, 0.55); ctx.fill(); ctx.stroke();
    } else if (kind === "pharos") {
      R(x - s * 0.26, y - s * 0.3, s * 0.52, s * 0.3, wall); R(x - s * 0.18, y - s * 0.62, s * 0.36, s * 0.32, wall); R(x - s * 0.1, y - s * 0.86, s * 0.2, s * 0.24, wall);
      ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
      ctx.beginPath(); ctx.moveTo(x, y - s * 1.12); ctx.quadraticCurveTo(x + s * 0.12, y - s * 0.98, x, y - s * 0.88); ctx.quadraticCurveTo(x - s * 0.12, y - s * 0.98, x, y - s * 1.12); ctx.fillStyle = C.road; ctx.fill();
    } else if (kind === "fort") {
      R(x - s * 0.38, y - s * 0.46, s * 0.76, s * 0.46, wall);
      ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
      [-0.44, 0.26].forEach(function (o) { R(x + s * o, y - s * 0.62, s * 0.18, s * 0.62, wall); });
      ctx.fillStyle = ink; ctx.fillRect(x - s * 0.06, y - s * 0.2, s * 0.12, s * 0.2);
    } else if (kind === "port") {
      ctx.beginPath(); ctx.arc(x, y - s * 0.12, s * 0.42, 0.15, Math.PI - 0.15); ctx.lineWidth = Math.max(1.2, s * 0.1); ctx.strokeStyle = C.sepia; ctx.stroke();
      ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0; ctx.strokeStyle = ink; ctx.lineWidth = Math.max(0.8, s * 0.055);
      R(x - s * 0.13, y - s * 0.66, s * 0.26, s * 0.34, wall);
      tri(x - s * 0.17, y - s * 0.66, x, y - s * 0.86, x + s * 0.17, y - s * 0.66, roof);
    } else if (kind === "aqueduct" || kind === "bridge") {
      var span = kind === "bridge" ? 0.8 : 1.1, top = kind === "bridge" ? 0.4 : 0.55;
      ctx.beginPath(); ctx.rect(x - s * span / 2, y - s * top, s * span, s * 0.1); ctx.fillStyle = wall; ctx.fill(); ctx.stroke();
      ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
      var nA = 3, aw = s * span / nA;
      for (var k = 0; k < nA; k++) { var ax = x - s * span / 2 + k * aw; ctx.beginPath(); ctx.moveTo(ax, y); ctx.lineTo(ax, y - s * top + s * 0.1); ctx.moveTo(ax + aw, y); ctx.lineTo(ax + aw, y - s * top + s * 0.1); ctx.moveTo(ax, y - s * (top - 0.25)); ctx.arc(ax + aw / 2, y - s * (top - 0.25), aw / 2, Math.PI, 0); ctx.stroke(); }
      if (kind === "bridge") { ctx.strokeStyle = C.river; ctx.beginPath(); ctx.moveTo(x - s * 0.5, y + 1); ctx.lineTo(x + s * 0.5, y + 1); ctx.stroke(); }
    } else if (kind === "amphi") {
      ctx.beginPath(); ctx.ellipse(x, y - s * 0.3, s * 0.48, s * 0.3, 0, 0, 6.283); ctx.fillStyle = wall; ctx.fill(); ctx.stroke();
      ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
      ctx.beginPath(); ctx.ellipse(x, y - s * 0.3, s * 0.26, s * 0.14, 0, 0, 6.283); ctx.fillStyle = hexA(C.mountain, 0.5); ctx.fill(); ctx.stroke();
    } else if (kind === "palace") {
      R(x - s * 0.5, y - s * 0.42, s, s * 0.42, wall);
      ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
      for (var a2 = 0; a2 < 5; a2++) { var px2 = x - s * 0.4 + a2 * s * 0.2; ctx.beginPath(); ctx.moveTo(px2 - s * 0.06, y); ctx.lineTo(px2 - s * 0.06, y - s * 0.16); ctx.arc(px2, y - s * 0.16, s * 0.06, Math.PI, 0); ctx.lineTo(px2 + s * 0.06, y); ctx.stroke(); }
      tri(x - s * 0.2, y - s * 0.42, x, y - s * 0.62, x + s * 0.2, y - s * 0.42, roof);
    } else if (kind === "volcano") {
      artPeak(x, y, s * 0.9);
      ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
      ctx.fillStyle = "rgba(90,80,70,0.4)"; ctx.beginPath(); ctx.arc(x + s * 0.05, y - s * 1.0, s * 0.13, 0, 6.283); ctx.arc(x + s * 0.18, y - s * 1.18, s * 0.16, 0, 6.283); ctx.fill();
    } else if (kind === "pass") {
      artPeak(x - s * 0.3, y, s * 0.6); artPeak(x + s * 0.3, y, s * 0.6);
      ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
      ctx.beginPath(); ctx.moveTo(x - s * 0.08, y); ctx.lineTo(x - s * 0.08, y - s * 0.2); ctx.arc(x, y - s * 0.2, s * 0.08, Math.PI, 0); ctx.lineTo(x + s * 0.08, y); ctx.stroke();
    } else if (kind === "mine") {
      artPeak(x, y, s * 0.8);
      ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
      ctx.beginPath(); ctx.arc(x, y, s * 0.13, Math.PI, 0); ctx.fillStyle = ink; ctx.fill();
    } else if (kind === "pyramid") {
      tri(x - s * 0.5, y, x - s * 0.08, y - s * 0.66, x + s * 0.26, y, "#e0c287");
      ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
      tri(x + s * 0.06, y, x + s * 0.3, y - s * 0.38, x + s * 0.54, y, "#d9b97c");
    } else if (kind === "pillars") {
      R(x - s * 0.34, y - s * 0.68, s * 0.16, s * 0.68, wall); R(x + s * 0.18, y - s * 0.68, s * 0.16, s * 0.68, wall);
    } else {
      ctx.beginPath(); ctx.arc(x, y - s * 0.3, s * 0.2, 0, 6.283); ctx.fillStyle = wall; ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }
  function artSeated(x, y, s, robe, crown, helmet) {
    var ink = ART.C.ink;
    ctx.save(); ctx.lineWidth = Math.max(0.6, s * 0.045); ctx.strokeStyle = ink;
    ctx.fillStyle = ART.C.sepia; ctx.fillRect(x - s * 0.3, y - s * 0.6, s * 0.07, s * 0.6); ctx.fillRect(x - s * 0.3, y - s * 0.22, s * 0.42, s * 0.06);
    ctx.beginPath(); ctx.moveTo(x - s * 0.2, y); ctx.lineTo(x - s * 0.16, y - s * 0.5); ctx.lineTo(x + s * 0.06, y - s * 0.52); ctx.lineTo(x + s * 0.12, y - s * 0.26); ctx.lineTo(x + s * 0.3, y - s * 0.2); ctx.lineTo(x + s * 0.3, y); ctx.closePath();
    ctx.fillStyle = robe; ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(x - s * 0.05, y - s * 0.62, s * 0.1, 0, 6.283); ctx.fillStyle = "#e6c79a"; ctx.fill(); ctx.stroke();
    if (crown) { ctx.fillStyle = ART.C.gold; ctx.fillRect(x - s * 0.15, y - s * 0.78, s * 0.2, s * 0.06); for (var i = 0; i < 3; i++) ctx.fillRect(x - s * 0.15 + i * s * 0.075, y - s * 0.83, s * 0.05, s * 0.05); }
    if (helmet) { ctx.beginPath(); ctx.arc(x - s * 0.05, y - s * 0.66, s * 0.11, Math.PI, 0); ctx.fillStyle = ART.C.gold; ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x - s * 0.05, y - s * 0.77); ctx.lineTo(x - s * 0.05, y - s * 0.86); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(x + s * 0.2, y - s * 0.95); ctx.lineTo(x + s * 0.2, y); ctx.stroke();
    ctx.beginPath(); ctx.arc(x - s * 0.26, y - s * 0.3, s * 0.1, 0, 6.283); ctx.fillStyle = ART.C.gold; ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  /* ---------- frame, wind names, tabula ansata ---------- */
  function artFrame() {
    if (document.body.classList.contains("title-mode") || ART.off) return;
    var w = state.w, h = state.h, B = w < 600 ? 15 : 19, C = ART.C, m = ART.mix;
    ctx.save(); scrXf();
    ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.rect(B, B, w - 2 * B, h - 2 * B);
    ctx.fillStyle = "#1c1a1c"; ctx.fill("evenodd");
    if (m > 0.01 && ART.tessFrame) { ctx.save(); ctx.globalAlpha = Math.min(0.35, m * 0.5); ctx.fillStyle = ART.tessFrame; ctx.fill("evenodd"); ctx.restore(); }
    ctx.strokeStyle = "#8b0f1a"; ctx.lineWidth = 1.4; ctx.strokeRect(B - 0.7, B - 0.7, w - 2 * B + 1.4, h - 2 * B + 1.4);
    ctx.lineWidth = 0.7; ctx.strokeStyle = "rgba(244,240,234,0.35)"; ctx.strokeRect(B + 2.5, B + 2.5, w - 2 * B - 5, h - 2 * B - 5); ctx.strokeRect(2.5, 2.5, w - 5, h - 5);
    ctx.fillStyle = "#b3121f";
    [[B / 2, B / 2], [w - B / 2, B / 2], [B / 2, h - B / 2], [w - B / 2, h - B / 2]].forEach(function (c) { ctx.fillRect(c[0] - 3, c[1] - 3, 6, 6); });
    var wn = ART.winds || { n: "SEPTENTRIO", s: "MERIDIES", e: "ORIENS", w: "OCCIDENS" };
    var fs = B < 17 ? 10 : 12, o = { size: fs, color: "#f4f0ea", italic: true, spacing: fs * 0.3, weight: 400, alpha: 0.9 };
    var plate = function (txt, x, y, rot) {
      ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot);
      ctx.font = "italic 400 " + fs + "px Cardo, serif"; try { ctx.letterSpacing = (fs * 0.3) + "px"; } catch (e) {}
      var tw = ctx.measureText(txt).width + 14;
      ctx.fillStyle = "#1c1a1c"; ctx.fillRect(-tw / 2, -B / 2 + 1.5, tw, B - 3);
      ctx.restore();
      artText(txt, x, y + 0.5, Object.assign({ rot: rot }, o));
    };
    plate(wn.n, w / 2, B / 2); plate(wn.s, w / 2, h - B / 2); plate(wn.e, w - B / 2, h / 2, 1.5708); plate(wn.w, B / 2, h / 2, -1.5708);
    if (document.body.classList.contains("cine") && !state.battleAnim) artCartouche(B);
    ctx.restore();
  }
  function artCartouche(B) {
    var y = artYear();
    var era = eraAt(y) || {}, name = String(era.name || "").toUpperCase(), yr = formatYear(Math.round(y) || 1).toUpperCase();
    if (!name) return;
    var C = ART.C, fs = state.w < 600 ? 10.5 : 13;
    ctx.font = "600 " + fs + "px Cinzel, serif"; try { ctx.letterSpacing = "2.4px"; } catch (e) {}
    var tw = Math.max(ctx.measureText(name).width, 90), pw = tw + 28, ph = fs * 2.9, cx = state.w / 2, top = B + 8;
    var x0 = cx - pw / 2;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x0, top); ctx.lineTo(x0 + pw, top); ctx.lineTo(x0 + pw, top + ph); ctx.lineTo(x0, top + ph); ctx.closePath();
    ctx.moveTo(x0, top + ph * 0.2); ctx.lineTo(x0 - ph * 0.42, top + ph * 0.05); ctx.lineTo(x0 - ph * 0.42, top + ph * 0.95); ctx.lineTo(x0, top + ph * 0.8); ctx.closePath();
    ctx.moveTo(x0 + pw, top + ph * 0.2); ctx.lineTo(x0 + pw + ph * 0.42, top + ph * 0.05); ctx.lineTo(x0 + pw + ph * 0.42, top + ph * 0.95); ctx.lineTo(x0 + pw, top + ph * 0.8); ctx.closePath();
    ctx.fillStyle = "#1c1a1c"; ctx.fill();
    if (ART.mix > 0.05 && ART.tessFrame) { ctx.save(); ctx.globalAlpha = ART.mix * 0.35; ctx.fillStyle = ART.tessFrame; ctx.fill(); ctx.restore(); ctx.fillStyle = hexA(C.parchmentLight, 0.9); ctx.fillRect(x0 + 4, top + 4, pw - 8, ph - 8); }
    ctx.strokeStyle = "#8b0f1a"; ctx.lineWidth = 1.1; ctx.stroke();
    ctx.strokeStyle = "rgba(244,240,234,0.35)"; ctx.lineWidth = 0.6; ctx.strokeRect(x0 + 3, top + 3, pw - 6, ph - 6);
    artText(name, cx, top + ph * 0.38, { size: fs, color: "#f4f0ea", spacing: 2.4 });
    artText(yr, cx, top + ph * 0.72, { size: fs * 0.72, color: "#e7b4b8", spacing: 2, weight: 600 });
    ctx.restore();
  }

  /* ---------- data loaders: poi.json, map-style-roman.json ---------- */
  function poiNum(v) { var n = typeof v === "string" ? parseFloat(v) : v; return typeof n === "number" && isFinite(n) ? n : null; }
  function poiYear(v) {
    if (v == null || v === "") return null;
    if (typeof v === "number") return v;
    var s = String(v).trim(), m = s.match(/(-?\d{1,4})\s*(BC|BCE|AD|CE)?/i);
    if (!m) return null; var n = parseInt(m[1], 10); if (m[2] && /BC/i.test(m[2])) n = -Math.abs(n);
    if (/^c(a|irca)?\.?\s/i.test(s) || /BC/i.test(s)) return n; return n;
  }
  function normPOI(o, i) {
    if (!o || typeof o !== "object") return null;
    var lat = poiNum(o.lat), lon = poiNum(o.lon != null ? o.lon : o.lng);
    var path = Array.isArray(o.path) ? o.path.map(function (q) { return Array.isArray(q) ? [poiNum(q[1]), poiNum(q[0])] : [poiNum(q.lon != null ? q.lon : q.lng), poiNum(q.lat)]; }).filter(function (q) { return q[0] != null && q[1] != null; }) : null;
    if (path && !path.length) path = null;
    if ((lat == null || lon == null) && path) { var mid = path[Math.floor(path.length / 2)]; lon = mid[0]; lat = mid[1]; }
    if (lat == null || lon == null) return null;
    var np = o.name_period || {}, la = np.latin || np.la || o.name_latin || o.name || o.name_modern || "", gr = np.greek || np.gr || null;
    var phases = Array.isArray(o.name_phases) ? o.name_phases : null;
    if (phases && /\s\/\s/.test(la)) la = phases[phases.length - 1].latin || la;
    if (phases && gr && /\s\/\s/.test(gr)) gr = phases[phases.length - 1].greek || gr;
    var from = poiYear(o.visible_from), until = poiYear(o.visible_until);
    var imp = clamp(Math.round(poiNum(o.importance) || 2), 1, 3);
    var kind = POI_ICON[o.icon] || ({ capital: "city", city: "city", port: "port", harbour: "port", temple: "temple", church_monastery: "church", fort_legionary_base: "fort", road: "road", wall_frontier: "wall", aqueduct: "aqueduct", mine: "mine", palace: "palace", bridge: "bridge", monument: "temple" })[o.kind] || "city";
    return {
      id: String(o.id || ("poi_" + i)), la: la, gr: gr, en: o.name_modern || "", lon: lon, lat: lat,
      from: from == null ? -3000 : from, until: until, imp: imp, kind: kind, icon: o.icon, path: path,
      disputed: !!o.disputed, dormant: Array.isArray(o.dormant_years) ? o.dormant_years : null, phases: phases,
      order: i, raw: o
    };
  }
  function loadPOI(obj) {
    if (!obj) return 0;
    if (typeof obj === "string") { try { obj = JSON.parse(obj); } catch (e) { return 0; } }
    var arr = Array.isArray(obj) ? obj : (obj.pois || obj.points || null);
    if (!arr || !arr.length) return 0;
    var out = [], roads = [];
    arr.forEach(function (o, i) {
      var p = normPOI(o, i); if (!p) return;
      if (p.kind === "road" && p.path) roads.push({ n: String(p.la).toUpperCase(), from: p.from > -3000 ? p.from : null, to: p.until, p: p.path, imp: p.imp });
      out.push(p);
    });
    if (!out.length) return 0;
    var lineNames = {};
    out.forEach(function (p) { if (p.path && (p.kind === "ribbon" || p.kind === "chain")) lineNames[artNameKey(String(p.la).split(/[\s\/]/)[0]).slice(0, 4)] = p; });
    ART.rivers = ROMAN_RIVERS.filter(function (r) { var hit = lineNames[artNameKey(String(r.n).split(/[\s\/]/)[0]).slice(0, 4)]; return !hit; });
    ART.mountains = ROMAN_MOUNTAINS.filter(function (r) { return !(r.n && lineNames[artNameKey(String(r.n).split(/[\s\/]/)[0]).slice(0, 4)]); });
    if (obj.era_ids) ART.eraIds = obj.era_ids;
    ART.pois = out; ART.poiRoads = roads; ART.poiSource = "poi.json"; ART.seen = {}; ART.poiInit = false;
    try { draw(); } catch (e) {}
    post("rome-atlas/poi", { count: out.length, roads: roads.length });
    return out.length;
  }
  function loadMapStyle(obj) {
    if (!obj || typeof obj !== "object") return;
    if (typeof obj === "string") { try { obj = JSON.parse(obj); } catch (e) { return; } }
    var pal = obj.palette || {};
    var hx = function (g, k) { var v = pal[g] && pal[g][k]; v = v && (v.hex || v); return typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : null; };
    var set = function (key, v) { if (v) ART.C[key] = v; };
    set("parchment", hx("ground", "parchment")); set("parchmentLight", hx("ground", "parchment_light")); set("parchmentDark", hx("ground", "parchment_dark"));
    set("ink", hx("ink", "ink_black")); set("sepia", hx("ink", "sepia_ink")); set("faded", hx("ink", "faded_ink"));
    set("road", hx("road", "road_vermilion")); set("roadLight", hx("road", "road_light"));
    set("sea", hx("water", "sea")); set("seaShallow", hx("water", "sea_shallow")); set("river", hx("water", "river")); set("riverDark", hx("water", "river_dark")); set("coast", hx("water", "coast_line"));
    if (ART.C.sea) ART.C.seaDeep = ART.C.sea;
    set("mountain", hx("land", "mountain_ochre")); set("mountainPink", hx("land", "mountain_pink")); set("mountainInk", hx("land", "mountain_shade")); set("forest", hx("land", "forest_green"));
    set("gold", hx("accent", "gold_leaf"));
    var mt = pal.madaba_tesserae;
    if (mt) { var tc = ["tessera_cream", "tessera_white", "tessera_ochre", "tessera_brick", "tessera_olive", "tessera_blue", "tessera_black"].map(function (k) { return mt[k]; }).filter(function (v) { return typeof v === "string"; }); if (tc.length) ART.tessCols = tc; }
    var rs = obj.restraint || {}; if (rs.caps_by_zoom) ART.caps = rs.caps_by_zoom;
    if (obj.per_era_switch && obj.per_era_switch.eras) ART.perEra = obj.per_era_switch.eras;
    var wn = obj.margin_wind_names && obj.margin_wind_names.names;
    if (wn) ART.winds = { n: String(wn.north || "Septentrio").toUpperCase(), s: String(wn.south || "Meridies").toUpperCase(), e: String(wn.east || "Oriens").toUpperCase(), w: String(wn.west || "Occidens").toUpperCase() };
    ART.style = obj; ART.built = null; ART.landRgb = null;
    try { draw(); } catch (e) {}
  }
  async function loadArtData() {
    ART.pois = BUILTIN_POIS.map(builtinToPOI);
    try { var r = await fetch("poi.json"); if (r.ok) loadPOI(await r.json()); } catch (e) {}
    try { var r2 = await fetch("map-style-roman.json"); if (r2.ok) loadMapStyle(await r2.json()); } catch (e) {}
    try { draw(); } catch (e) {}
    var idle = window.requestIdleCallback || function (fn) { setTimeout(fn, 500); };
    idle(function () {
      fetch("artifacts.json").then(function (r3) { return r3.ok ? r3.json() : null; }).then(function (j) { if (j) loadArtifacts(j); }).catch(function () {});
      fetch("artifacts-gapfill.json").then(function (r4) { return r4.ok ? r4.json() : null; }).then(function (j) { if (j) loadArtifacts(j, "gapfill"); }).catch(function () {});
    });
  }
  function artYear() { return state.syncYear != null && isFinite(state.syncYear) ? state.syncYear : state.year; }
  function artBand() { var span = state.w / Math.max(1e-6, state.cam.scale); return span > 35 ? 0 : span > 15 ? 1 : span > 5 ? 2 : 3; }
  function artCaps() {
    var n = ["empire", "regional", "local", "city"][artBand()], c = (ART.caps && ART.caps[n]) || {};
    var d = { empire: [18, 3, 22, 36], regional: [34, 2, 38, 30], local: [55, 1, 55, 24], city: [80, 1, 70, 18] }[n];
    return { icons: c.max_poi_icons || d[0], minImp: c.min_importance || d[1], labels: c.max_labels || d[2], gap: c.min_icon_gap_px || d[3] };
  }
  function artWant() { if (!ART.anim) ART.anim = requestAnimationFrame(function () { ART.anim = 0; draw(); }); }
  function artMapOn() { return !ART.off; }
  function artNameKey(s) { return String(s || "").toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/U/g, "V").replace(/J/g, "I").replace(/[^A-Z]/g, ""); }
  function artGreekCaps(s) { return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase(); }
  function artLandTarget(y) {
    var e = eraAt(y) || {}, pe = ART.perEra && ART.perEra[e.id];
    return (pe && pe.parchment_override) || ART.C.parchment;
  }
  function artLandHex() { var c = ART.landRgb || hexRgb(ART.C.parchment); return "#" + c.map(function (v) { return ("0" + Math.round(clamp(v, 0, 255)).toString(16)).slice(-2); }).join(""); }
  function artRiverLine(p, ri) {
    var b = artBand(), C = ART.C, pts = polyScreen(p), n = pts.length;
    var wmax = [3.0, 4.5, 6.0, 7.0][b] * 0.62;
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    var path = function () {
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      for (var i = 1; i < n; i++) {
        var a = pts[i - 1], c = pts[i], dx = c[0] - a[0], dy = c[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, k = Math.max(1, Math.round(L / 5));
        for (var j = 1; j <= k; j++) { var u = j / k, d = (i - 1 + u), wob = j === k && i === n - 1 ? 0 : Math.sin(d * 2.1 + ri + (L * u) / 3.6) * clamp(L / 40, 0.6, 2.0); ctx.lineTo(a[0] + dx * u + nx * wob, a[1] + dy * u + ny * wob); }
      }
    };
    path(); ctx.strokeStyle = hexA(C.riverDark, 0.85); ctx.lineWidth = wmax + 1.4; ctx.stroke();
    path(); ctx.strokeStyle = C.river; ctx.lineWidth = Math.max(0.8, wmax * 0.7); ctx.stroke();
    return pts;
  }
  function artRiverPOI(n) {
    var k = String(n).toLowerCase().replace(/v/g, "u").slice(0, 4);
    return (ART.pois || []).some(function (p) { return (p.kind === "ribbon" || p.kind === "river") && String(p.la || "").toLowerCase().replace(/v/g, "u").slice(0, 4) === k; });
  }
  /* Roads: poi.json road_line features first (built-ins only where the file has no road of that name).
     A road appears at visible_from and draws on along its path over 1.6 s. */
  function artRoadList() {
    var have = {}, out = [];
    (ART.poiRoads || []).forEach(function (r) { have[artNameKey(r.n)] = 1; out.push(r); });
    ROMAN_ROADS.forEach(function (r) { if (!have[artNameKey(r.n)]) out.push(Object.assign({ imp: /APPIA|EGNATIA|AVGVSTA/.test(r.n) ? 3 : 2 }, r)); });
    return out;
  }
  /* ---------- points of interest (poi.json schema) ---------- */
  var POI_ICON = { twin_towers_city: "city", enthroned_tyche: "tyche", bath_house: "bath", temple: "temple", harbour: "port", fort: "fort", church_dome: "church", aqueduct_arches: "aqueduct", mine: "mine", wall_line: "wall", road_line: "road", bridge_arch: "bridge", amphitheatre: "amphi", palace_arcade: "palace", lighthouse: "pharos", mountain_chain: "chain", volcano: "volcano", river_ribbon: "ribbon", strait: "strait", pass_gate: "pass" };
  var ICON_PX = { city: [14, 20, 26], tyche: [44, 44, 54], bath: [14, 18, 22], temple: [14, 18, 22], port: [14, 20, 24], fort: [12, 18, 22], church: [14, 20, 24], aqueduct: [22, 30, 36], mine: [12, 16, 20], bridge: [16, 22, 26], amphi: [14, 22, 26], palace: [14, 20, 24], pharos: [16, 18, 22], volcano: [16, 20, 24], pass: [12, 14, 16], pyramid: [16, 20, 24], pillars: [12, 16, 20], river: [12, 14, 16] };
  function poiDormant(p, y) { var d = p.dormant; return !!(d && y >= d[0] && y <= d[1]); }
  function poiName(p, y) {
    var ph = (p.phases || []).find(function (q) { return (q.from == null || y >= q.from) && (q.until == null || y < q.until); });
    return ph ? { la: ph.latin || p.la, gr: ph.greek || null, en: ph.modern || p.en } : { la: p.la, gr: p.gr, en: p.en };
  }
  function poiKind(p, y) {
    var k = p.kind;
    if (k === "tyche") { if (p.id === "constantinople" || p.id === "constantinopolis") return y >= 330 ? "cpl" : "city"; if (/^anti/.test(p.id)) return "antioch"; return "roma"; }
    return k;
  }
  function poiOwnerAt(p, y) {
    var o = p.raw && p.raw.owner_by_year; if (!o) return null;
    if (Array.isArray(o)) { var hit = o.filter(function (q) { var f = q.from != null ? q.from : q.year; return (f == null || y >= f) && (q.until == null || y <= q.until); }).pop(); return hit ? (hit.owner || hit.holder || hit.name || null) : null; }
    if (typeof o === "object") { var best = null; Object.keys(o).forEach(function (k) { var n = parseFloat(k); if (isFinite(n) && n <= y && (best == null || n > best)) best = n; }); return best != null ? o[best] : null; }
    return null;
  }
  function artOwnerColor(name) {
    var s = String(name || "").toLowerCase();
    if (/rom|byz|east/.test(s)) return "#9b2c2c"; if (/goth|vandal|frank|lombard/.test(s)) return "#6b5a8a"; if (/persia|sasan|parth/.test(s)) return "#2f6b6b"; if (/arab|caliph|umayy|abbas/.test(s)) return "#3f7a3a"; if (/turk|seljuk|ottoman/.test(s)) return "#a0601e"; if (/latin|venet|crusad/.test(s)) return "#7a7a7a"; if (/carthag/.test(s)) return "#8a5a2a";
    var hsh = 0; for (var i = 0; i < s.length; i++) hsh = (hsh * 31 + s.charCodeAt(i)) >>> 0; return "hsl(" + (hsh % 360) + ",35%,38%)";
  }
  /* ---------- frame, wind names, tabula ansata ---------- */
  /* ---------- data loaders: poi.json, map-style-roman.json ---------- */
  function builtinToPOI(b, i) {
    var kind = ({ roma: "tyche", cpl: "tyche", antioch: "tyche", temple: "temple", church: "church", pharos: "pharos", pyramid: "pyramid", wall: "wall", aqueduct: "aqueduct", fort: "fort", port: "port", volcano: "volcano", river: "river", pillars: "pillars", city: "city" })[b.type] || "city";
    return { id: b.id === "roma" ? "rome" : b.id === "antiochia" ? "antioch" : b.id === "constantinopolis" ? "constantinople" : b.id, la: b.la, gr: b.gr || null, en: b.en || "", lon: b.lon, lat: b.lat, act: b.act, imp: 4 - (b.rank || 2), kind: kind, path: b.path || null, disputed: false, order: 1000 + i, raw: { blurb: b.note, name_modern: b.en, name_period: { latin: b.la, greek: b.gr } }, builtin: true };
  }
  /* ---------- the v8 map: base layers, smooth borders, augury ---------- */
  function artDrawBase(th) {
    artBackground(th);
    artTerritories(regionsAt(state.year));
    if (state.fastScrub) return;
    artRoads();
    artLabels();
    if (state.showRoutes) drawRoutes();
    artPOIs();
    artAugury();
  }
  /* Borders glide between keyframe years instead of snapping when a stop changes the year. */
  function artTerrYear(target) {
    var T = ART.terr, now = performance.now(), ti = yearToIndex(target);
    if (!T || state.titleActive || T.reset) { ART.terr = { i: ti, t: now }; return target; }
    var dt = Math.min(0.25, (now - T.t) / 1000); T.t = now;
    var d = ti - T.i;
    if (Math.abs(d) < 0.05) { T.i = ti; return target; }
    T.i += d * (1 - Math.exp(-dt / 0.45));
    artWant();
    return indexToYear(T.i);
  }
  function artAugury() {
    var run = state.syncRun; if (!run || !run.clip || !run.clip.actions) return;
    var t = syncClock(performance.now());
    var a = run.clip.actions.find(function (x) { return x.augury && t >= x.t && t < x.t + (x.ms || 3000) / 1000; });
    if (!a) return;
    var u = (t - a.t) / ((a.ms || 3000) / 1000), fade = Math.min(1, u * 4, (1 - u) * 5);
    var q = toScreen(a.lon, a.lat), C = ART.C;
    ctx.save(); scrXf(); ctx.globalAlpha = 0.9 * fade;
    ctx.setLineDash([2, 4]); ctx.strokeStyle = hexA(C.sepia, 0.7); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(q[0], q[1], 70, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = C.ink; ctx.lineWidth = 1.3; ctx.lineCap = "round";
    for (var i = 0; i < 6; i++) {
      var ph = (i * 0.37 + u * 0.9) % 1, bx = q[0] - 60 + i * 24 + Math.sin(i * 2.3) * 10 + ph * 26, by = q[1] - 48 - ph * 40 - (i % 3) * 9, s = 4 + (i % 3);
      var fl = Math.sin((u * 18 + i) * 1.3) * 0.35;
      ctx.beginPath(); ctx.moveTo(bx - s, by + fl * s); ctx.quadraticCurveTo(bx - s * 0.5, by - s * 0.5, bx, by); ctx.quadraticCurveTo(bx + s * 0.5, by - s * 0.5, bx + s, by + fl * s); ctx.stroke();
    }
    ctx.restore();
    artWant();
  }

  /* ===================== v8: autoplay chain, hidden HUD, POI panel, artifacts, credits ===================== */
  var AP = { on: false, paused: false, idx: null, t0: 0, lastBusy: 0, sawPlay: false, failed: false, blocked: false,
    saved: null, lastAct: 0, hudOn: true, fast: 0, retried: false, stallT: 0, log: [], opt: true, preload: null };
  function apLog(m) { AP.log.push((performance.now() / 1000).toFixed(1) + "s " + m); if (AP.log.length > 500) AP.log.shift(); }
  function apVoice() { return $("#voiceAudio"); }
  function apEpilogue() { return document.body.classList.contains("epilogue-mode"); }
  function apStopsList() { return state.stops && state.stops.length ? state.stops : buildStops(); }
  function apStopIds(s) {
    var kind = s.type, id = kind === "beat" ? (s.spotlight && s.spotlight.id) : kind === "era" ? s.era.id : kind === "moment" ? s.moment.id : (s.arrival && s.arrival.id);
    return { kind: kind, id: id };
  }
  function apStopClipInfo(s) {
    if (!s) return { dur: 12, src: null, script: "" };
    var k = apStopIds(s), rec = null, clip = null;
    try { rec = k.kind === "arrival" ? arrivalVoice(k.id) : voiceRecord(k.kind, k.id, s.year); } catch (e) {}
    try { clip = findSyncClip(k.kind, k.id, s.year); } catch (e) {}
    var src = normalizeClipPath(clipField(rec) || (clip && clip.audio) || null);
    if (!src && k.kind !== "arrival") { try { src = clipFallbacks(k.kind, k.id, s.year)[0] || null; } catch (e) {} }
    /* Prefer the real file duration (clips get re-recorded); then voice-scripts, then the sync pack. */
    var dur = (AP.durs && src && AP.durs[src]) || recDuration(rec) || (clip && clip.duration) || 12;
    return { dur: dur, src: src, script: (rec && rec.script) || "" };
  }
  function apGapFor(s) {
    if (AP.fast) return 120;
    var sc = String(apStopClipInfo(s).script || "").trim();
    /* A clip that ends on a cliffhanger (comma, no full stop) chains almost at once. */
    if (sc && !/[.!?…"”’)]$/.test(sc)) return 300;
    if (s && s.key === "era:founding-legend") return 300;
    return 1500;
  }
  function apPreloadNext() {
    var st = apStopsList(), n = st[(state.stopIndex | 0) + 1];
    if (!n) return;
    var info = apStopClipInfo(n);
    if (info.src && !(AP.preload && AP.preload.__src === info.src)) {
      try { var a = new Audio(); a.preload = "auto"; a.__src = info.src; a.src = info.src; AP.preload = a; } catch (e) {}
    }
    artPreloadImages(n);
  }

  function setHud(on) {
    AP.hudOn = !!on;
    document.body.classList.toggle("cine", false);
    document.body.classList.toggle("hud-on", !!on);
    apSyncButtons();
  }
  function apSyncButtons() {
    var r = $("#apResume"), b = $("#btnAuto");
    var showRes = AP.hudOn && !state.titleActive && !apEpilogue() && (!AP.on || AP.paused) && !ART.poiOpen;
    if (r) { r.classList.toggle("on", !!showRes); r.textContent = AP.on ? "▶  Resume journey" : "▶  Play journey"; }
    if (b) b.textContent = (AP.on && !AP.paused) ? "Pause" : "Journey";
  }
  function apHint() {
    if (AP.hinted) return; AP.hinted = true;
    var h = $("#apHint"); if (!h) return;
    h.classList.add("on"); setTimeout(function () { h.classList.remove("on"); }, 4200);
  }
  function apStart(fromIndex) {
    AP.on = true; AP.paused = false; AP.idx = null; AP.saved = null; AP.blocked = false;
    setHud(false); apHint();
    if (fromIndex != null) goStop(fromIndex, true);
    else if (state.stopIndex == null || state.stopIndex < 0) goStop(0, true);
    apLog("start");
  }
  function apPause(why) {
    if (!AP.on || AP.paused) { setHud(true); return; }
    AP.paused = true;
    var a = apVoice();
    AP.saved = a && a.src ? { src: a.src, t: a.currentTime, ended: a.ended, stop: state.stopIndex } : null;
    if (a && !a.paused) { AP.selfPause = true; a.pause(); AP.selfPause = false; }
    var la = $("#latinAudio"); if (la && !la.paused) try { la.pause(); } catch (e) {}
    if (state.playing) pause(true);
    setHud(true);
    apLog("pause " + (why || "") + (AP.saved ? " @" + AP.saved.t.toFixed(2) : ""));
    post("rome-atlas/autoplay", { action: "pause", why: why || "" });
  }
  function apResume() {
    if (ART.poiOpen) closePOI(true);
    if (!AP.on) { apStart(state.stopIndex >= 0 ? state.stopIndex : 0); return; }
    AP.paused = false; AP.blocked = false; AP.lastBusy = performance.now();
    var a = apVoice(), s = AP.saved; AP.saved = null;
    if (s && a && !s.ended) {
      if (a.src === s.src) { if (a.paused && !a.ended && !state.muted) a.play().catch(function () {}); }
      else if (state.stopIndex === s.stop) {
        /* a battle or POI clip took the voice element: restart this stop's clip at the saved second */
        var seekT = s.t, seek = function () { a.removeEventListener("loadedmetadata", seek); try { if (a.src === s.src) a.currentTime = seekT; } catch (e) {} };
        a.addEventListener("loadedmetadata", seek);
        goStop(s.stop, true);
      }
    }
    setHud(false);
    apLog("resume");
    post("rome-atlas/autoplay", { action: "resume" });
  }
  function apAdvance(why) {
    var st = apStopsList(), i = state.stopIndex | 0;
    apLog("advance " + i + "->" + (i + 1) + " " + why);
    if (i >= st.length - 1) { AP.on = false; return; }
    nextStop();
  }

  function apLoop() {
    if (!AP.on || AP.paused || ART.poiOpen) return;
    if (state.titleActive || apEpilogue()) return;
    var now = performance.now(), a = apVoice();
    if (AP.hudOn && now - AP.lastAct > 6000) setHud(false);
    if (state.stopIndex !== AP.idx) {
      AP.idx = state.stopIndex; AP.t0 = now; AP.lastBusy = now; AP.sawPlay = false; AP.failed = false; AP.retried = false;
      apPreloadNext();
    }
    var playing = false;
    try { playing = narrationPlaying(); } catch (e) { playing = a && !a.paused && !a.ended; }
    if (a && !a.paused && !a.ended && a.src) AP.sawPlay = true;
    var el = now - AP.t0;
    if (state.voicePending && !AP.sawPlay && el > 6000) { state.voicePending = false; AP.failed = true; playing = false; apLog("pending timeout -> timed"); }
    if (AP.blocked) return;
    if ((state.battleAnim || state.arrivalAnim) && el < 180000) { if (playing || !AP.sawPlay || now - AP.lastBusy < 8000) { if (playing) AP.lastBusy = now; return; } }
    if (playing) { AP.lastBusy = now; return; }
    var s = apStopsList()[state.stopIndex], info = apStopClipInfo(s);
    if (!AP.sawPlay || AP.failed || state.muted || !state.voiceAutoplay) {
      var need = info.dur * 1000 / (AP.fast || 1) + 400;
      if (el >= need) apAdvance("timed" + (AP.failed ? "-fail" : state.muted ? "-muted" : "-novoice"));
      return;
    }
    var gap = a && a.ended ? apGapFor(s) : (AP.fast ? 300 : 3000);
    if (now - AP.lastBusy >= gap) apAdvance(a && a.ended ? "ended" : "watchdog");
  }

  function apOnEnded() {
    var a = apVoice();
    AP.lastBusy = performance.now();
    if (a && a.src && isFinite(a.duration)) { AP.durs = AP.durs || {}; AP.durs[a.src.replace(location.href.replace(/[^/]*$/, ""), "")] = a.duration; }
    apLog("ended " + (a && a.src ? a.src.split("/").pop() : "") + " @" + (a ? a.currentTime.toFixed(2) : "?"));
    if (state.titleActive && state.titlePlaying) { finishTitle(true); return; }
    if (state.arrivalAnim && !state.arrivalAnim.done && !state.titleActive) { try { finishArrival(); } catch (e) {} }
    if (AP.on && !AP.paused) setTimeout(apLoop, 0);
  }
  function apWireAudio() {
    var a = apVoice(); if (!a || a.__apWired) return; a.__apWired = true;
    a.addEventListener("ended", apOnEnded);
    a.addEventListener("loadedmetadata", function () { if (isFinite(a.duration)) { AP.durs = AP.durs || {}; AP.durs[a.src.replace(location.href.replace(/[^/]*$/, ""), "")] = a.duration; } });
    a.addEventListener("playing", function () { AP.sawPlay = true; AP.blocked = false; AP.stallT = 0; var t = $("#apTap"); if (t) t.classList.remove("on"); if (AP.fast) try { a.playbackRate = AP.fast; } catch (e) {} });
    a.addEventListener("timeupdate", function () { AP.stallT = 0; });
    a.addEventListener("error", function () {
      if (!AP.on || !a.getAttribute("src")) return;
      if (!AP.retried) { AP.retried = true; var t = a.currentTime || 0, src = a.src; apLog("error -> retry"); setTimeout(function () { try { a.src = src; a.load(); a.currentTime = t; a.play().catch(function () {}); } catch (e) {} }, 400); }
      else { AP.failed = true; apLog("error -> timed fallback"); }
    });
    a.addEventListener("stalled", function () {
      if (!AP.on) return; var at = a.currentTime; AP.stallT = performance.now();
      setTimeout(function () {
        if (!AP.stallT || a.paused || a.currentTime !== at) return;
        if (!AP.retried) { AP.retried = true; apLog("stalled -> retry"); try { var src = a.src; a.src = src; a.load(); a.currentTime = at; a.play().catch(function () {}); } catch (e) {} }
        else { AP.failed = true; apLog("stalled -> skip (timed)"); }
      }, 4000);
    });
    var op = a.play;
    a.play = function () {
      var p = op.apply(a, arguments);
      if (p && p.catch) p.catch(function (err) {
        if (err && err.name === "NotAllowedError" && (AP.on || state.titleActive)) { AP.blocked = true; var t = $("#apTap"); if (t) t.classList.add("on"); apLog("play blocked by autoplay policy"); }
      });
      return p;
    };
    a.addEventListener("pause", function () { if (!AP.selfPause && !a.ended && a.currentTime > 0) apLog("voice paused @" + a.currentTime.toFixed(2) + " src=" + (a.src || "").split("/").pop()); });
  }

  /* Root-cause fix (v8). The title's `begin_timeline` cue (45.39 s) ran finishTitle(), which paused the title clip
     ~4.3 s before its end, right on "…from two brothers on the Tiber to the last stand at Constantinople".
     Now that cue only arms the hand-off while the clip is still playing; the clip's 'ended' starts the timeline. */
  var _cueV8 = cue;
  cue = function (nameOrObj) {
    var ev = nameOrObj && typeof nameOrObj === "object" ? (nameOrObj.event || nameOrObj.cue_event || nameOrObj.name) : nameOrObj;
    if (ev === "begin_timeline" && state.titleActive) {
      var a = apVoice();
      if (a && !a.paused && !a.ended && a.src) { state.titleHandoffArmed = true; apLog("begin_timeline armed; title clip continues"); return true; }
    }
    return _cueV8(nameOrObj);
  };
  var _startVoiceV8 = startVoice;
  startVoice = function (opts) {
    var a = apVoice();
    /* new clip: drop handlers/timers that belonged to the previous clip */
    if (a && opts && opts.kind !== "title_card" && opts.kind !== "arrival") a.onended = null;
    try { clearVoiceCues(); } catch (e) {}
    return _startVoiceV8(opts);
  };
  var _finishTitleV8 = finishTitle;
  finishTitle = function (startEra) {
    var wasActive = state.titleActive;
    var r = _finishTitleV8(startEra);
    state.titleHandoffArmed = false;
    if (wasActive && startEra !== false && AP.opt) { AP.on = true; AP.paused = false; AP.idx = null; setHud(false); apHint(); apLog("title finished -> autoplay"); }
    return r;
  };
  var _restartV8 = restartAtlas;
  restartAtlas = function () { AP.on = false; AP.paused = false; setHud(true); ART.terr = null; return _restartV8(); };
  var _narrPlayingV8 = narrationPlaying;
  narrationPlaying = function () { var p = $("#poiAudio"); if (p && !p.paused && !p.ended && p.getAttribute("src") && !state.muted) return true; return _narrPlayingV8(); };

  /* ---------- taps, keys, HUD ---------- */
  function apActivity() { AP.lastAct = performance.now(); }
  document.addEventListener("pointerdown", function (e) {
    apActivity();
    if (AP.blocked) { var a = apVoice(); AP.blocked = false; var t = $("#apTap"); if (t) t.classList.remove("on"); if (a && a.getAttribute("src")) a.play().catch(function () {}); e.stopPropagation(); e.preventDefault(); return; }
    if (state.titleActive || apEpilogue()) return;
    var tg = e.target;
    if (tg && tg.closest && tg.closest(".dock, .legend, .settings, .nav-btns, header.top, #poiPanel, #creditsPanel, #apResume, #artifactCard, button, input, label, select, a")) return;
    if (AP.on && !AP.paused) apPause("tap");
    else if (!AP.hudOn) setHud(true);
  }, true);
  document.addEventListener("keydown", function (e) {
    apActivity();
    if (e.code !== "Space" && e.key !== " ") return;
    var t = e.target; if (t && /INPUT|TEXTAREA|SELECT|BUTTON/.test(t.tagName)) return;
    if (state.titleActive) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (AP.on && !AP.paused) apPause("space"); else apResume();
  }, true);
  ["btnNext", "btnBack"].forEach(function (id) {
    var b = document.getElementById(id);
    if (b) b.addEventListener("click", function () { if (ART.poiOpen) closePOI(true); if (AP.on) { AP.paused = false; AP.saved = null; AP.idx = null; apActivity(); apSyncButtons(); } }, true);
  });

  /* ---------- POI panel (era-specific significance) ---------- */
  function poiByEra(p) {
    var r = p.raw || {}, by = r.by_era || r.byEra || null;
    if (!by) return null;
    if (Array.isArray(by)) { var o = {}; by.forEach(function (e) { if (e && (e.era || e.id)) o[e.era || e.id] = e; }); return Object.keys(o).length ? o : null; }
    return typeof by === "object" ? by : null;
  }
  function poiPickEra(p, y) {
    var by = poiByEra(p); if (!by) return null;
    var id = (eraAt(y) || {}).id;
    if (id && by[id]) return { id: id, e: by[id], exact: true };
    var order = poiEraOrder(), ci = order.indexOf(id), best = null, bd = Infinity;
    Object.keys(by).forEach(function (k) { if (k[0] === "_") return; var i = order.indexOf(k); var d = (i < 0 || ci < 0) ? 99 : Math.abs(i - ci) + (i > ci ? 0.1 : 0); if (d < bd) { bd = d; best = k; } });
    return best ? { id: best, e: by[best], exact: false } : null;
  }
  function poiList(v, fmt) { if (!v) return ""; if (!Array.isArray(v)) v = [v]; return v.map(fmt).filter(Boolean).join(""); }
  function poiDates(p) {
    if (p.act) return p.act.map(function (q) { return (q[0] <= -3000 ? "antiquity" : formatYear(q[0])) + (q[1] == null ? " onward" : " – " + formatYear(q[1])); }).join("; ");
    var a = p.from <= -800 ? "Already ancient when the atlas begins" : "From " + formatYear(p.from);
    return a + (p.until == null ? " · still standing in 1453" : " · until " + formatYear(p.until));
  }
  function openPOI(p, eraKey) {
    var panel = $("#poiPanel"), body = $("#poiBody"); if (!panel || !body) return;
    if (AP.on && !AP.paused) apPause("poi");
    ART.poiOpen = p; setHud(true); document.body.classList.add("poi-open");
    var y = state.syncYear != null && isFinite(state.syncYear) ? state.syncYear : state.year;
    var by = poiByEra(p);
    var pick = eraKey && by && by[eraKey] ? { id: eraKey, e: by[eraKey], exact: eraKey === (eraAt(y) || {}).id } : poiPickEra(p, y);
    var e = pick && pick.e ? (typeof pick.e === "string" ? { text: pick.e } : pick.e) : null;
    var eras = state.narrative.eras || [];
    var eraName = function (id) { var x = eras.find(function (q) { return q.id === id; }); return x ? x.name : String(id).replace(/-/g, " "); };
    var paras = function (t) { if (!t) return ""; if (Array.isArray(t)) return t.map(function (x) { return "<p>" + esc(typeof x === "string" ? x : (x.text || "")) + "</p>"; }).join(""); return String(t).split(/\n\s*\n/).map(function (x) { return "<p>" + esc(x) + "</p>"; }).join(""); };
    var raw = p.raw || {}, nm = poiName(p, y), h = "";
    var kindTxt = String(raw.kind || raw.subkind || p.kind || "place").replace(/[_-]+/g, " ");
    h += "<div class='poi-kicker'>" + esc(kindTxt) + " · " + esc(eraName((eraAt(y) || {}).id)) + ", " + esc(formatYear(Math.round(y) || 1)) + "</div>";
    h += "<h2 class='poi-la'>" + esc(nm.la || p.la || p.en) + "</h2>";
    if (nm.gr) h += "<div class='poi-gr'>" + esc(nm.gr) + "</div>";
    var modern = raw.name_modern || p.en; if (modern && modern !== nm.la) h += "<div class='poi-en'>Today: " + esc(modern) + "</div>";
    if (p.phases && p.phases.length > 1) h += "<div class='poi-dates'>" + p.phases.map(function (q) { return esc(q.latin || "") + " " + esc(q.from != null ? formatYear(q.from) : "") + (q.until != null ? "–" + esc(formatYear(q.until)) : "–"); }).join(" · ") + "</div>";
    h += "<div class='poi-dates'>" + esc(poiDates(p)) + "</div>";
    if (p.dormant) h += "<div class='poi-dates'>A ruin " + esc(formatYear(p.dormant[0])) + "–" + esc(formatYear(p.dormant[1])) + "</div>";
    var own = typeof poiOwnerAt === "function" ? poiOwnerAt(p, y) : null;
    if (own) h += "<div class='poi-kv'><b>Held by:</b> " + esc(own) + "</div>";
    if (e) {
      h += "<h3>" + (pick.exact ? "In this era" : "Nearest era with a write-up") + ": " + esc(eraName(pick.id)) + "</h3>";
      if (!pick.exact) h += "<div class='poi-note'>No write-up for " + esc(eraName((eraAt(y) || {}).id)) + " yet, so this shows the nearest one.</div>";
      h += paras(e.text || e.body || e.paragraphs || e.significance || e.summary || e.narration || e.description);
      var kd = e.key_dates || e.dates || e.timeline;
      if (kd) h += "<h4>Key dates</h4><ul>" + poiList(kd, function (d) { return "<li>" + (typeof d === "string" ? esc(d) : "<b>" + esc(d.year != null ? (typeof d.year === "number" ? formatYear(d.year) : d.year) : (d.date || "")) + "</b> " + esc(d.event || d.text || d.label || "")) + "</li>"; }) + "</ul>";
      var pp = e.people || e.persons || e.figures;
      if (pp) h += "<h4>People</h4><ul>" + poiList(pp, function (d) { return "<li>" + (typeof d === "string" ? esc(d) : "<b>" + esc(d.name || "") + "</b>" + (d.role ? " — " + esc(d.role) : "")) + "</li>"; }) + "</ul>";
      var hold = e.holder || e.held_by || e.controlled_by;
      if (hold) h += "<div class='poi-kv'><b>Held by:</b> " + esc(typeof hold === "string" ? hold : (hold.name || "")) + "</div>";
    }
    var blurb = raw.blurb || p.note || raw.description;
    if (blurb) h += "<h4>" + (e ? "About this place" : "Its significance") + "</h4>" + paras(blurb);
    if (raw.phases && raw.phases.length) h += "<ul class='poi-phases'>" + raw.phases.map(function (q) { return "<li><b>" + esc(q.from != null ? formatYear(q.from) : "") + (q.until != null ? "–" + esc(formatYear(q.until)) : " on") + "</b> " + esc(q.label || q.note || "") + "</li>"; }).join("") + "</ul>";
    if (raw.note) h += paras(raw.note);
    if (p.disputed && raw.disputed_note) h += "<div class='poi-disp'><b>Uncertain:</b> " + esc(raw.disputed_note) + "</div>";
    var src = (e && (e.sources || e.source)) || raw.sources || raw.source;
    if (typeof src === "string") src = src.split(/\s*;\s*/).filter(Boolean);
    if (src && src.length) h += "<h4>Sources</h4><ul class='poi-src'>" + poiList(src, function (d) { if (typeof d === "string") return "<li>" + esc(d) + "</li>"; var t = esc(d.title || d.cite || d.citation || d.name || d.url || ""); return "<li>" + (d.url ? "<a href='" + esc(d.url) + "' target='_blank' rel='noopener'>" + t + "</a>" : t) + "</li>"; }) + "</ul>";
    if (by) {
      var order = poiEraOrder(), ks = Object.keys(by).filter(function (k) { return k[0] !== "_"; }).sort(function (a, b) { return order.indexOf(a) - order.indexOf(b); });
      if (ks.length > 1) h += "<div class='poi-eras'>" + ks.map(function (k) { return "<button type='button' data-era='" + esc(k) + "' class='" + (pick && pick.id === k ? "on" : "") + "'>" + esc(eraName(k)) + "</button>"; }).join("") + "</div>";
    }
    body.innerHTML = h; body.scrollTop = 0;
    Array.prototype.forEach.call(body.querySelectorAll(".poi-eras button"), function (b) { b.addEventListener("click", function () { openPOI(p, b.getAttribute("data-era")); }); });
    panel.classList.add("on"); panel.setAttribute("aria-hidden", "false"); apSyncButtons();
    var pa = $("#poiAudio");
    if (pa) {
      try { pa.pause(); } catch (x) {}
      pa.removeAttribute("src");
      var clip = (e && (e.audio || e.clip)) || (pick ? "audio/poi_" + p.id + "_" + pick.id + ".mp3" : null);
      if (clip && !state.muted && !p.builtin) {
        clip = normalizeClipPath(clip) || clip;
        pa.onerror = function () { pa.onerror = null; pa.removeAttribute("src"); try { syncMusicDuck(); } catch (x) {} };
        pa.onended = function () { try { syncMusicDuck(); } catch (x) {} };
        pa.src = clip; pa.play().then(function () { try { syncMusicDuck(); } catch (x) {} }).catch(function () {});
      }
    }
    post("rome-atlas/poi", { action: "open", id: p.id, era: pick && pick.id });
  }
  function closePOI(noResume) {
    var panel = $("#poiPanel"); if (panel) { panel.classList.remove("on"); panel.setAttribute("aria-hidden", "true"); }
    if (window.RomaArt) RomaArt.stop(panel);
    document.body.classList.remove("poi-open");
    var pa = $("#poiAudio"); if (pa) { try { pa.pause(); pa.removeAttribute("src"); } catch (e) {} }
    var was = ART.poiOpen; ART.poiOpen = null;
    try { syncMusicDuck(); } catch (e) {}
    if (was && !noResume) apResume(); else apSyncButtons();
  }
  function openBattleOffer(b, fromSequence) {
    var panel = $("#poiPanel"), body = $("#poiBody"); if (!panel || !body) return;
    if (!fromSequence) {
      if (state.battleSeq && !state.battleSeq.done && state.battleSeq.battle && state.battleSeq.battle.id !== b.id) finishBattleSequence(true);
      startBattleSequence(b, function () { openBattleOffer(b, true); });
      return;
    }
    if (window.RomaPass && RomaPass.isPassBattle(b.id) && !RomaPass.isUnlocked(b.id)) { RomaPass.showLocked(b.id); return; }
    if (window.RomaPass && RomaPass.isPassBattle(b.id)) RomaPass.markOpened(b.id);
    if (AP.on && !AP.paused) apPause("battle-pin");
    ART.poiOpen = { battle: b }; setHud(true);
    var name = b.name || b.title || ("Battle, " + formatYear(b.year));
    var civil = b.roman_result === "civil" || b.outcome === "inconclusive";
    var txt = b.story || b.text || b.summary || b.description || b.significance || "";
    var commanders = typeof b.commanders === "string" ? b.commanders : "";
    body.innerHTML = "<div id='battleArt'></div><div class='poi-kicker'>Battle · " + esc(formatYear(b.year)) + (civil ? " · Civil war" : "") + "</div><h2 class='poi-la'>" + esc(name) + "</h2>" +
      (txt ? "<p>" + esc(typeof txt === "string" ? txt : JSON.stringify(txt)) + "</p>" : "") +
      (commanders ? "<div class='poi-kv'><b>Commanders:</b> " + esc(commanders) + "</div>" : "") +
      "<div class='poi-eras'><button type='button' id='poiPlayBattle' class='on'>Watch the battle</button></div>";
    if (window.RomaArt) RomaArt.mountBattle(document.getElementById("battleArt"), b.id);
    panel.classList.remove("is-entering");
    void panel.offsetWidth;
    panel.classList.add("on", "is-entering"); apSyncButtons();
    var pb = $("#poiPlayBattle");
    if (pb) pb.addEventListener("click", function () { closePOI(true); AP.battleArm = true; playBattle(b.id, { manual: true }); });
  }
  /* After a battle opened from a pin finishes (animation done, voice ended), continue the chain. */
  setInterval(function () {
    if (AP.battleArm && state.battleAnim) { AP.battleArm = false; AP.inBattle = true; }
    if (AP.inBattle && !state.battleAnim) {
      var a = apVoice();
      if (a && !a.paused && !a.ended) return;
      AP.inBattle = false; apLog("battle finished -> continue");
      if (AP.on && AP.paused) apResume();
    }
  }, 400);

  var _onTapV8 = onTap;
  onTap = function (e) {
    var rect = canvas.getBoundingClientRect(), x = e.clientX - rect.left, y = e.clientY - rect.top;
    var best = null, bd = Infinity;
    (ART.hits || []).forEach(function (h) { var d = Math.hypot(h.x - x, h.y - y); if (d < h.r && d < bd) { bd = d; best = h.p; } });
    var bb = null, bbd = 18;
    if (state.showBattles) state.battles.forEach(function (b) { if (b.lat == null || yearToIndex(b.year) > yearToIndex(state.year)) return; var p = toScreen(b.lon, b.lat), d = Math.hypot(p[0] - x, p[1] - y); if (d < bbd) { bbd = d; bb = b; } });
    if (state.battleSeq && !state.battleSeq.done) { finishBattleSequence(); return; }
    if (bb && (!best || bbd < bd)) {
      if (window.RomaPass && RomaPass.isPassBattle(bb.id) && !RomaPass.isUnlocked(bb.id)) { RomaPass.showLocked(bb.id); return; }
      openBattleOffer(bb); return;
    }
    if (best) {
      var hit = (ART.hits || []).find(function (h) { return h.p === best; });
      if (hit && hit.cluster && artBand() === 0) { zoomAt(x, y, 1.7); return; }
      openPOI(best); return;
    }
    return _onTapV8(e);
  };

  /* ---------- artifact cards (artifacts.json + artifacts-gapfill.json) ---------- */
  function artClipKey(v) {
    if (!v) return "";
    v = String(v).split("/").pop().replace(/\.mp3$/i, "");
    v = v.replace(/^(era|battle|arrival):/, "$1_").replace(/^spotlight:/, "spotlight_").replace(/^title:title_card$/, "title_card");
    return v;
  }
  function artItems(obj) {
    if (!obj) return [];
    if (typeof obj === "string") { try { obj = JSON.parse(obj); } catch (e) { return []; } }
    var arr = Array.isArray(obj) ? obj : (obj.items || obj.artifacts || obj.cards || null);
    if (!arr && typeof obj === "object") { arr = []; Object.keys(obj).forEach(function (k) { if (k[0] === "_") return; var v = obj[k]; if (Array.isArray(v)) v.forEach(function (x) { if (x && typeof x === "object") arr.push(Object.assign({ clip: k }, x)); }); }); }
    return (arr || []).filter(function (a) { return a && (a.image || a.src || a.file || a.img); });
  }
  function artWin(a) { var t = num(a.start_seconds != null ? a.start_seconds : (a.t != null ? a.t : a.seconds)); var d = num(a.duration_s != null ? a.duration_s : a.duration) || 6; return t == null ? null : [t, t + d]; }
  function loadArtifacts(obj, mode) {
    var items = artItems(obj);
    if (mode === "gapfill") {
      var ids = {}; ART.artifacts.forEach(function (a) { if (a.id) ids[a.id] = 1; });
      var add = items.filter(function (g) {
        if (g.id && ids[g.id]) return false;
        var gw = artWin(g), gk = artClipKey(g.clip);
        if (!gw) return true;
        return !ART.artifacts.some(function (a) { if (artClipKey(a.clip) !== gk) return false; var w = artWin(a); return w && gw[0] < w[1] && gw[1] > w[0]; });
      });
      add.forEach(function (g) { g.__gapfill = true; });
      ART.artifacts = ART.artifacts.concat(add);
    } else ART.artifacts = items;
    /* credits_md is either a path to a .md file or the markdown itself (artifacts.json ships it inline) */
    if (obj && typeof obj.credits_md === "string") {
      if (/\n/.test(obj.credits_md) || !/\.md$/i.test(obj.credits_md.trim())) (ART.creditInline = ART.creditInline || []).push({ mode: mode || "main", md: obj.credits_md });
      else ART.creditFiles = (ART.creditFiles || []).concat([obj.credits_md.trim()]);
    }
    ART.artRun = null;
    return ART.artifacts.length;
  }
  var _vtCache = null, _vtLoading = false;
  function artLoadTimings() {
    if (_vtCache || _vtLoading) return; _vtLoading = true;
    fetch("voice-timings.json").then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { _vtCache = (j && (j.clips || j)) || {}; ART.artRun = null; }).catch(function () { _vtCache = {}; });
  }
  function artNorm(s) { return String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9'-]+/g, " ").replace(/'/g, "").trim(); }
  function artWordTime(key, phrase) {
    if (!_vtCache) return null;
    var c = _vtCache[key]; if (!c || !c.words) return null;
    var toks = artNorm(phrase).split(/\s+/).filter(Boolean); if (!toks.length) return null;
    var ws = c.words.map(function (w) { return artNorm(w.w); });
    for (var i = 0; i <= ws.length - toks.length; i++) { var ok = true; for (var j = 0; j < toks.length; j++) if (ws[i + j] !== toks[j]) { ok = false; break; } if (ok) return c.words[i].t; }
    return null;
  }
  function artKeysFor(a) { var ks = [artClipKey(a.clip || a.clip_id || a.audio)]; (a.also_applies_to || []).forEach(function (k) { ks.push(artClipKey(k)); }); return ks; }
  function artSchedule(key, clip) {
    var sched = [];
    ART.artifacts.forEach(function (a) {
      if (artKeysFor(a).indexOf(key) < 0) return;
      var primary = artClipKey(a.clip) === key;
      var ph = a.phrase || a.word || a.line;
      /* phrase -> live voice-timings first (clips get re-recorded), then start_seconds */
      var t = ph ? artWordTime(key, ph) : null;
      if (t == null && primary) t = num(a.start_seconds != null ? a.start_seconds : (a.t != null ? a.t : a.seconds));
      if (t == null && a.beat_ref && clip && clip.actions) { var ac = clip.actions.find(function (x) { return x.id === a.beat_ref || x.beat === a.beat_ref || x.phrase === a.beat_ref; }); if (ac) t = ac.t; }
      if (t == null && ph && clip && clip.actions) { var low = String(ph).toLowerCase(); var ac2 = clip.actions.find(function (x) { return x.phrase && String(x.phrase).toLowerCase().indexOf(low) >= 0; }); if (ac2) t = ac2.t; }
      if (t != null) sched.push({ t: t, a: a });
    });
    sched.sort(function (x, y) { return x.t - y.t; });
    return sched;
  }
  var _artImgCache = {};
  function artImgSrc(a) { var img = a.image || a.src || a.file || a.img; if (img && !/[\/:]/.test(img)) img = "artifacts/" + img; return img; }
  function artPreload(a) { var s = artImgSrc(a); if (!s || _artImgCache[s]) return; var im = new Image(); im.decoding = "async"; im.src = s; _artImgCache[s] = im; }
  function artPreloadImages(nextStop) {
    /* the next two upcoming images: rest of this clip, then the next stop's clip */
    var list = [];
    var R = ART.artRun, t = state.syncRun ? syncClock(performance.now()) : 0;
    if (R) R.sched.forEach(function (it) { if (it.t >= t) list.push(it.a); });
    if (list.length < 2 && nextStop) {
      var info = apStopClipInfo(nextStop), key = artClipKey(info.src);
      ART.artifacts.forEach(function (a) { if (artKeysFor(a).indexOf(key) >= 0) list.push(a); });
    }
    list.slice(0, 2).forEach(artPreload);
  }
  function artTickArtifacts() {
    if (!ART.artifacts.length) return;
    var run = state.syncRun;
    if (!run || !run.clip) { if (ART.artShown) hideArtifact(); return; }
    var key = artClipKey(run.clip.audio || run.clip.id);
    if (!ART.artRun || ART.artRun.run !== run || ART.artRun.vt !== !!_vtCache) {
      ART.artRun = { run: run, sched: artSchedule(key, run.clip), vt: !!_vtCache };
      ART.artRun.sched.slice(0, 2).forEach(function (x) { artPreload(x.a); });
    }
    var R = ART.artRun, t = syncClock(performance.now()), cur = null, ci = -1;
    R.sched.forEach(function (it, i) {
      var dur = num(it.a.duration_s != null ? it.a.duration_s : it.a.duration) || 6;
      var nxt = R.sched[i + 1] ? R.sched[i + 1].t : Infinity;
      var end = Math.min(it.t + dur, nxt - 0.12);
      if (t >= it.t && t < end) { cur = it; ci = i; cur.end = end; }
    });
    if (cur) {
      artPlaceCard(false);
      if (!ART.artShown || ART.artShown.a !== cur.a) { showArtifact(cur.a, cur.end); R.sched.slice(ci + 1, ci + 3).forEach(function (x) { artPreload(x.a); }); }
    } else if (ART.artShown) hideArtifact();
  }
  function showArtifact(a, endT) {
    var el = $("#artifactCard"); if (!el) return;
    var img = artImgSrc(a);
    var title = a.object_title || a.title || a.name || "";
    var h = "<div class='art-frame'><img alt='" + esc(title) + "' src='" + esc(img) + "'></div>";
    h += "<div class='art-cap'><div class='art-title'>" + esc(title || a.caption || "") + "</div>";
    var meta = [a.museum_or_location || a.museum, a.date_made || a.date].filter(Boolean).map(esc).join(" · ");
    if (meta) h += "<div class='art-meta'>" + meta + "</div>";
    var trad = a.traditionally_identified === true;
    var note = a.caption_note || a.note;
    if (note) h += "<div class='art-note" + (trad ? " trad" : "") + "'>" + esc(note) + "</div>";
    var cr = [a.author ? "Photo: " + a.author : a.credit, a.license].filter(Boolean).map(esc).join(" · ");
    if (cr) h += "<div class='art-credit'>" + cr + "</div>";
    h += "</div>";
    el.innerHTML = h;
    el.classList.remove("wide", "tall", "on");
    var im = el.querySelector("img");
    var layout = function () { var r = im.naturalWidth / Math.max(1, im.naturalHeight); el.classList.toggle("wide", r >= 2.4); el.classList.toggle("tall", r < 0.8); void el.offsetWidth; el.classList.add("on"); };
    if (im) { im.onerror = function () { el.classList.remove("on"); }; if (im.complete && im.naturalWidth) layout(); else im.onload = layout; }
    ART.artShown = { a: a, end: endT };
  }
  function hideArtifact() { var el = $("#artifactCard"); if (el) el.classList.remove("on"); ART.artShown = null; }

  /* ---------- credits panel ---------- */
  function mdToHtml(md) {
    var out = [], lines = String(md || "").split(/\r?\n/), inTable = false, inList = false;
    var inline = function (s) { return esc(s).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>").replace(/\*([^*]+)\*/g, "<i>$1</i>").replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (m, t, u) { return "<a href='" + u.replace(/'/g, "%27") + "' target='_blank' rel='noopener'>" + t + "</a>"; }); };
    var close = function () { if (inTable) { out.push("</tbody></table></div>"); inTable = false; } if (inList) { out.push("</ul>"); inList = false; } };
    lines.forEach(function (l) {
      if (/^\s*\|/.test(l)) {
        if (/^\s*\|[\s:|-]+\|\s*$/.test(l)) return;
        var cells = l.trim().replace(/^\||\|$/g, "").split("|").map(function (c) { return inline(c.trim()); });
        if (!inTable) { close(); out.push("<div class='cr-table'><table><thead><tr>" + cells.map(function (c) { return "<th>" + c + "</th>"; }).join("") + "</tr></thead><tbody>"); inTable = true; }
        else out.push("<tr>" + cells.map(function (c) { return "<td>" + c + "</td>"; }).join("") + "</tr>");
        return;
      }
      var m = l.match(/^(#{1,4})\s+(.*)/);
      if (m) { close(); out.push("<h" + (m[1].length + 1) + ">" + inline(m[2]) + "</h" + (m[1].length + 1) + ">"); return; }
      var li = l.match(/^\s*[-*]\s+(.*)/);
      if (li) { if (inTable) close(); if (!inList) { out.push("<ul>"); inList = true; } out.push("<li>" + inline(li[1]) + "</li>"); return; }
      if (!l.trim()) { close(); return; }
      if (inTable || inList) close();
      out.push("<p>" + inline(l) + "</p>");
    });
    close();
    return out.join("");
  }
  async function openCredits() {
    var panel = $("#creditsPanel"), body = $("#creditsBody"); if (!panel || !body) return;
    if (AP.on && !AP.paused) apPause("credits");
    panel.classList.add("on");
    body.innerHTML = "<p>Loading credits…</p>";
    var files = ["artifacts/CREDITS.md"].concat((ART.creditFiles || []).filter(function (f) { return !/^artifacts\/CREDITS\.md$/.test(normalizeCred(f)); }).map(normalizeCred)).concat(["music/CREDITS.md"]);
    files = files.filter(function (f, i) { return f && files.indexOf(f) === i; });
    var html = "<h2>Credits</h2><p class='cr-lead'>Artifact photographs are shown under the licences listed (CC BY / CC BY-SA require attribution). Music beds and sources are listed below.</p>";
    var gotMain = false;
    for (var i = 0; i < files.length; i++) {
      try { var r = await fetch(files[i]); if (r.ok && i === 0) gotMain = true; if (r.ok) html += "<section class='cr-sec'>" + mdToHtml(await r.text()) + "<div class='cr-file'><a href='" + esc(files[i]) + "' target='_blank' rel='noopener'>" + esc(files[i]) + "</a></div></section>"; } catch (e) {}
    }
    (ART.creditInline || []).forEach(function (c) { if (c.mode === "main" && gotMain) return; html += "<section class='cr-sec'>" + mdToHtml(c.md) + "</section>"; });
    body.innerHTML = html; body.scrollTop = 0;
  }
  function normalizeCred(f) { f = String(f || "").replace(/^\.?\/+/, "").replace(/^app\//, ""); return f; }
  function closeCredits() { var p = $("#creditsPanel"); if (p) p.classList.remove("on"); }

  /* ---------- smooth territory morph + draw hook + API ---------- */
  var _regionsAtV8 = regionsAt;
  regionsAt = function (year) {
    if (!artMapOn()) return _regionsAtV8(year);
    var y = (state.syncYear != null && isFinite(state.syncYear)) ? state.syncYear : year;
    var shown = artTerrYear(y), sy = state.syncYear;
    state.syncYear = null;
    try { return _regionsAtV8(shown); } finally { state.syncYear = sy; }
  };
  var _drawV8 = draw;
  draw = function () { _drawV8(); try { artFrame(); artTickArtifacts(); } catch (e) { if (!ART.drawErr) { ART.drawErr = 1; console.error(e); } } };
  var _getOptionsV8 = getOptions;
  getOptions = function () { var o = _getOptionsV8(); o.autoplay = !!AP.opt; return o; };
  var _setOptionsV8 = setOptions;
  setOptions = function (o) { if (o && o.autoplay != null) { AP.opt = !!o.autoplay; if (!AP.opt && AP.on) { AP.on = false; setHud(true); } } return _setOptionsV8(o); };

  var _initV8 = init;
  init = async function () {
    apWireAudio();
    ART.pois = BUILTIN_POIS.map(builtinToPOI);
    var q0 = parseQuery(); if (q0.classic === "1") ART.off = true; else document.body.classList.add("v8map");
    await _initV8();
    await loadArtData();
    artLoadTimings();
    var b = $("#btnAuto"); if (b) b.addEventListener("click", function () { if (AP.on && !AP.paused) apPause("button"); else apResume(); });
    var r = $("#apResume"); if (r) r.addEventListener("click", function (e) { e.stopPropagation(); apResume(); });
    var pc = $("#poiClose"); if (pc) pc.addEventListener("click", function () { closePOI(false); });
    var pr = $("#poiResume"); if (pr) pr.addEventListener("click", function () { closePOI(false); });
    Array.prototype.forEach.call(document.querySelectorAll(".btn-credits"), function (x) { x.addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); openCredits(); }); });
    var cc = $("#creditsClose"); if (cc) cc.addEventListener("click", closeCredits);
    var q = parseQuery();
    if (q.fast) AP.fast = clamp(parseFloat(q.fast) || 8, 1, 16);
    if (q.autoplay === "0") AP.opt = false;
    setHud(true);
    setInterval(apLoop, AP.fast ? 100 : 250);
    if (q.autoplay === "1" && !state.titleActive) apStart(q.stop != null ? +q.stop : null);
    Object.assign(window.RomeAtlas, {
      loadPOI: loadPOI, loadMapStyle: loadMapStyle, loadArtifacts: loadArtifacts,
      openPOI: function (id) { var p = ART.pois.find(function (x) { return x.id === id; }); if (p) openPOI(p); return !!p; },
      closePOI: function () { closePOI(false); }, openCredits: openCredits,
      pauseAutoplay: function () { apPause("api"); }, resumeAutoplay: apResume, startAutoplay: apStart,
      autoplayState: function () { return { on: AP.on, paused: AP.paused, stopIndex: state.stopIndex, stops: apStopsList().length, keys: apStopsList().map(function (x) { return x.key || x.year; }), hud: AP.hudOn, blocked: AP.blocked, year: state.year, title: !!state.titleActive, epilogue: apEpilogue(), poi: !!ART.poiOpen, log: AP.log.slice(-300) }; },
      artState: function () { return { pois: ART.pois.length, source: ART.poiSource, mix: ART.mix, hits: (ART.hits || []).map(function (h) { return { id: h.p.id, x: h.x | 0, y: h.y | 0 }; }), artifacts: ART.artifacts.length, shown: ART.artShown && ART.artShown.a.id }; },
      getState: function () { return state; },
      formatYear: formatYear,
      yearToIndex: yearToIndex,
      indexToYear: indexToYear,
      setYear: setYear,
      openBattle: function (id) { openBattleOffer(findBattle(id), true); },
      finishTitle: function () { finishTitle(true); },
      play: play,
      pause: pause,
      pois: function () { return ART.pois || []; },
      manifest: function () { return state.narrationManifest || null; },
      voiceTimings: function () { return state.voiceTimings || null; },
      stops: function () { return state.stops || []; }
    });
    document.documentElement.dataset.engine = "1";
    window.dispatchEvent(new Event("roma-atlas-ready"));
  };
  function poiEraOrder() { return ART.eraIds || (state.narrative.eras || []).map(function (e) { return e.id; }); }
  /* Artifact plates are reconciled from the narration clock every frame: correct after pauses, seeks and replays. */
  /* keep the plate off the map focus: score POI hits (weighted by importance) and sync pins under each side, switch with hysteresis */
  function artPlaceCard(force) {
    var el = $("#artifactCard"); if (!el || el.classList.contains("wide") || window.innerWidth <= 640) { if (el) el.classList.remove("left"); return; }
    var now = performance.now(); if (!force && ART.placeT && now - ART.placeT < 450) return; ART.placeT = now;
    var r = el.getBoundingClientRect(), W = window.innerWidth, rw = r.width + 30, top = r.top - 20, bot = r.bottom + 20;
    var sides = { right: [W - 34 - rw, W], left: [0, 34 + rw] }, sc = { right: 0, left: 0 };
    var pts = (ART.hits || []).map(function (h) { return [h.x, h.y, h.p.imp === 3 ? 9 : h.p.imp === 2 ? 3 : 1]; });
    try { (state.syncPins || []).forEach(function (pn) { var q = toScreen(pn.lon, pn.lat); pts.push([q[0], q[1], 12]); }); } catch (e) {}
    pts.forEach(function (p) { ["right", "left"].forEach(function (k) { if (p[0] >= sides[k][0] && p[0] <= sides[k][1] && p[1] >= top && p[1] <= bot) sc[k] += p[2]; }); });
    var isLeft = el.classList.contains("left"), cur = isLeft ? sc.left : sc.right, oth = isLeft ? sc.right : sc.left;
    if (oth + 4 < cur) el.classList.toggle("left", !isLeft);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();



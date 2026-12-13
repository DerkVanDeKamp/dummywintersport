// Skinetwerk voor de routeplanner op de berg.
// Stap 1 (alleen met --fetch, draait via .github/workflows/ski-network.yml):
//   liften, pistes en hutten uit OpenStreetMap (Overpass) en de hoogte van alle knooppunten
//   (Open-Meteo elevation) ophalen en bewaren in data/ski-osm.json.
// Stap 2 (altijd): daar een klein netwerk van maken in data/ski-network.json,
//   dat de app inleest: knooppunten, liften omhoog, pistes omlaag, en de koppeling met Intermaps.
//
// Draaien: node scripts/ski-network.mjs [--fetch]

import { readFile, writeFile } from "node:fs/promises";

const RAW = new URL("../data/ski-osm.json", import.meta.url);
const OUT = new URL("../data/ski-network.json", import.meta.url);
const LINKS = new URL("./ski-links.json", import.meta.url);

// Penken, Horberg, Rastkogel, Eggalm, Finkenberg en Ahorn
const BBOX = "47.13,11.72,47.22,11.90";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function overpass(query) {
  const hosts = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter", "https://maps.mail.ru/osm/tools/overpass/api/interpreter"];
  for (let attempt = 0; attempt < 8; attempt++) {
    const url = hosts[attempt % hosts.length];
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "wintersport-app/1.0 (github.com/DerkVanDeKamp/Wintersport)" },
        body: "data=" + encodeURIComponent(query),
      });
      const text = await res.text();
      if (res.ok && text.trim().startsWith("{")) return JSON.parse(text);
      console.log(`Overpass ${url} gaf ${res.status}, opnieuw proberen`);
    } catch (e) {
      console.log(`Overpass ${url} fout: ${e.message}`);
    }
    await sleep(5000 * (attempt + 1));
  }
  throw new Error("Overpass niet bereikbaar");
}

async function elevations(points) {
  const out = [];
  for (let i = 0; i < points.length; i += 100) {
    const chunk = points.slice(i, i + 100);
    const url = `https://api.open-meteo.com/v1/elevation?latitude=${chunk.map((p) => p.lat.toFixed(6)).join(",")}&longitude=${chunk.map((p) => p.lon.toFixed(6)).join(",")}`;
    for (let attempt = 0; ; attempt++) {
      try {
        const res = await fetch(url);
        if (res.ok) {
          out.push(...(await res.json()).elevation);
          break;
        }
        console.log(`Hoogte: HTTP ${res.status}, opnieuw proberen`);
      } catch (e) {
        console.log(`Hoogte: ${e.message}, opnieuw proberen`);
      }
      if (attempt > 6) throw new Error("Open-Meteo elevation niet bereikbaar");
      await sleep(5000 * (attempt + 1));
    }
    await sleep(300);
  }
  return out;
}

async function fetchRaw() {
  const q = `[out:json][timeout:120];
(
  way["aerialway"](${BBOX});
  way["piste:type"="downhill"](${BBOX});
  node["amenity"~"restaurant|cafe|bar|pub|fast_food"](${BBOX});
  way["amenity"~"restaurant|cafe|bar|pub|fast_food"](${BBOX});
  node["tourism"="alpine_hut"](${BBOX});
  way["tourism"="alpine_hut"](${BBOX});
);
out body geom;`;
  const data = await overpass(q);
  const ways = data.elements.filter((e) => e.type === "way" && e.geometry && (e.tags?.aerialway || e.tags?.["piste:type"]));
  // Hoogte van elk knooppunt van liften en pistes
  const seen = new Map();
  for (const w of ways) w.nodes.forEach((id, i) => seen.set(id, w.geometry[i]));
  const ids = [...seen.keys()];
  const ele = await elevations(ids.map((id) => seen.get(id)));
  const nodeEle = Object.fromEntries(ids.map((id, i) => [id, Math.round(ele[i])]));
  const huts = data.elements
    .filter((e) => (e.tags?.amenity || e.tags?.tourism) && e.tags?.name && !e.tags?.aerialway)
    .map((e) => {
      const p = e.type === "node" ? { lat: e.lat, lon: e.lon } : centroid(e.geometry || []);
      return { id: `${e.type[0]}${e.id}`, name: e.tags.name, lat: p.lat, lon: p.lon };
    })
    .filter((h) => h.lat);
  const raw = {
    fetched: new Date().toISOString(),
    source: "© OpenStreetMap-bijdragers (ODbL), hoogte: Open-Meteo / Copernicus DEM",
    ways: ways.map((w) => ({ id: w.id, tags: w.tags, nodes: w.nodes, geometry: w.geometry.map((p) => [round6(p.lat), round6(p.lon)]) })),
    nodeEle,
    huts,
  };
  await writeFile(RAW, JSON.stringify(raw));
  console.log(`Opgehaald: ${ways.length} lijnen, ${ids.length} knooppunten, ${huts.length} hutten`);
}

const round6 = (v) => Math.round(v * 1e6) / 1e6;
function centroid(g) {
  if (!g.length) return {};
  return { lat: g.reduce((s, p) => s + p.lat, 0) / g.length, lon: g.reduce((s, p) => s + p.lon, 0) / g.length };
}

if (process.argv.includes("--fetch")) await fetchRaw();

// ---------------- Stap 2: netwerk bouwen ----------------

const raw = JSON.parse(await readFile(RAW, "utf8"));
const links = JSON.parse(await readFile(LINKS, "utf8").catch(() => "{}"));
const dist = (a, b) => Math.hypot((a[1] - b[1]) * 75500, (a[0] - b[0]) * 111200); // meter, op 47° NB

const SKIP_LIFT = new Set(["pylon", "station", "goods", "zip_line", "magic_carpet", "explosive"]);
const lifts = raw.ways.filter((w) => w.tags.aerialway && !SKIP_LIFT.has(w.tags.aerialway) && w.tags.access !== "private");
const pistes = raw.ways.filter((w) => w.tags["piste:type"] === "downhill" && w.tags.area !== "yes" && w.geometry.length > 1);

// Knooppunten: OSM-node-id's. Pistes die een knooppunt delen sluiten op elkaar aan.
const nodes = new Map(); // osmId -> {id, p, ele}
const pos = new Map();
for (const w of [...lifts, ...pistes]) w.nodes.forEach((id, i) => pos.set(id, w.geometry[i]));
const node = (osmId) => {
  if (!nodes.has(osmId)) nodes.set(osmId, { osm: osmId, p: pos.get(osmId), ele: raw.nodeEle[osmId] ?? null });
  return nodes.get(osmId);
};

// Hoe vaak komt een knooppunt voor in pistes? >1 = kruising/aansluiting
const useCount = new Map();
for (const w of pistes) for (const id of new Set(w.nodes)) useCount.set(id, (useCount.get(id) || 0) + 1);

const difficultyOf = (t) => {
  const d = t["piste:difficulty"];
  if (t["piste:grooming"] === "backcountry" || d === "freeride" || d === "extreme") return "ski_route";
  if (d === "novice" || d === "easy") return "easy";
  if (d === "intermediate") return "intermediate";
  if (d === "advanced" || d === "expert") return "difficult";
  return "easy";
};
const pisteRef = (t) => {
  const s = `${t["piste:ref"] || t.ref || ""} ${t["piste:name"] || t.name || ""}`.trim();
  const m = s.match(/^(\d+[a-z]?)\b/i);
  return m ? m[1].toLowerCase() : null;
};
const pisteName = (t) => (t["piste:name"] || t.name || "").replace(/^\d+[a-z]?\s*/i, "").trim();

const edges = [];
const keyNodes = new Set(); // knooppunten die in het netwerk blijven

// Liften: van dalstation (eerste punt) naar bergstation (laatste punt). OSM tekent liften bergop;
// als de hoogte het tegendeel zegt, draaien we hem om.
for (const w of lifts) {
  let a = w.nodes[0], b = w.nodes[w.nodes.length - 1];
  const ea = raw.nodeEle[a], eb = raw.nodeEle[b];
  if (ea != null && eb != null && ea > eb + 20) [a, b] = [b, a];
  let len = 0;
  for (let i = 1; i < w.geometry.length; i++) len += dist(w.geometry[i - 1], w.geometry[i]);
  keyNodes.add(a); keyNodes.add(b);
  node(a); node(b);
  edges.push({ kind: "lift", from: a, to: b, osm: w.id, name: w.tags.name || null, type: w.tags.aerialway, len: Math.round(len) });
}

// Aansluitingen die in OSM net niet op elkaar getekend zijn.
// - bergstation van een lift -> elk pistepunt binnen 120 m (uitstappen en wegskiën)
// - pistepunt binnen 120 m -> dalstation van een lift (aanschuiven)
// - los pisteuiteinde -> dichtstbijzijnde pistepunt binnen 40 m (gat in de kaart)
const pistePoints = []; // [osmId, p, wayId, ele]
for (const w of pistes) w.nodes.forEach((id, i) => pistePoints.push([id, w.geometry[i], w.id, raw.nodeEle[id]]));
function nearPiste(p, max, exceptWay) {
  // per pisteway het dichtstbijzijnde punt
  const best = new Map();
  for (const [id, q, way] of pistePoints) {
    if (way === exceptWay) continue;
    const d = dist(p, q);
    if (d <= max && (!best.has(way) || best.get(way).d > d)) best.set(way, { id, d });
  }
  return [...best.values()];
}
const linkEdge = (from, to, d, why) => {
  node(from); node(to); keyNodes.add(from); keyNodes.add(to);
  edges.push({ kind: "walk", from, to, len: Math.round(d), why });
};
for (const e of edges.filter((x) => x.kind === "lift")) {
  const top = pos.get(e.to), bottom = pos.get(e.from);
  const exits = nearPiste(top, 120);
  for (const n of exits) linkEdge(e.to, n.id, n.d, "uitstap");
  // Geen piste bij het bergstation getekend (bijvoorbeeld Eggalm Nord): dan naar de dichtstbijzijnde
  // lagere piste binnen 600 m, als verbindingsstuk.
  if (!exits.length) {
    const et = raw.nodeEle[e.to];
    const lower = nearPiste(top, 600).filter((n) => et == null || (raw.nodeEle[n.id] ?? 0) < et).sort((a, b) => a.d - b.d);
    if (lower[0]) {
      const n = lower[0];
      node(n.id); keyNodes.add(n.id);
      edges.push({ kind: "piste", from: e.to, to: n.id, ref: null, name: null, diff: "easy", len: Math.round(n.d), drop: (et ?? 0) - (raw.nodeEle[n.id] ?? 0) });
    }
  }
  for (const n of nearPiste(bottom, 120)) {
    // alleen aanschuiven vanaf een punt dat niet veel lager ligt dan het dalstation
    const en = raw.nodeEle[n.id], eb = raw.nodeEle[e.from];
    if (en == null || eb == null || en > eb - 25) linkEdge(n.id, e.from, n.d, "instap");
  }
}
// Lift naar lift (bergstation naast dalstation, of twee dalstations naast elkaar)
const liftEdges = edges.filter((x) => x.kind === "lift");
for (const a of liftEdges)
  for (const b of liftEdges) {
    if (a === b) continue;
    const d1 = dist(pos.get(a.to), pos.get(b.from));
    if (d1 < 200) linkEdge(a.to, b.from, d1, "overstap");
    const d2 = dist(pos.get(a.from), pos.get(b.from));
    if (d2 < 120 && a.from !== b.from) linkEdge(a.from, b.from, d2, "overstap");
  }
// Losse pisteuiteinden: verbinden met een piste binnen 40 m (gat in de kaart)
for (const w of pistes) {
  for (const id of [w.nodes[0], w.nodes[w.nodes.length - 1]]) {
    if ((useCount.get(id) || 0) > 1) continue;
    for (const n of nearPiste(pos.get(id), 40, w.id)) {
      const ea = raw.nodeEle[id], eb = raw.nodeEle[n.id];
      const flat = ea == null || eb == null || Math.abs(ea - eb) <= 10;
      if (flat || eb < ea) linkEdge(id, n.id, n.d, "gat");
      if (flat || ea < eb) linkEdge(n.id, id, n.d, "gat");
    }
  }
}

// Hutten: koppelen aan het dichtstbijzijnde pistepunt (binnen 150 m), voor "naar" en "van".
const huts = [];
for (const h of raw.huts) {
  const p = [h.lat, h.lon];
  let best = null;
  for (const [id, q] of pistePoints) {
    const d = dist(p, q);
    if (d <= 150 && (!best || d < best.d)) best = { id, d };
  }
  // Alleen hutten op de berg (niet de cafés in het dorp onderaan een dalafdaling)
  if (best && (raw.nodeEle[best.id] ?? 0) >= 1350 && !huts.some((x) => x.name === h.name)) {
    keyNodes.add(best.id); node(best.id);
    huts.push({ name: h.name, node: best.id });
  }
}

// Pistes: opknippen bij elke kruising en bij elk punt waar een lift, hut of verbinding op aansluit, richting bergaf volgens de hoogte.
for (const w of pistes) {
  const cuts = [0];
  for (let i = 1; i < w.nodes.length - 1; i++) if (useCount.get(w.nodes[i]) > 1 || keyNodes.has(w.nodes[i])) cuts.push(i);
  cuts.push(w.nodes.length - 1);
  const e0 = raw.nodeEle[w.nodes[0]], e1 = raw.nodeEle[w.nodes[w.nodes.length - 1]];
  // Richting: OSM tekent pistes bergaf; dat volgen we, behalve als de hoogte duidelijk het
  // tegendeel zegt (> 30 m bergop). Bijna vlak (< 15 m verschil): beide kanten op (verbindingsweg).
  // De hoogtekaart is grof (90 m), dus kleine verschillen zeggen weinig.
  const drop = e0 == null || e1 == null ? 0 : e0 - e1;
  const forward = drop > -30;
  const both = Math.abs(drop) < 15 || w.tags.oneway === "no";
  for (let c = 1; c < cuts.length; c++) {
    const i0 = cuts[c - 1], i1 = cuts[c];
    let len = 0;
    for (let i = i0 + 1; i <= i1; i++) len += dist(w.geometry[i - 1], w.geometry[i]);
    const a = w.nodes[i0], b = w.nodes[i1];
    node(a); node(b); keyNodes.add(a); keyNodes.add(b);
    const base = { kind: "piste", osm: w.id, ref: pisteRef(w.tags), name: pisteName(w.tags) || null, diff: difficultyOf(w.tags), len: Math.round(len),
      geo: w.geometry.slice(i0, i1 + 1) };
    if (both || forward) edges.push({ ...base, from: a, to: b, drop: (raw.nodeEle[a] ?? 0) - (raw.nodeEle[b] ?? 0) });
    if (both || !forward) edges.push({ ...base, from: b, to: a, geo: [...base.geo].reverse(), drop: (raw.nodeEle[b] ?? 0) - (raw.nodeEle[a] ?? 0) });
  }
}

// Intermaps-koppeling: liften via ski-links.json (OSM-id -> Intermaps-id), pistes via het nummer.
const liftLinks = links.lifts || {};
const unlinked = [];
for (const e of edges.filter((x) => x.kind === "lift")) {
  const l = liftLinks[e.osm];
  if (l === undefined) unlinked.push(`${e.osm} ${e.name} (${e.type})`);
  if (l && l.im) e.im = l.im;
  if (l && l.name) e.name = l.name;
  if (l && l.skip) e.skip = true;
}

// Compacte uitvoer: knooppunten nummeren
const used = [...new Set(edges.flatMap((e) => [e.from, e.to]))];
const idx = new Map(used.map((id, i) => [id, i]));
const out = {
  generated: new Date().toISOString().slice(0, 10),
  osmFetched: raw.fetched,
  source: raw.source,
  nodes: used.map((id) => { const n = nodes.get(id); return [round6(n.p[0]), round6(n.p[1]), n.ele]; }),
  edges: edges
    .filter((e) => !e.skip)
    .map((e) => {
      const o = { k: e.kind[0], a: idx.get(e.from), b: idx.get(e.to), m: e.len };
      if (e.kind === "lift") Object.assign(o, { n: e.name, t: e.type, im: e.im || null });
      if (e.kind === "piste") Object.assign(o, { r: e.ref, n: e.name, d: e.diff });
      return o;
    }),
  huts: huts.map((h) => ({ n: h.name, at: idx.get(h.node) })).filter((h) => h.at != null).sort((a, b) => a.n.localeCompare(b.n, "de")),
};
await writeFile(OUT, JSON.stringify(out));
console.log(`Netwerk: ${out.nodes.length} punten, ${out.edges.length} verbindingen (${lifts.length} liften, ${pistes.length} pistes), ${out.huts.length} hutten`);
if (unlinked.length) console.log(`Liften zonder Intermaps-koppeling:\n  ${unlinked.join("\n  ")}`);

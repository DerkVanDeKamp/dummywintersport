// Dagelijks sneeuwarchief: bewaart elke ochtend
// 1) wat er in de afgelopen 24 uur (tot 07:00) echt gevallen is op de meetstations, en
// 2) wat elk sneeuwmodel nu verwacht voor de komende 7 dagen.
// Zo kunnen we later zelf narekenen welk model het best voorspelt, ook voor 2 tot 7 dagen vooruit.
// Draait via .github/workflows/snow-archive.yml. Instellingen komen uit config.js (één bron).

import { mkdir, readFile, writeFile } from "node:fs/promises";
import vm from "node:vm";

const TZ = "Europe/Vienna";
const ARCHIVE = new URL("../data/snow-archive.json", import.meta.url);

const ctx = { window: {} };
vm.runInNewContext(await readFile(new URL("../config.js", import.meta.url), "utf8"), ctx);
const cfg = ctx.window.WINTERSPORT_CONFIG;

const dateInVienna = (offset = 0) => new Date(Date.now() + offset * 86400000).toLocaleDateString("en-CA", { timeZone: TZ });
const addDays = (iso, n) => new Date(new Date(iso + "T12:00:00Z").getTime() + n * 86400000).toISOString().slice(0, 10);
const round1 = (v) => Math.round(v * 10) / 10;

function viennaHourToUtc(iso, hour) {
  const guess = new Date(`${iso}T${String(hour).padStart(2, "0")}:00:00Z`);
  const local = Number(guess.toLocaleString("en-GB", { timeZone: TZ, hour: "2-digit", hourCycle: "h23" }));
  return new Date(guess.getTime() - (local - hour) * 3600000);
}

const stationsUrl = (d) =>
  `https://static.avalanche.report/weather_stations/${d.toISOString().slice(0, 10)}_${String(d.getUTCHours()).padStart(2, "0")}-00_stations.geojson`;

async function getJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} voor ${url}`);
  return res.json();
}

const median = (vals) => {
  const v = [...vals].sort((a, b) => a - b);
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
};

async function measured(iso) {
  const at7 = viennaHourToUtc(iso, 7);
  for (const shift of [0, 1, -1, 2]) {
    let data;
    try {
      data = await getJson(stationsUrl(new Date(at7.getTime() + shift * 3600000)));
    } catch (_) {
      continue;
    }
    const stations = {};
    for (const f of data.features || []) {
      const p = f.properties || {};
      if (cfg.scoreStations.includes(p.name)) stations[p.name] = { hsd24: p.HSD24 ?? null, hs: p.HS ?? null };
    }
    const vals = Object.values(stations).filter((s) => typeof s.hsd24 === "number").map((s) => Math.max(0, s.hsd24));
    return { median: vals.length >= 2 ? round1(median(vals)) : null, stations, file: stationsUrl(new Date(at7.getTime() + shift * 3600000)) };
  }
  return null;
}

// Som per venster van 24 uur dat eindigt om 07:00 op die dag.
function windows(times, values) {
  const out = {};
  const count = {};
  times.forEach((t, i) => {
    if (values[i] == null) return;
    const day = t.slice(0, 10), hour = Number(t.slice(11, 13));
    const end = hour <= 7 ? day : addDays(day, 1);
    out[end] = (out[end] || 0) + values[i];
    count[end] = (count[end] || 0) + 1;
  });
  return Object.fromEntries(Object.entries(out).filter(([d]) => count[d] >= 20).map(([d, v]) => [d, round1(v)]));
}

async function forecasts(today) {
  const { lat, lon, elevation } = cfg.places.mountain;
  const params = new URLSearchParams({
    latitude: lat, longitude: lon, elevation, timezone: TZ,
    hourly: "snowfall",
    models: cfg.scoreModels.map((m) => m.model).join(","),
    forecast_days: 8,
  });
  const data = await getJson(`https://api.open-meteo.com/v1/forecast?${params}`);
  const out = {};
  for (const m of cfg.scoreModels) {
    const vals = data.hourly[`snowfall_${m.model}`] || [];
    const w = windows(data.hourly.time, vals);
    out[m.key] = Object.fromEntries(Object.entries(w).filter(([d]) => d > today && d <= addDays(today, 7)));
  }
  return out;
}

const today = dateInVienna(0);
let archive;
try {
  archive = JSON.parse(await readFile(ARCHIVE, "utf8"));
} catch (_) {
  archive = {
    about: "Sneeuwarchief Mayrhofen. Per datum: measured = gemeten nieuwe sneeuw (cm) in de 24 uur tot 07:00 (mediaan van de stations, negatief telt als 0); forecasts = wat elk model die ochtend verwachtte per venster van 24 uur tot 07:00 op de genoemde dag, voor de Penken (2000 m).",
    models: {},
    days: {},
  };
}
archive.models = Object.fromEntries(cfg.scoreModels.map((m) => [m.key, `${m.name} (${m.model})`]));
archive.stations = cfg.scoreStations;

const entry = archive.days[today] || {};
// Reserve-runs (zie workflow) doen niets als vandaag al compleet is; handmatig draaien met FORCE=1 overschrijft.
if (entry.measured?.median != null && entry.forecasts && process.env.FORCE !== "1") {
  console.log(`Vandaag (${today}) staat al in het archief, niets te doen.`);
  process.exit(0);
}
entry.measured = (await measured(today)) ?? entry.measured ?? null;
try {
  entry.forecasts = await forecasts(today);
} catch (e) {
  console.error("Verwachting ophalen mislukt:", e.message);
}
entry.savedAt = new Date().toISOString();
archive.days[today] = entry;
archive.days = Object.fromEntries(Object.entries(archive.days).sort(([a], [b]) => a.localeCompare(b)));

await mkdir(new URL(".", ARCHIVE), { recursive: true });
await writeFile(ARCHIVE, JSON.stringify(archive, null, 1) + "\n");
console.log(`Opgeslagen voor ${today}: gemeten ${entry.measured?.median ?? "n.b."} cm, modellen ${Object.keys(entry.forecasts || {}).join(", ")}`);
if (!entry.measured && !entry.forecasts) process.exit(1);

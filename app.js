(() => {
  const cfg = window.WINTERSPORT_CONFIG;
  const TZ = "Europe/Vienna";
  const $ = (id) => document.getElementById(id);

  // ---------- Helpers ----------

  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  async function getJson(url, options) {
    const res = await fetch(url, options);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  // Twee vakken die dezelfde bron gebruiken (zoals lawinegevaar en sneeuwtoestand) delen één ophaalactie.
  // Binnen een minuut krijgt de tweede vraag hetzelfde antwoord; de verversknop haalt altijd opnieuw op.
  function shareFetch(fn) {
    let last = null, at = 0;
    return (fresh) => {
      if (fresh || !last || Date.now() - at > 60000) {
        at = Date.now();
        last = fn(fresh);
        last.catch(() => { last = null; });
      }
      return last;
    };
  }

  // Tijd waarop de gegevens zijn opgehaald, voor de regel "opgehaald om" bij de verversknoppen.
  const fetchedAt = () => new Date().toLocaleTimeString("nl-NL", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });

  // Gedeelde regels voor elk vak, zodat ze overal hetzelfde zijn: "Opgehaald om …" bovenin,
  // en bij een fout een rode melding met een verwijzing naar de bronnen.
  const fetchedLine = (time = fetchedAt()) => `<p class="muted">Opgehaald om ${time}</p>`;
  const failed = (text) => `<p class="error">${text}</p><p class="muted">Zie de bronnen in de tab Links.</p>`;
  function fill(el, html) {
    el.className = "";
    el.innerHTML = html;
  }

  // Minuten sinds middernacht in Mayrhofen
  function viennaMinutes(date) {
    const [h, m] = date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: TZ }).split(":").map(Number);
    return h * 60 + m;
  }

  function dateInVienna(offsetDays = 0) {
    const d = new Date(Date.now() + offsetDays * 86400000);
    // en-CA geeft YYYY-MM-DD
    return d.toLocaleDateString("en-CA", { timeZone: TZ });
  }

  const weekday = (iso) => new Date(iso + "T12:00:00").toLocaleDateString("nl-NL", { weekday: "short" });

  const dayName = (iso) =>
    new Date(iso + "T12:00:00").toLocaleDateString("nl-NL", { weekday: "short", day: "numeric" });

  // WMO-weercodes naar icoon en tekst
  function weather(code) {
    const map = [
      [[0], "☀️", "Zonnig"],
      [[1], "🌤️", "Licht bewolkt"],
      [[2], "⛅", "Half bewolkt"],
      [[3], "☁️", "Bewolkt"],
      [[45, 48], "🌫️", "Mist"],
      [[51, 53, 55, 56, 57], "🌦️", "Motregen"],
      [[61, 63, 65, 66, 67, 80, 81, 82], "🌧️", "Regen"],
      [[71, 73, 75, 77, 85, 86], "🌨️", "Sneeuw"],
      [[95, 96, 99], "⛈️", "Onweer"],
    ];
    const hit = map.find(([codes]) => codes.includes(code));
    return hit ? { icon: hit[1], text: hit[2] } : { icon: "❔", text: "Onbekend" };
  }

  // ---------- Vandaag in één oogopslag ----------

  const summary = {};
  function setSummary(key, value) {
    summary[key] = value;
    renderSummary();
  }

  function renderSummary() {
    const chips = [];
    if (summary.weather) chips.push(`<div class="chip"><span class="chip-big">${summary.weather.icon} ${summary.weather.temp}°</span><span>Penken nu</span></div>`);
    if (summary.fresh != null) chips.push(`<div class="chip"><span class="chip-big">❄️ ${summary.fresh}</span><span>verse sneeuw vandaag</span></div>`);
    if (summary.lifts) chips.push(`<div class="chip"><span class="chip-big">🚡 ${summary.lifts.open}/${summary.lifts.total}</span><span>liften open</span></div>`);
    if (summary.wind) chips.push(`<div class="chip"><span class="chip-big">💨 ${summary.wind.gusts}</span><span>windvlagen km/u (model)</span></div>`);
    if (summary.avalanche) chips.push(`<div class="chip chip-aval level-${summary.avalanche.n}"><span class="chip-big">⚠️ ${summary.avalanche.n}</span><span>lawinegevaar, ${summary.avalanche.text.toLowerCase()}</span></div>`);
    const pl = playlistOfTheDay(summary.weather?.code);
    chips.push(`<a class="chip chip-playlist" href="${pl.url}" data-app="${pl.app}" target="_blank" rel="noopener">
        <span class="chip-big">${SPOTIFY_ICON} Playlist</span><span>van de dag: ${pl.label.toLowerCase()}</span></a>`);
    $("summary").innerHTML = chips.join("");
  }

  const SPOTIFY_ICON = `<svg class="spotify-icon" viewBox="0 0 24 24" aria-label="Spotify" role="img">
      <circle cx="12" cy="12" r="12" fill="#000"/>
      <g fill="none" stroke="#1db954" stroke-linecap="round">
        <path d="M5.8 9.2c4.1-1.3 8.6-1 12.4 1" stroke-width="2"/>
        <path d="M6.5 12.6c3.4-1 7-.7 10.2.9" stroke-width="1.7"/>
        <path d="M7.2 15.8c2.7-.7 5.4-.5 7.9.7" stroke-width="1.4"/>
      </g></svg>`;

  // Playlist van de dag: een Spotify-zoekopdracht op basis van weer en tijdstip.
  // Geen account of sleutel nodig; Spotify toont de best passende openbare playlists.
  function playlistOfTheDay(code) {
    const h = Math.floor(viennaMinutes(new Date()) / 60);
    const snow = [71, 73, 75, 77, 85, 86].includes(code);
    const rain = code >= 51 && code <= 67 || code >= 80 && code <= 82 || code >= 95;
    const sunny = code === 0 || code === 1;
    let label, q;
    if (h >= 23 || h < 6) [label, q] = ["Rustig de nacht in", "cozy winter night"];
    else if (h < 9) [label, q] = snow ? ["Ochtend met verse sneeuw", "snowy morning acoustic"] : ["Wakker worden voor de piste", "morning energy ski"];
    else if (h < 15) {
      if (snow) [label, q] = ["Powderdag", "powder day snowboard"];
      else if (rain) [label, q] = ["Regenachtige dag", "rainy day chill"];
      else if (sunny) [label, q] = ["Zon op de piste", "sunny ski day"];
      else [label, q] = ["Grijze skidag", "ski day indie"];
    } else if (h < 19) [label, q] = ["Après-ski", "apres ski hits"];
    else [label, q] = snow ? ["Sneeuwavond bij de kachel", "fireplace winter evening"] : ["Après-ski party", "apres ski party"];
    return {
      label,
      url: `https://open.spotify.com/search/${encodeURIComponent(q)}/playlists`,
      app: `spotify:search:${encodeURIComponent(q)}`,
    };
  }

  // Op een telefoon gooit de Spotify-app de zoekterm uit een open.spotify.com-link weg.
  // Daarom eerst de app direct openen op de zoekopdracht; lukt dat niet, dan de website.
  document.addEventListener("click", (e) => {
    const a = e.target.closest(".chip-playlist");
    if (!a || !/iPhone|iPad|iPod|Android/i.test(navigator.userAgent)) return;
    e.preventDefault();
    let left = false;
    const onHide = () => { left = true; };
    document.addEventListener("visibilitychange", onHide, { once: true });
    window.addEventListener("pagehide", onHide, { once: true });
    location.href = a.dataset.app;
    setTimeout(() => {
      document.removeEventListener("visibilitychange", onHide);
      if (!left && document.visibilityState === "visible") location.href = a.href;
    }, 1500);
  });

  // ---------- Weer (Open-Meteo) ----------

  function weatherUrl(p) {
    return forecastUrl(p, {
      current: "temperature_2m,apparent_temperature,weather_code,wind_speed_10m,wind_gusts_10m,wind_direction_10m",
      hourly: "snow_depth,freezing_level_height",
      daily: "weather_code,temperature_2m_max,temperature_2m_min,snowfall_sum,wind_speed_10m_max,sunshine_duration,sunrise,sunset",
    });
  }

  function forecastUrl(p, extra) {
    const params = new URLSearchParams({
      latitude: p.lat,
      longitude: p.lon,
      elevation: p.elevation,
      timezone: TZ,
      forecast_days: 7,
      ...extra,
    });
    return `https://api.open-meteo.com/v1/forecast?${params}`;
  }

  // Tweede sneeuwverwachting: het Europese ECMWF-model, los van het standaardmodel hierboven.
  const ecmwfUrl = (p) => forecastUrl(p, { models: "ecmwf_ifs", daily: "snowfall_sum" });
  // Derde: Météo-France (AROME 1,3 km voor ~2 dagen, daarna ARPEGE tot ~4 dagen).
  const meteoFranceUrl = (p) => forecastUrl(p, { models: "meteofrance_seamless", daily: "snowfall_sum" });

  function currentHourValue(data, key) {
    const hour = data.current.time.slice(0, 13); // YYYY-MM-DDTHH
    const i = data.hourly.time.findIndex((t) => t.startsWith(hour));
    return i >= 0 ? data.hourly[key][i] : null;
  }

  function renderPlace(place, data) {
    const c = data.current;
    const w = weather(c.weather_code);
    const snowDepth = currentHourValue(data, "snow_depth");
    const freezing = currentHourValue(data, "freezing_level_height");
    // Vaste rijen (ook als een waarde ontbreekt), zodat beide vakken regel voor regel gelijk lopen.
    return `
      <div class="place">
        <div class="place-name">${esc(place.name)}</div>
        <div class="muted">${place.elevation} m</div>
        <div><span class="icon">${w.icon}</span> <span class="temp">${Math.round(c.temperature_2m)}°</span></div>
        <div class="fact">${w.text}, voelt als ${Math.round(c.apparent_temperature)}°</div>
        <div class="fact">Wind ${Math.round(c.wind_speed_10m)} km/u, vlagen ${Math.round(c.wind_gusts_10m)}</div>
        <div class="fact">${snowDepth != null ? `Sneeuwdek (model) ${Math.round(snowDepth * 100)} cm` : ""}</div>
        <div class="fact">${freezing != null ? `Vriesgrens ${Math.round(freezing / 50) * 50} m` : ""}</div>
        <div class="fact">${data.daily?.sunrise?.[0] ? `🌅 Zon op ${data.daily.sunrise[0].slice(11, 16)} · onder ${data.daily.sunset[0].slice(11, 16)}` : ""}</div>
      </div>`;
  }

  // Kleur van groen (eens) naar rood (ver uiteen): grootste verschil tussen de modellen.
  // 0 cm verschil = groen, 10 cm of meer = rood.
  const DIFF_RED_CM = 10;
  const known = (vals) => vals.filter((v) => v != null);
  function spread(vals) {
    const k = known(vals);
    return k.length < 2 ? null : Math.max(...k) - Math.min(...k);
  }
  function agreementHue(vals) {
    const s = spread(vals);
    return s == null ? 60 : Math.round(120 * (1 - Math.min(s / DIFF_RED_CM, 1)));
  }
  function diffText(vals) {
    const s = spread(vals);
    if (s == null) return "?";
    return Math.round(s) === 0 ? "gelijk" : `tot ${Math.round(s)} cm verschil`;
  }
  function diffShort(vals) {
    const s = spread(vals);
    if (s == null) return "";
    return Math.round(s) === 0 ? "✓ eens" : `± ${Math.round(s)} cm`;
  }

  const snowText = (cm) => (cm == null ? "n.b." : cm >= 0.5 ? `${Math.round(cm)} cm` : "0 cm");

  // models: [{ key: "OM", name: "Open-Meteo", byDate: { "2026-12-12": cm, ... } }, ...]
  // Volgorde uit "Wie voorspelt het best?" (beste eerst). Zolang die er niet is: vaste volgorde.
  let scoreRank = null;
  let forecastAt = "";
  let lastForecast = null;
  // Skidag-cijfer van 1 tot 10 voor de berg. Basis 5, plus zon en verse sneeuw, min wind en extreme kou of dooi.
  // Bewust eenvoudig, zodat iedereen kan narekenen waarom een dag hoog of laag scoort.
  function skiScore(sunHours, freshCm, windMax, tempMax) {
    let s = 5;
    s += sunHours >= 6 ? 3 : sunHours >= 3 ? 2 : sunHours >= 1 ? 1 : 0;
    s += freshCm >= 5 ? 2 : freshCm >= 1 ? 1 : 0;
    s -= windMax >= 50 ? 3 : windMax >= 35 ? 2 : windMax >= 25 ? 1 : 0;
    if (tempMax < -12 || tempMax > 5) s -= 1;
    return Math.max(1, Math.min(10, s));
  }

  function renderForecast(valley, mountain, models) {
    lastForecast = [valley, mountain, models];
    if (scoreRank) {
      const pos = (m) => (scoreRank.includes(m.key) ? scoreRank.indexOf(m.key) : 99);
      models = [...models].sort((a, b) => pos(a) - pos(b));
    }
    const best = scoreRank && models.length > 1 && scoreRank[0] === models[0].key ? models[0].key : null;
    const d = mountain.daily;
    const cum = models.map(() => 0);
    const cumSeries = models.map(() => []);
    const multi = models.length > 1;
    const days = d.time
      .map((t, i) => {
        const vals = models.map((m) => (t in m.byDate ? m.byDate[t] : null));
        vals.forEach((v, k) => {
          cum[k] += v || 0;
          cumSeries[k].push(vals[k] == null ? null : cum[k]);
        });
        const w = weather(d.weather_code[i]);
        const sun = Math.round((d.sunshine_duration[i] || 0) / 3600);
        // Verse sneeuw voor het cijfer: wat er de dag ervoor en die dag valt (gemiddelde van de modellen).
        const avg = (k) => {
          const v = known(models.map((m) => m.byDate[d.time[k]]).filter((x) => x !== undefined));
          return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0;
        };
        const fresh = avg(i) + (i > 0 ? avg(i - 1) : 0);
        const score = skiScore(sun, fresh, d.wind_speed_10m_max[i] || 0, d.temperature_2m_max[i]);
        const rows = models
          .map((m, k) => `<div class="src${m.key === best ? " best" : ""}"${m.key === best ? ' title="Voorspelde de afgelopen dagen het best"' : ""}>${m.name}</div><div class="amt">${snowText(vals[k])}</div>`)
          .join("");
        const snowBox = multi
          ? `<div class="day-box day-snow" style="--hue:${agreementHue(vals)}" title="${diffText(vals)}">
                ${rows}
                <div class="alt-diff">${diffShort(vals)}</div>
              </div>`
          : `<div class="day-box day-snow day-snow-plain">${rows}</div>`;
        return `
            <div class="day-col">
              <div class="day-name">${dayName(t)}</div>
              <div class="day-box day-weather">
                <div class="icon" title="${w.text}">${w.icon}</div>
                <div class="temps">${Math.round(d.temperature_2m_min[i])}° / ${Math.round(d.temperature_2m_max[i])}°</div>
                <div class="muted">☀️ ${sun} u</div>
                <div class="ski-score" style="--score:${score}" title="Skidag-cijfer: zon, verse sneeuw, wind en temperatuur">⛷️ ${score}</div>
              </div>
              ${snowBox}
            </div>`;
      })
      .join("");
    const valleyMax = valley.daily.temperature_2m_max.map(Math.round);
    const names = models.map((m) => m.name);
    const list = names.length > 1 ? names.slice(0, -1).join(", ") + " en " + names[names.length - 1] : names[0];
    const keys = models.map((m) => `${m.key} = ${m.name}`).join(", ");
    return `
      <p class="muted">Op de Penken (${mountain.elevation ?? cfg.places.mountain.elevation} m). In het dorp is het overdag ${Math.min(...valleyMax)}° tot ${Math.max(...valleyMax)}°.</p>
      <div class="days-scroll" style="--day-w:${DAY_W}px;--day-gap:${DAY_GAP}px">
        <div class="days">${days}</div>
        ${cumChart(d.time, models, cumSeries)}
      </div>
      <p class="muted legend">${multi ? `Gekleurd kader: verse sneeuw per dag volgens ${list}. ${best ? "Bovenaan en dikgedrukt: het model dat de afgelopen dagen het best voorspelde. " : ""}Groen = de modellen zijn het eens, rood = 10 cm of meer verschil, dus onzeker. Grafiek: verse sneeuw opgeteld vanaf vandaag, per model. ⛷️ = skidag-cijfer van 1 tot 10: hoger bij zon en verse sneeuw (die dag en de dag ervoor), lager bij harde wind, strenge kou of dooi.${models.some((m) => m.key === "MF") ? " Météo-France rekent ongeveer 4 dagen vooruit, daarna staat er n.b. (niet beschikbaar)." : ""}` : ""}</p>`;
  }

  // ---------- Grafiek: opgetelde sneeuw per model ----------
  // Vaste kleur per model (kleur hoort bij het model, niet bij de plek in de ranglijst).
  const MODEL_COLOR = { IC: "var(--series-1)", EC: "var(--series-2)", MF: "var(--series-3)" };
  // Breedte van een dagkolom en de ruimte ertussen. De grafiek gebruikt dezelfde maten,
  // zodat elk punt precies onder het gekleurde kader van die dag staat.
  const DAY_W = 92, DAY_GAP = 16;
  function cumChart(dates, models, series) {
    const W = dates.length * DAY_W + (dates.length - 1) * DAY_GAP, H = 150, T = 10, B = 22;
    const max = Math.max(5, ...series.flat().filter((v) => v != null));
    const step = max <= 10 ? 5 : max <= 30 ? 10 : max <= 60 ? 20 : 50;
    const top = Math.ceil(max / step) * step;
    const x = (i) => i * (DAY_W + DAY_GAP) + DAY_W / 2;
    const y = (v) => T + (H - T - B) * (1 - v / top);
    const grid = [];
    for (let v = 0; v <= top; v += step)
      grid.push(`<line class="cc-grid" x1="0" x2="${W}" y1="${y(v)}" y2="${y(v)}"/>${v ? `<text class="cc-axis" x="2" y="${y(v) - 3}">${v} cm</text>` : ""}`);
    const xLabels = dates.map((t, i) => `<text class="cc-axis" x="${x(i)}" y="${H - 6}" text-anchor="middle">${esc(dayName(t).split(" ")[0])}</text>`).join("");
    const lines = models
      .map((m, k) => {
        const pts = series[k].map((v, i) => (v == null ? null : [x(i), y(v)])).filter(Boolean);
        if (!pts.length) return "";
        const [lx, ly] = pts[pts.length - 1];
        return `<g style="--c:${MODEL_COLOR[m.key] || "var(--series-1)"}">
          <polyline class="cc-line" points="${pts.map((p) => p.join(",")).join(" ")}"/>
          <circle class="cc-end" cx="${lx}" cy="${ly}" r="4"/>
        </g>`;
      })
      .join("");
    // Onzichtbare kolommen per dag: aanraken of eroverheen gaan toont de waarden van die dag.
    const colW = DAY_W + DAY_GAP;
    const hits = dates
      .map((t, i) => `<rect class="cc-hit" data-i="${i}" x="${x(i) - colW / 2}" y="${T}" width="${colW}" height="${H - T - B}"/>`)
      .join("");
    const legend = models
      .map((m, k) => {
        const last = [...series[k]].reverse().find((v) => v != null);
        return `<span class="cc-key"><i style="--c:${MODEL_COLOR[m.key] || "var(--series-1)"}"></i>${esc(m.name)} <strong>${last == null ? "n.b." : `${Math.round(last)} cm`}</strong></span>`;
      })
      .join("");
    const data = encodeURIComponent(JSON.stringify({ d: dates.map(dayName), m: models.map((m) => m.key), s: series }));
    return `
      <figure class="cum-chart" data-chart="${data}">
        <figcaption><strong>Opgeteld vanaf vandaag</strong></figcaption>
        <div class="cc-legend">${legend}</div>
        <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Opgetelde verse sneeuw per model voor de komende dagen">
          ${grid.join("")}${xLabels}
          <line class="cc-cross" x1="0" x2="0" y1="${T}" y2="${H - B}" visibility="hidden"/>
          ${lines}${hits}
        </svg>
        <div class="cc-readout muted">Tik op een dag voor de cijfers.</div>
      </figure>`;
  }

  // Aanraken/hover op de grafiek: lijn bij die dag en de cijfers eronder.
  document.addEventListener("pointerover", chartPoint);
  document.addEventListener("pointerdown", chartPoint);
  function chartPoint(ev) {
    const hit = ev.target.closest?.(".cc-hit");
    if (!hit) return;
    const fig = hit.closest(".cum-chart");
    const data = JSON.parse(decodeURIComponent(fig.dataset.chart));
    const i = Number(hit.dataset.i);
    const cross = fig.querySelector(".cc-cross");
    const cx = Number(hit.getAttribute("x")) + Number(hit.getAttribute("width")) / 2;
    cross.setAttribute("x1", cx);
    cross.setAttribute("x2", cx);
    cross.setAttribute("visibility", "visible");
    fig.querySelector(".cc-readout").innerHTML = `<strong>t/m ${esc(data.d[i])}</strong>: ${data.m
      .map((k, j) => `${k} ${data.s[j][i] == null ? "n.b." : `${Math.round(data.s[j][i])} cm`}`)
      .join(" · ")}`;
  }

  const byDate = (data) => Object.fromEntries(data.daily.time.map((t, i) => [t, data.daily.snowfall_sum[i]]));

  async function loadWeather(fresh) {
    const { valley, mountain } = cfg.places;
    // Bij de verversknop de browsercache overslaan.
    const opt = fresh ? { cache: "no-store" } : undefined;
    try {
      const [v, m, e, mf] = await Promise.all([
        getJson(weatherUrl(valley), opt),
        getJson(weatherUrl(mountain), opt),
        getJson(ecmwfUrl(mountain), opt).catch(() => null),
        getJson(meteoFranceUrl(mountain), opt).catch(() => null),
      ]);
      // Het standaardmodel van Open-Meteo is voor Mayrhofen DWD ICON (ICON-D2, dan ICON-EU).
      const models = [{ key: "IC", name: "ICON (DWD)", byDate: byDate(m) }];
      if (e) models.push({ key: "EC", name: "ECMWF", byDate: byDate(e) });
      if (mf) models.push({ key: "MF", name: "Météo-France", byDate: byDate(mf) });
      const nowW = weather(m.current.weather_code);
      setSummary("weather", { icon: nowW.icon, temp: Math.round(m.current.temperature_2m), code: m.current.weather_code });
      setSummary("wind", { gusts: Math.round(m.current.wind_gusts_10m) });
      setSummary("fresh", snowText(m.daily.snowfall_sum[0]));
      renderTraffic(v, m);
      renderWind(m.current);
      $("today-body").className = "now";
      $("today-body").innerHTML = renderPlace(valley, v) + renderPlace(mountain, m);
      forecastAt = fetchedAt();
      fill($("forecast-body"), fetchedLine(forecastAt) + renderForecast(v, m, models));
    } catch (e) {
      const msg = failed(`Weer kon niet geladen worden (${esc(e.message)}).`);
      fill($("today-body"), msg);
      fill($("forecast-body"), msg);
    }
  }

  // ---------- Lawinegevaar (Lawinenwarndienst Tirol) ----------

  const DANGER = {
    low: { n: 1, text: "Gering" },
    moderate: { n: 2, text: "Matig" },
    considerable: { n: 3, text: "Aanzienlijk" },
    high: { n: 4, text: "Groot" },
    very_high: { n: 5, text: "Zeer groot" },
  };

  const PROBLEMS = {
    new_snow: "Verse sneeuw",
    wind_slab: "Ventsneeuw",
    persistent_weak_layers: "Oude zwakke lagen",
    wet_snow: "Natte sneeuw",
    gliding_snow: "Glijsneeuw",
    favourable_situation: "Gunstige situatie",
  };

  const PERIOD = { earlier: "ochtend", later: "middag" };

  function elevationText(el) {
    if (!el) return "";
    if (el.lowerBound) return ` boven ${el.lowerBound} m`;
    if (el.upperBound) return ` onder ${el.upperBound} m`;
    return "";
  }

  function renderRegion(label, bulletin) {
    const ratings = (bulletin.dangerRatings || []).filter((r) => DANGER[r.mainValue]);
    if (!ratings.length) return `<div class="region"><strong>${esc(label)}</strong><div class="muted">Geen inschatting.</div></div>`;
    const max = ratings.reduce((a, b) => (DANGER[b.mainValue].n > DANGER[a.mainValue].n ? b : a));
    const details = ratings
      .map((r) => {
        const period = PERIOD[r.validTimePeriod] ? ` (${PERIOD[r.validTimePeriod]})` : "";
        return `${DANGER[r.mainValue].n} ${DANGER[r.mainValue].text}${elevationText(r.elevation)}${period}`;
      })
      .join(" · ");
    const problems = [...new Set((bulletin.avalancheProblems || []).map((p) => PROBLEMS[p.problemType] || p.problemType))];
    return `
      <div class="region">
        <div class="danger">
          <div class="level level-${DANGER[max.mainValue].n}">${DANGER[max.mainValue].n}</div>
          <div>
            <strong>${esc(label)}</strong>
            <div>${esc(details)}</div>
          </div>
        </div>
        ${problems.length ? `<div class="problems">Let op: ${esc(problems.join(", "))}</div>` : ""}
      </div>`;
  }

  const fetchBulletin = shareFetch(async (fresh) => {
    // Probeer het bulletin van vandaag, anders dat van gisteren.
    for (const offset of [0, -1]) {
      const d = dateInVienna(offset);
      try {
        const data = await getJson(`https://static.avalanche.report/eaws_bulletins/${d}/${d}-AT-07.json`, fresh ? { cache: "no-store" } : undefined);
        return { date: d, bulletins: data.bulletins || data };
      } catch (_) {
        /* volgende proberen */
      }
    }
    throw new Error("geen bulletin gevonden");
  });

  async function loadAvalanche(fresh) {
    try {
      const { date, bulletins } = await fetchBulletin(fresh);
      let maxN = 0;
      const parts = Object.entries(cfg.avalancheRegions).map(([id, label]) => {
        const b = bulletins.find((x) => (x.regions || []).some((r) => r.regionID === id));
        if (!b) return "";
        for (const r of b.dangerRatings || []) if (DANGER[r.mainValue]) maxN = Math.max(maxN, DANGER[r.mainValue].n);
        return renderRegion(label, b);
      });
      if (maxN) setSummary("avalanche", { n: maxN, text: Object.values(DANGER).find((d) => d.n === maxN).text });
      const body = parts.join("") || `<div class="muted">Geen bulletin voor deze regio's (buiten het seizoen?).</div>`;
      const old = date !== dateInVienna(0) ? `<p class="muted">Let op: dit is het bulletin van ${esc(date)}.</p>` : "";
      fill($("avalanche-body"), fetchedLine() + old + body);
    } catch (e) {
      fill($("avalanche-body"), failed("Bulletin kon niet geladen worden."));
    }
  }

  // ---------- Naar de lift: vaste bestemmingen, route in de kaartenapp ----------
  // Op een iPhone opent Apple Kaarten, anders Google Maps. Altijd met het openbaar vervoer, vanaf waar je bent.
  function mapsUrl(to) {
    const q = encodeURIComponent(to);
    return /iPhone|iPad|iPod/i.test(navigator.userAgent)
      ? `https://maps.apple.com/?daddr=${q}&dirflg=r`
      : `https://www.google.com/maps/dir/?api=1&destination=${q}&travelmode=transit`;
  }
  function renderRoutes() {
    const items = cfg.routes
      .map(
        (r) => `<a class="link link-row" href="${esc(mapsUrl(r.to))}" target="_blank" rel="noopener">
          <div class="link-main"><strong>${esc(r.title)}</strong><span>${esc(r.sub)}</span></div>
          <span class="link-go">Route ›</span>
        </a>`
      )
      .join("");
    const extra = cfg.routeLinks
      .map((l) => `<a class="link" href="${esc(l.href)}" target="_blank" rel="noopener"><strong>${esc(l.title)}</strong></a>`)
      .join("");
    $("routes-body").innerHTML = `
      <div class="links">${items}</div>
      <p class="muted legend">De skibus is gratis met de Zillertaler Superskipass en rijdt alleen als de liften open zijn. Tik op een bestemming voor de route met bus en trein vanaf waar je bent.</p>
      <div class="links">${extra}</div>`;
  }

  // ---------- Route op de berg: van A naar B over open liften en pistes ----------
  // Netwerk uit OpenStreetMap (data/ski-network.json), open/dicht live uit Intermaps (zelfde als de liftlijst).
  let skiNet = null;
  let lastLiftData = null;
  const LEVELS = [
    { v: 1, label: "Blauw" },
    { v: 2, label: "Tot rood" },
    { v: 3, label: "Alles" },
  ];
  const skiState = { level: Number(localStorage.getItem("skiroute-level")) || 2 };

  async function loadSkiNet() {
    if (!skiNet) skiNet = await getJson("data/ski-network.json");
    return skiNet;
  }

  async function renderSkiRoute() {
    const body = $("skiroute-body");
    try {
      const net = await loadSkiNet();
      const P = SkiRoute.places(net);
      const opt = (v, t) => `<option value="${esc(v)}">${esc(t)}</option>`;
      const liftOpts = (kind) => P.lifts.map((l) => opt(`${kind}:${l.name}`, l.name)).join("");
      const hutOpts = P.huts.map((h) => opt(`hut:${h.n}`, h.n)).join("");
      body.className = "";
      body.innerHTML = `
        <div class="route-form">
          <label class="route-field"><span>Van</span>
            <select id="sr-from">
              ${opt("gps", "📍 Waar ik nu ben")}
              <optgroup label="Bovenaan een lift">${liftOpts("top")}</optgroup>
              <optgroup label="Onderaan een lift">${liftOpts("bottom")}</optgroup>
              <optgroup label="Hut">${hutOpts}</optgroup>
            </select>
          </label>
          <label class="route-field"><span>Naar</span>
            <select id="sr-to">
              <optgroup label="Naar een lift">${liftOpts("bottom")}</optgroup>
              <optgroup label="Naar een hut">${hutOpts}</optgroup>
              <optgroup label="Terug naar het dal (met de lift omlaag)">${P.valley.map((l) => opt(`valley:${l.name}`, l.name)).join("")}</optgroup>
            </select>
          </label>
          <div class="segmented" role="radiogroup" aria-label="Moeilijkste piste">
            ${LEVELS.map((l) => `<button type="button" role="radio" data-level="${l.v}" aria-checked="${l.v === skiState.level}">${l.label}</button>`).join("")}
          </div>
          <button type="button" id="sr-go" class="route-go">Zoek route</button>
        </div>
        <div id="sr-result" aria-live="polite"></div>
        <p class="muted legend">Alleen liften en pistes die nu open zijn. Tijden zijn een schatting, inclusief wachten bij de lift. Kaartdata © OpenStreetMap-bijdragers.</p>`;
      const saved = JSON.parse(localStorage.getItem("skiroute-last") || "{}");
      if (saved.from && [...$("sr-from").options].some((o) => o.value === saved.from)) $("sr-from").value = saved.from;
      if (saved.to && [...$("sr-to").options].some((o) => o.value === saved.to)) $("sr-to").value = saved.to;
      body.querySelectorAll("[data-level]").forEach((b) =>
        b.addEventListener("click", () => {
          skiState.level = Number(b.dataset.level);
          localStorage.setItem("skiroute-level", skiState.level);
          body.querySelectorAll("[data-level]").forEach((x) => x.setAttribute("aria-checked", String(x === b)));
          if ($("sr-result").innerHTML) findSkiRoute();
        })
      );
      $("sr-go").addEventListener("click", findSkiRoute);
    } catch (e) {
      fill(body, `<p class="error">De routeplanner kon niet geladen worden.</p>`);
    }
  }

  function placeNodes(net, value) {
    const P = SkiRoute.places(net);
    const [kind, ...rest] = value.split(":");
    const name = rest.join(":");
    if (kind === "hut") { const h = P.huts.find((x) => x.n === name); return h ? [h.at] : []; }
    const l = [...P.lifts, ...P.valley].find((x) => x.name === name);
    if (!l) return [];
    return kind === "bottom" ? l.bottom : l.top; // "top" en "valley": bergstation
  }

  function gpsPosition() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) return reject(new Error("geen gps"));
      navigator.geolocation.getCurrentPosition((p) => resolve(p.coords), reject, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
    });
  }

  const fmtLen = (m) => (m >= 1000 ? `${(m / 1000).toLocaleString("nl-NL", { maximumFractionDigits: 1 })} km` : `${Math.round(m / 10) * 10} m`);

  function stepHtml(s) {
    if (s.kind === "lift") {
      const st = s.status === "open" ? "open" : s.status === "closed" ? "closed" : "other";
      const mins = Math.max(1, Math.round(s.secs / 60));
      return `<li class="route-step"><span class="route-icon lift lift-${st}"><span class="dot"></span></span>
        <div class="route-text"><strong>${esc(s.name)}</strong><span>Lift omhoog · ${mins} min${s.status === "unknown" ? " · status onbekend" : ""}</span></div></li>`;
    }
    if (s.kind === "piste") {
      const d = DIFFICULTY[s.d] || DIFFICULTY.easy;
      const title = s.ref ? `${s.ref} ${s.name || ""}`.trim() : s.name || "Skiweg";
      return `<li class="route-step"><span class="route-icon"><span class="diff ${d.cls}"></span></span>
        <div class="route-text"><strong>${esc(title)}</strong><span>Piste ${d.label}${s.harder ? `, met een kort stuk ${DIFFICULTY[s.harder].label}` : ""} · ${fmtLen(s.m)}</span></div></li>`;
    }
    return `<li class="route-step"><span class="route-icon">🚶</span><div class="route-text"><strong>Stukje lopen</strong><span>${fmtLen(s.m)}</span></div></li>`;
  }

  async function findSkiRoute() {
    const out = $("sr-result");
    const fromV = $("sr-from").value, toV = $("sr-to").value;
    localStorage.setItem("skiroute-last", JSON.stringify({ from: fromV, to: toV }));
    out.innerHTML = `<p class="loading">Route zoeken…</p>`;
    try {
      const net = await loadSkiNet();
      if (!lastLiftData) lastLiftData = await fetchIntermaps(false).catch(() => fetchLiftradar()).catch(() => null);
      let from;
      if (fromV === "gps") {
        let c;
        try { c = await gpsPosition(); } catch { out.innerHTML = `<p class="error">Je locatie is niet beschikbaar. Kies een lift of hut bij Van.</p>`; return; }
        from = SkiRoute.nearestStarts(net, c.latitude, c.longitude);
        if (!from.length) { out.innerHTML = `<p class="error">Je bent niet in de buurt van een lift of piste. Kies een lift of hut bij Van.</p>`; return; }
      } else {
        from = placeNodes(net, fromV).map((n) => ({ node: n }));
      }
      const to = placeNodes(net, toV);
      if (!from.length || !to.length) { out.innerHTML = `<p class="error">Kies een begin en een eind.</p>`; return; }
      if (from.some((f) => to.includes(f.node))) { out.innerHTML = `<p class="muted">Je bent er al.</p>`; return; }
      const opts = { maxLevel: skiState.level };
      const r = SkiRoute.route(net, lastLiftData, from, to, opts);
      if (!r) {
        const why = SkiRoute.explain(net, lastLiftData, from, to, opts);
        const text = {
          colour: "Geen route met alleen deze kleuren. Kies een zwaardere kleur hierboven.",
          closed: "Geen route nu: er is een lift of piste dicht die je nodig hebt.",
          both: "Geen route nu: er is een lift of piste dicht, en de andere weg is zwaarder dan je kleur.",
          none: "Dit is niet met ski's te bereiken. Ahorn en Penken zijn bijvoorbeeld niet verbonden: neem de skibus (zie Naar de lift hierboven).",
        }[why];
        out.innerHTML = `<p class="error">${text}</p>`;
        return;
      }
      const toLabel = $("sr-to").selectedOptions[0]?.textContent || "";
      let steps = r.steps;
      // Terug naar het dal: als laatste stap de lift omlaag
      if (toV.startsWith("valley:")) steps = [...steps, { kind: "down", name: toLabel }];
      const u = lastLiftData && lastLiftData.updated;
      out.innerHTML = `
        <div class="route-total"><span class="route-min">${r.minutes}</span> min <span class="muted">naar ${esc(toLabel)}</span></div>
        <ol class="route-steps">${steps
          .map((s) => (s.kind === "down"
            ? `<li class="route-step"><span class="route-icon">⬇️</span><div class="route-text"><strong>${esc(s.name)}</strong><span>Met de lift omlaag naar het dal</span></div></li>`
            : stepHtml(s)))
          .join("")}</ol>
        ${u ? `<p class="muted">Open of dicht: stand van ${esc(weekday(u.iso))} ${esc(u.time)}</p>` : `<p class="stale">Open of dicht is nu niet bekend. De route gaat uit van alles open.</p>`}`;
    } catch (e) {
      out.innerHTML = `<p class="error">De route kon niet berekend worden.</p>`;
    }
  }

  // ---------- Sneeuwtoestand: beschrijving van het sneeuwdek uit het lawinebulletin ----------
  // De Lawinenwarndienst schrijft dit elke dag. Het bulletin bestaat niet in het Nederlands; we tonen het Engels.
  async function loadSnowpack(fresh) {
    const body = $("snowpack-body");
    try {
      const { date, bulletins } = await fetchBulletin(fresh);
      const ids = Object.keys(cfg.avalancheRegions);
      const b = bulletins.find((x) => (x.regions || []).some((r) => ids.includes(r.regionID)));
      const text = b?.snowpackStructure?.comment;
      if (!text) throw new Error("geen beschrijving");
      const paras = text
        .split(/<br\s*\/?>/i)
        .map((p) => p.replace(/<[^>]+>/g, "").trim())
        .filter(Boolean);
      const old = date !== dateInVienna(0) ? ` (bulletin van ${esc(date)})` : "";
      fill(body, `
        ${fetchedLine()}
        <details class="more">
          <summary><p class="more-text">${esc(paras.join(" "))}</p><span class="more-link">Lees meer</span></summary>
          ${paras.map((p) => `<p>${esc(p)}</p>`).join("")}
        </details>
        <p class="muted legend">Beschrijving van het sneeuwdek door de Lawinenwarndienst Tirol${old}. Alleen in het Engels beschikbaar.</p>`);
    } catch (e) {
      fill(body, failed("Sneeuwtoestand kon niet geladen worden."));
    }
  }

  // ---------- Webcams (feratel) ----------

  const CAM_KEY = "wintersport.hiddenCams";
  const hiddenCams = () => new Set(JSON.parse(localStorage.getItem(CAM_KEY) || "[]"));
  const camPlayer = (id) =>
    `https://webtv.feratel.com/webtv/?design=v5&pg=F086D484-6344-4DBD-B5AA-27E1C4A6353C&cam=${encodeURIComponent(id)}`;

  function setCamVisible(id, visible) {
    const hidden = hiddenCams();
    visible ? hidden.delete(id) : hidden.add(id);
    localStorage.setItem(CAM_KEY, JSON.stringify([...hidden]));
    const frame = document.querySelector(`.cam[data-cam="${id}"]`);
    if (!frame) return;
    frame.hidden = !visible;
    if (!visible) stopCam(frame);
  }

  // Eigen speler: /api/cam geeft het actuele videobestand van feratel. Een <video muted playsinline>
  // mag op elke telefoon vanzelf starten en blijft in de app. Alleen de cams die je in beeld hebt
  // spelen; scroll je verder of wissel je van tab, dan pauzeren ze (zuinig met data).
  // Lukt het ophalen niet, dan valt de cam terug op de speler van feratel zelf.
  const camInfo = {};
  async function prepareCam(fig) {
    if (fig.dataset.ready) return fig.dataset.ready === "1";
    fig.dataset.ready = "busy";
    const id = fig.dataset.cam;
    try {
      const r = await fetch(`/api/cam?id=${encodeURIComponent(id)}`);
      if (!r.ok) throw new Error(r.status);
      const info = (camInfo[id] = await r.json());
      const v = fig.querySelector("video");
      if (info.poster) v.poster = info.poster;
      v.src = info.video;
      fig.dataset.ready = "1";
      return true;
    } catch {
      const v = fig.querySelector("video");
      const f = document.createElement("iframe");
      Object.assign(f, { title: v.title, src: camPlayer(id), allowFullscreen: true });
      f.allow = "autoplay; fullscreen";
      v.replaceWith(f);
      fig.dataset.ready = "0";
      return false;
    }
  }
  const playCam = async (fig) => {
    fig.dataset.want = "1";
    if (!(await prepareCam(fig)) || fig.dataset.want !== "1") return;
    fig.querySelector("video").play().catch(() => {});
  };
  const stopCam = (fig) => {
    fig.dataset.want = "";
    fig.querySelector("video")?.pause();
  };
  let camObserver;

  function loadWebcams() {
    const hidden = hiddenCams();
    const toggles = cfg.webcams
      .map(
        (c) => `
        <label class="cam-toggle">
          <input type="checkbox" data-cam="${esc(c.feratelId)}" ${hidden.has(String(c.feratelId)) ? "" : "checked"}>
          ${esc(c.name)}
        </label>`
      )
      .join("");
    // Verborgen cams laden niets; een cam start pas als hij in beeld komt (zie playCam).
    // Tik op een cam: pauze of verder spelen. "open groot" opent de volledige speler van feratel.
    const frames = cfg.webcams
      .map((c) => {
        const id = String(c.feratelId);
        const off = hidden.has(id);
        return `
        <figure class="cam" data-cam="${esc(id)}" ${off ? "hidden" : ""}>
          <video title="${esc(c.name)}" muted playsinline loop preload="none"></video>
          <figcaption>${esc(c.name)} · <a href="${camPlayer(id)}" target="_blank" rel="noopener">open groot</a></figcaption>
        </figure>`;
      })
      .join("");
    const body = $("webcams-body");
    body.innerHTML = `
      <details class="cam-picker" open>
        <summary>Kies webcams</summary>
        <div class="cam-toggles">${toggles}</div>
      </details>
      <div class="cams">${frames}</div>`;
    body.querySelectorAll(".cam-toggle input").forEach((box) =>
      box.addEventListener("change", () => setCamVisible(box.dataset.cam, box.checked))
    );
    camObserver?.disconnect();
    // Een cam speelt alleen als hij helemaal in beeld is. De vaste tabbalk onderin telt niet als beeld.
    const barHeight = Math.ceil(document.querySelector(".tabbar")?.getBoundingClientRect().height || 0);
    camObserver = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => (e.intersectionRatio >= 0.98 && !e.target.hidden ? playCam(e.target) : stopCam(e.target))),
      { threshold: [0, 0.5, 0.98, 1], rootMargin: `0px 0px -${barHeight}px 0px` }
    );
    body.querySelectorAll(".cam").forEach((fig) => {
      camObserver.observe(fig);
      fig.querySelector("video").addEventListener("click", (e) => {
        const v = e.currentTarget;
        v.paused ? v.play().catch(() => {}) : v.pause();
      });
    });
  }

  // ---------- Sneeuwhoogte (meetstations Lawinenwarndienst Tirol) ----------

  // Elk uur verschijnt een bestand, genoemd naar het UTC-uur: 2026-01-23_07-00_stations.geojson
  const stationsUrl = (d) =>
    `https://static.avalanche.report/weather_stations/${d.toISOString().slice(0, 10)}_${String(d.getUTCHours()).padStart(2, "0")}-00_stations.geojson`;

  function distanceKm(lat1, lon1, lat2, lon2) {
    const r = Math.PI / 180;
    const x = (lon2 - lon1) * r * Math.cos(((lat1 + lat2) / 2) * r);
    const y = (lat2 - lat1) * r;
    return Math.sqrt(x * x + y * y) * 6371;
  }

  const fetchStations = shareFetch(async (fresh) => {
    for (let back = 0; back < 8; back++) {
      try {
        return await getJson(stationsUrl(new Date(Date.now() - back * 3600000)), fresh ? { cache: "no-store" } : undefined);
      } catch (_) {
        /* een uur eerder proberen */
      }
    }
    throw new Error("geen stationsdata");
  });

  async function loadSnow(fresh) {
    const body = $("snow-body");
    const { lat, lon } = cfg.places.valley;
    try {
      const data = await fetchStations(fresh);
      const stations = (data.features || [])
        .map((f) => {
          const [slon, slat, alt] = f.geometry?.coordinates || [];
          const p = f.properties || {};
          return { name: p.name, alt, hs: p.HS, new24: p.HSD24, date: p.date, km: distanceKm(lat, lon, slat, slon) };
        })
        .filter((s) => s.name && typeof s.hs === "number" && s.km <= cfg.snowStationRadiusKm)
        .sort((a, b) => a.km - b.km)
        .slice(0, cfg.snowStationCount);
      if (!stations.length) throw new Error("geen stations in de buurt");
      const rows = stations
        .map(
          (s) => `
          <li class="station">
            <div><strong>${esc(s.name)}</strong> <span class="muted">${Math.round(s.alt)} m · ${Math.round(s.km)} km</span></div>
            <div class="station-hs">${Math.round(s.hs)} cm${
              s.new24 > 0.5 ? ` <span class="station-new">+${Math.round(s.new24)} cm in 24 u</span>` : ""
            }</div>
          </li>`
        )
        .join("");
      // Zelfde regel als bij de liften: wanneer gemeten, en wanneer de app het heeft opgehaald.
      const when = stations[0].date
        ? `<p class="muted">Gemeten om ${esc(new Date(stations[0].date).toLocaleString("nl-NL", { timeZone: TZ, weekday: "short", hour: "2-digit", minute: "2-digit" }))} · opgehaald om ${fetchedAt()}</p>`
        : fetchedLine();
      fill(body, `${when}<ul class="stations">${rows}</ul>`);
    } catch (e) {
      fill(body, failed("Sneeuwhoogte kon niet geladen worden."));
    }
  }

  // ---------- Wie voorspelt het best? (verwachting van gisteren tegen de meting) ----------
  //
  // Per dag kijken we naar de 24 uur tot 07:00 's ochtends (Oostenrijkse tijd):
  // - Gemeten: sneeuwaangroei in 24 uur (HSD24) op een paar meetstations, het midden ervan.
  //   Inklinken of smelten (negatief) telt als 0.
  // - Verwacht: wat elk model een dag eerder voorspelde voor die 24 uur, op de Penken (2000 m).
  //   Die oude verwachtingen bewaart Open-Meteo zelf (Previous Model Runs API).

  // UTC-tijd van een klokuur in Oostenrijk (houdt rekening met zomertijd).
  function viennaHourToUtc(iso, hour) {
    const guess = new Date(`${iso}T${String(hour).padStart(2, "0")}:00:00Z`);
    const local = Number(guess.toLocaleString("en-GB", { timeZone: TZ, hour: "2-digit", hourCycle: "h23" }));
    return new Date(guess.getTime() - (local - hour) * 3600000);
  }

  const median = (vals) => {
    const v = [...vals].sort((a, b) => a - b);
    const m = Math.floor(v.length / 2);
    return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
  };

  // Gemeten nieuwe sneeuw in de 24 uur tot 07:00 op deze dag, of null.
  async function measuredNewSnow(iso) {
    const at7 = viennaHourToUtc(iso, 7);
    for (const shift of [0, 1, -1, 2]) {
      let data;
      try {
        data = await getJson(stationsUrl(new Date(at7.getTime() + shift * 3600000)));
      } catch (_) {
        continue;
      }
      const vals = (data.features || [])
        .map((f) => f.properties || {})
        .filter((p) => cfg.scoreStations.includes(p.name) && typeof p.HSD24 === "number")
        .map((p) => Math.max(0, p.HSD24));
      return vals.length >= 2 ? median(vals) : null;
    }
    return null;
  }

  // Som van de uurwaarden in het venster (dag ervoor 07:00, deze dag 07:00].
  function windowSum(times, values, iso) {
    const prev = new Date(new Date(iso + "T12:00:00Z").getTime() - 86400000).toISOString().slice(0, 10);
    let sum = 0, n = 0;
    times.forEach((t, i) => {
      const inWindow = (t.startsWith(prev) && t.slice(11, 13) >= "08") || (t.startsWith(iso) && t.slice(11, 13) <= "07");
      if (inWindow && values[i] != null) { sum += values[i]; n++; }
    });
    return n >= 20 ? sum : null; // minstens 20 van de 24 uur nodig
  }

  async function loadScore(fresh) {
    const body = $("score-body");
    const days = cfg.scoreDays;
    const { lat, lon, elevation } = cfg.places.mountain;
    try {
      // Na 07:30 is het venster van vandaag af; anders tot en met gisteren.
      const nowHour = Number(new Date().toLocaleString("en-GB", { timeZone: TZ, hour: "2-digit", hourCycle: "h23" }));
      const last = nowHour >= 8 ? 0 : -1;
      const dates = Array.from({ length: days }, (_, i) => dateInVienna(last - (days - 1) + i));

      const params = new URLSearchParams({
        latitude: lat, longitude: lon, elevation, timezone: TZ,
        hourly: "snowfall_previous_day1",
        models: cfg.scoreModels.map((m) => m.model).join(","),
        past_days: days + 1, forecast_days: 1,
      });
      const [fc, measured] = await Promise.all([
        getJson(`https://previous-runs-api.open-meteo.com/v1/forecast?${params}`, fresh ? { cache: "no-store" } : undefined),
        Promise.all(dates.map(measuredNewSnow)),
      ]);

      const rows = dates.map((iso, i) => ({
        iso,
        meas: measured[i],
        fc: Object.fromEntries(cfg.scoreModels.map((m) => [m.key, windowSum(fc.hourly.time, fc.hourly[`snowfall_previous_day1_${m.model}`] || [], iso)])),
      }));

      // Alleen dagen waarop er sneeuw viel of door een model voorspeld werd (vanaf 1 cm) tellen mee.
      const SNOW = 1;
      const scores = cfg.scoreModels.map((m) => {
        const used = rows.filter((r) => r.meas != null && r.fc[m.key] != null && (r.meas >= SNOW || r.fc[m.key] >= SNOW));
        const err = used.map((r) => Math.abs(r.fc[m.key] - r.meas));
        const hits = rows.filter((r) => r.meas != null && r.fc[m.key] != null && (r.meas >= SNOW) === (r.fc[m.key] >= SNOW)).length;
        const judged = rows.filter((r) => r.meas != null && r.fc[m.key] != null).length;
        const both = rows.filter((r) => r.meas != null && r.fc[m.key] != null);
        return {
          ...m,
          mae: err.length ? err.reduce((a, b) => a + b, 0) / err.length : null,
          snowDays: used.length,
          hits, judged,
          total: both.reduce((a, r) => a + r.fc[m.key], 0),
          totalMeas: both.reduce((a, r) => a + r.meas, 0),
        };
      }).filter((s) => s.judged > 0);
      if (!scores.length) throw new Error("te weinig gegevens");

      // Beste eerst: kleinste gemiddelde fout; bij gelijkspel de meeste goede dagen.
      scores.sort((a, b) => (a.mae ?? 0) - (b.mae ?? 0) || b.hits - a.hits);
      scoreRank = scores.map((s) => s.key);
      if (lastForecast) $("forecast-body").innerHTML = fetchedLine(forecastAt) + renderForecast(...lastForecast);
      const medals = ["🥇", "🥈", "🥉"];
      // Hoeveel historie: het vergelijkingsvenster (Open-Meteo) en ons eigen dagelijkse archief.
      const used = rows.filter((r) => r.meas != null);
      const snowDaysTotal = used.filter((r) => r.meas >= SNOW || cfg.scoreModels.some((m) => (r.fc[m.key] ?? 0) >= SNOW)).length;
      const archive = await getJson(`data/snow-archive.json?t=${Date.now()}`, { cache: "no-store" }).catch(() => null);
      const archiveDays = Object.keys(archive?.days || {}).sort();
      const shortDate = (iso) => new Date(iso + "T12:00:00").toLocaleDateString("nl-NL", { day: "numeric", month: "short" });
      const archiveText = archiveDays.length
        ? `eigen archief ${archiveDays.length} dag${archiveDays.length === 1 ? "" : "en"} (sinds ${shortDate(archiveDays[0])})`
        : "eigen archief nog leeg";
      const historyText = `Historie: ${used.length} dagen vergeleken, waarvan ${snowDaysTotal} met sneeuw · ${archiveText}`;
      $("score-teaser").innerHTML = `🥇 Nu het best: ${esc(scores[0].name)}<span class="score-history">${esc(historyText)}</span>`;
      const cm = (v) => `${Math.round(v)} cm`;
      const list = scores.map((s, i) => `
        <li class="score-row">
          <div class="score-medal">${medals[i] || ""}</div>
          <div class="score-main">
            <strong>${esc(s.name)}</strong>
            <div class="muted">${s.mae != null ? `Gemiddeld ${s.mae.toLocaleString("nl-NL", { maximumFractionDigits: 1 })} cm ernaast op ${s.snowDays} sneeuwdag${s.snowDays === 1 ? "" : "en"}` : "Geen sneeuwdagen om te vergelijken"} · sneeuw ja/nee ${s.hits} van ${s.judged} dagen goed</div>
            <div class="muted">Samen ${cm(s.total)} voorspeld, ${cm(s.totalMeas)} gemeten</div>
          </div>
        </li>`).join("");

      const table = `
        <details class="score-days">
          <summary>Per dag bekijken</summary>
          <table class="data-table">
            <thead><tr><th>Tot 07:00</th><th>Gemeten</th>${cfg.scoreModels.map((m) => `<th>${m.key}</th>`).join("")}</tr></thead>
            <tbody>${[...rows].reverse().map((r) => `<tr><td>${dayName(r.iso)}</td><td>${r.meas != null ? Math.round(r.meas) : "n.b."}</td>${cfg.scoreModels.map((m) => `<td>${r.fc[m.key] != null ? Math.round(r.fc[m.key]) : "n.b."}</td>`).join("")}</tr>`).join("")}</tbody>
          </table>
          <p class="muted legend">Alle getallen in cm verse sneeuw.</p>
        </details>`;

      fill(body, `
        ${fetchedLine()}
        <p class="muted">Wat elk model een dag van tevoren voorspelde, naast wat er echt viel. Over de laatste ${days} dagen (${used.length} met meting, waarvan ${snowDaysTotal} met sneeuw).</p>
        <p class="muted">Eigen archief: ${archiveDays.length ? `${archiveDays.length} dag${archiveDays.length === 1 ? "" : "en"} verzameld sinds ${shortDate(archiveDays[0])}. Elke ochtend komt er een dag bij; daarmee kunnen we straks ook 3 en 5 dagen vooruit vergelijken.` : "nog leeg, vanaf morgenochtend komt er elke dag een dag bij."}</p>
        <ol class="score-list">${list}</ol>
        ${Math.max(...scores.map((s) => s.snowDays)) < 6 ? `<p class="muted">Nog maar weinig sneeuwdagen om te vergelijken, dus de volgorde kan nog flink schuiven.</p>` : ""}
        ${table}
        <p class="muted legend">Gemeten = het midden van de sneeuwaangroei in 24 uur op ${esc(cfg.scoreStations.join(", "))} (Lawinenwarndienst Tirol). Verwacht = de verwachting van een dag eerder voor de Penken (2000 m), uit de archieven van Open-Meteo. Sneeuw klinkt in en waait weg, dus gemeten valt meestal wat lager uit. Dat geldt voor alle modellen even hard, dus de volgorde blijft eerlijk. Alleen dagen met minstens 1 cm (gemeten of voorspeld) tellen mee voor "ernaast".</p>`);
    } catch (e) {
      fill(body, failed(`Vergelijking kon niet geladen worden (${esc(e.message)}).`));
    }
  }

  // ---------- Liftstatus (Intermaps, de bron achter mayrhofen.at; liftradar.eu als reserve) ----------

  // Intermaps is dezelfde kaart die mayrhofen.at toont, en wordt elke ochtend vers bijgewerkt.
  const INTERMAPS_SOURCE = "https://zillertal.intermaps.com/mayrhofen/data?lang=de";
  const LIFT_SOURCE = "https://liftradar.eu/json/at/mayrhofen.details.json";
  const IM_DIFFICULTY = { easy: "easy", medium: "intermediate", difficult: "difficult" };

  // Intermaps omzetten naar dezelfde vorm als liftradar. lastUpdate is Oostenrijkse tijd zonder zone.
  async function fetchIntermaps(fresh) {
    // Bij de verversknop de browsercache overslaan en een unieke link gebruiken.
    const data = fresh ? await getJson(`${INTERMAPS_SOURCE}&t=${Date.now()}`, { cache: "no-store" }) : await getJson(INTERMAPS_SOURCE);
    const item = (x) => ({ id: x.id, name: x.popup?.title, status: x.status });
    const lifts = (data.lifts || []).map(item);
    const slopes = (data.slopes || []).map((x) => ({
      ...item(x),
      difficulty: String(x.type).startsWith("2617") ? "ski_route" : IM_DIFFICULTY[x.popup?.difficulty],
    }));
    if (!lifts.some((l) => l.name)) throw new Error("geen liften in Intermaps");
    return { lifts, slopes, updated: data.lastUpdate ? { iso: data.lastUpdate.slice(0, 10), time: data.lastUpdate.slice(11, 16) } : null };
  }

  async function fetchLiftradar() {
    const data = await getJson(LIFT_SOURCE);
    const d = data.updated_at ? new Date(data.updated_at) : null;
    return {
      lifts: data.lifts || [],
      slopes: data.slopes || [],
      updated: d
        ? { iso: d.toLocaleDateString("en-CA", { timeZone: TZ }), time: d.toLocaleTimeString("nl-NL", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }) }
        : null,
    };
  }

  // liftradar geeft geen gebied mee; Ahorn herkennen we aan de naam.
  const liftArea = (name) => (/ahorn|filzen|ebenwald/i.test(name) ? "Ahorn" : "Penken-Horberg");

  const statusClass = (st) => (st === "open" ? "open" : st === "closed" ? "closed" : "other");

  const DIFFICULTY = {
    easy: { label: "blauw", cls: "diff-easy" },
    intermediate: { label: "rood", cls: "diff-intermediate" },
    difficult: { label: "zwart", cls: "diff-difficult" },
    ski_route: { label: "skiroute", cls: "diff-route" },
  };

  // Lijst per gebied, met een teller "x van y open". extra(item) geeft optioneel iets vóór de naam.
  function renderStatusGroups(items, extra = () => "") {
    const groups = new Map([["Penken-Horberg", []], ["Ahorn", []]]);
    for (const it of items) groups.get(liftArea(it.name)).push(it);
    return [...groups]
      .filter(([, list]) => list.length)
      .map(([area, list]) => {
        // Natuurlijke volgorde: 4a vóór 10, en alfabetisch voor namen
        list.sort((a, b) => a.name.localeCompare(b.name, "nl", { numeric: true, sensitivity: "base" }));
        const open = list.filter((l) => l.status === "open").length;
        return `
          <div class="lift-group">
            <h3>${esc(area)} <span class="muted">${open} van ${list.length} open</span></h3>
            <ul class="lift-list">
              ${list
                .map((l) => `<li class="lift lift-${statusClass(l.status)}"><span class="dot"></span>${extra(l)}${esc(l.name)}</li>`)
                .join("")}
            </ul>
          </div>`;
      })
      .join("");
  }

  async function loadLifts(fresh = false) {
    const liftBody = $("liftstatus-body");
    const slopeBody = $("slopestatus-body");
    try {
      const data = await fetchIntermaps(fresh).catch(() => fetchLiftradar());
      lastLiftData = data;
      const lifts = (data.lifts || []).filter((l) => l.name);
      const slopes = (data.slopes || []).filter((l) => l.name);
      const u = data.updated;
      const old = u && u.iso !== dateInVienna(0);
      const when = u
        ? `<p class="${old ? "stale" : "muted"}">${old ? "Let op: nog geen stand van vandaag. Dit is de stand van" : "Stand van"} ${esc(weekday(u.iso))} ${esc(u.time)} · opgehaald om ${fetchedAt()}</p>`
        : fetchedLine();
      if (lifts.length) setSummary("lifts", { open: lifts.filter((l) => l.status === "open").length, total: lifts.length });
      fill(liftBody, lifts.length ? when + renderStatusGroups(lifts) : failed("Geen liftgegevens."));
      fill(slopeBody, slopes.length
        ? when +
          renderStatusGroups(slopes, (l) => {
            const d = DIFFICULTY[l.difficulty];
            return d ? `<span class="diff ${d.cls}" title="${d.label}"></span>` : "";
          }) +
          `<p class="muted legend-diff"><span class="diff diff-easy"></span> blauw <span class="diff diff-intermediate"></span> rood
             <span class="diff diff-difficult"></span> zwart <span class="diff diff-route"></span> skiroute</p>` 
        : failed("Geen pistegegevens."));
    } catch (e) {
      for (const body of [liftBody, slopeBody]) {
        fill(body, failed("Status kon niet geladen worden."));
      }
    }
  }

  // Verversknoppen rechtsboven in een vak. Per soort: wat er opnieuw geladen wordt en welke vakken meedoen.
  const REFRESH = {
    lifts: { load: () => loadLifts(true), bodies: ["liftstatus-body", "slopestatus-body"] },
    forecast: { load: () => loadWeather(true), bodies: ["forecast-body"] },
    score: { load: () => loadScore(true), bodies: ["score-body"] },
    snowpack: { load: () => loadSnowpack(true), bodies: ["snowpack-body"] },
    snow: { load: () => loadSnow(true), bodies: ["snow-body"] },
    avalanche: { load: () => loadAvalanche(true), bodies: ["avalanche-body"] },
  };
  document.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-refresh]");
    const kind = btn && REFRESH[btn.dataset.refresh];
    if (!kind) return;
    // Knop in een uitklapkop (Wie voorspelt het best?): niet ook in- of uitklappen.
    e.preventDefault();
    if (btn.classList.contains("spinning")) return;
    const all = document.querySelectorAll(`[data-refresh="${btn.dataset.refresh}"]`);
    all.forEach((b) => b.classList.add("spinning"));
    // Laat zien dat er echt opnieuw geladen wordt: vakken eerst leeg met "ophalen…".
    const bodies = kind.bodies.map($);
    bodies.forEach((b) => { b.className = "loading"; b.textContent = "Opnieuw ophalen…"; });
    try {
      await Promise.all([kind.load(), new Promise((r) => setTimeout(r, 500))]);
      bodies.forEach((b) => { b.classList.add("refreshed"); setTimeout(() => b.classList.remove("refreshed"), 1200); });
    } finally {
      all.forEach((b) => b.classList.remove("spinning"));
    }
  });

  // ---------- Wind op de Penken: verwachting en meting naast elkaar ----------
  // Verwacht = Open-Meteo op 2000 m. Gemeten = windmeters van de Lawinenwarndienst Tirol
  // (Penken 1785 m en Rastkogel 2538 m), dezelfde open bron als de sneeuwhoogtes.

  const COMPASS = ["N", "NO", "O", "ZO", "Z", "ZW", "W", "NW"];
  const compass = (deg) => COMPASS[Math.round(deg / 45) % 8];
  const windLevel = (gust) => (gust >= 60 ? "wind-high" : gust >= 40 ? "wind-mid" : "wind-low");

  // Eén tegel; verwachting en metingen zien er hetzelfde uit.
  function windTile({ title, sub, speed, gust, dir, note }) {
    const hasDir = dir != null && speed > 0;
    return `
      <div class="wind-tile ${gust != null ? windLevel(gust) : ""}">
        <div class="wind-title">${esc(title)}</div>
        <div class="muted">${sub}</div>
        <div class="wind-line">
          <span class="wind-arrow" ${hasDir ? `style="transform: rotate(${(dir + 90) % 360}deg)"` : 'style="visibility:hidden"'}>➤</span>
          <span class="wind-speed"><span class="wind-big">${speed == null ? "–" : Math.round(speed)}</span> km/u</span>
        </div>
        <div>${gust == null ? "&nbsp;" : `vlagen <strong>${Math.round(gust)}</strong>`}</div>
        <div class="muted">${hasDir ? `uit ${compass(dir)}` : "&nbsp;"}</div>
        <div class="muted">${note || "&nbsp;"}</div>
      </div>`;
  }

  function renderWind(current) {
    const gust = Math.round(current.wind_gusts_10m);
    const advice =
      gust >= 60 ? "Kans op stilstand van gondels en stoeltjes." : gust >= 40 ? "Fris op de stoeltjes, sommige liften kunnen langzamer draaien." : "Rustig, geen last van de wind.";
    const forecast = windTile({
      title: "Verwacht",
      sub: "model<br>2000 m",
      speed: current.wind_speed_10m,
      gust: current.wind_gusts_10m,
      dir: current.wind_direction_10m,
      note: "nu",
    });
    $("wind-body").innerHTML = `
      <div class="wind-tiles">${forecast}<div id="wind-measured" class="wind-tiles-measured"></div></div>
      <p class="muted">${advice}</p>
      <p class="muted legend">Gemeten: windmeters van de Lawinenwarndienst Tirol. De Penken-meter staat wat lager en beschut, de Rastkogel op een kale top; samen geven ze een goed beeld van de wind op de berg.</p>`;
    loadMeasuredWind();
  }

  async function loadMeasuredWind() {
    const box = $("wind-measured");
    try {
      const data = await fetchStations();
      const tiles = cfg.windStations
        .map((ws) => {
          const f = (data.features || []).find((x) => x.properties?.name === ws.name);
          if (!f) return "";
          const p = f.properties;
          const alt = Math.round(f.geometry?.coordinates?.[2] || 0);
          const when = p.date ? new Date(p.date).toLocaleTimeString("nl-NL", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }) : "";
          return windTile({ title: ws.label, sub: `meting<br>${alt} m`, speed: p.WG, gust: p.WG_BOE, dir: p.WR, note: when ? `om ${when}` : "" });
        })
        .join("");
      box.outerHTML = tiles || `<div class="wind-tile"><div class="wind-title">Gemeten</div><div class="muted">Geen meting beschikbaar.</div></div>`;
    } catch (e) {
      console.warn("windmeting", e);
      box.outerHTML = `<div class="wind-tile"><div class="wind-title">Gemeten</div><div class="error">Meting kon niet geladen worden.</div></div>`;
    }
  }

  // ---------- Verkeer ----------

  const SNOW_CODES = [71, 73, 75, 77, 85, 86];

  function renderTraffic(valley, mountain) {
    // Bron: Open-Meteo. Dal = Mayrhofen 630 m, berg = Penken 2000 m.
    const snowingNow = SNOW_CODES.includes(valley.current.weather_code);
    const days = valley.daily.time.slice(0, 3).map((t, i) => ({
      t,
      valley: valley.daily.snowfall_sum[i] || 0,
      mountain: mountain.daily.snowfall_sum[i] || 0,
    }));
    const snowy = days.filter((d) => d.valley >= 0.5);
    let warn;
    if (snowingNow || snowy.length) {
      const parts = [];
      if (snowingNow) parts.push("het sneeuwt nu in het dal");
      if (snowy.length) parts.push(snowy.map((d) => `${weekday(d.t)} ${Math.round(d.valley)} cm`).join(", "));
      warn = `<div class="road-warn">🚗❄️ Sneeuw op de weg: ${parts.join("; ")}. Neem sneeuwkettingen mee en reken op extra reistijd.</div>`;
    } else {
      warn = `<div class="road-ok">🚗 Volgens het weermodel geen sneeuw in het dal de komende 3 dagen.</div>`;
    }
    const detail = `<p class="muted">Verwachte sneeuw in het dal (630 m): ${days
      .map((d) => `${weekday(d.t)} ${Math.round(d.valley)} cm`)
      .join(" · ")}.</p>`;
    warn += detail;
    const t = Math.floor(Date.now() / 60000);
    const cams = [1, 2, 3, 4, 5, 6]
      .map(
        (n) => `<figure class="road-cam"><img loading="lazy" src="https://webcams.tirol.gv.at/ftpb169/aktuell/cam${n}.jpg?v=${t}"
          alt="B169 camera ${n}" onerror="this.closest('figure').remove()"><figcaption>B169, camera ${n}</figcaption></figure>`
      )
      .join("");
    $("traffic-body").innerHTML = `${warn}
      <div class="road-cams">${cams}</div>`;
  }

  // ---------- Offline ----------

  function offlineBanner() {
    $("offline").hidden = navigator.onLine;
  }
  window.addEventListener("online", () => {
    offlineBanner();
    loadAll();
  });
  window.addEventListener("offline", offlineBanner);
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});

  // ---------- Tabs ----------

  const TABS = ["vandaag", "sneeuw", "pistes", "webcams", "links"];
  function showTab(name, push) {
    if (!TABS.includes(name)) name = "vandaag";
    document.querySelectorAll(".tab-panel").forEach((p) => (p.hidden = p.dataset.tab !== name));
    document.querySelectorAll(".tabbar button").forEach((b) => {
      const on = b.dataset.tab === name;
      b.classList.toggle("active", on);
      if (on) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    });
    if (push && location.hash !== "#" + name) history.replaceState(null, "", "#" + name);
    window.scrollTo(0, 0);
  }
  document.querySelectorAll(".tabbar button").forEach((b) =>
    b.addEventListener("click", () => showTab(b.dataset.tab, true))
  );
  window.addEventListener("hashchange", () => showTab(location.hash.slice(1)));

  // ---------- Links ----------

  function renderLinks() {
    $("links-body").innerHTML = (cfg.links || [])
      .map((g) => `<section class="card"><h2>${esc(g.group)}</h2><div class="links">${g.items
        .map((l) => {
          if (l.action === "whatsnew")
            return `<button type="button" class="link link-btn" data-action="whatsnew"><strong>${esc(l.title)}</strong><span>${esc(l.sub)}</span></button>`;
          if (l.ios) l = { ...l, href: /Android/i.test(navigator.userAgent) ? l.android : l.ios };
          const ext = l.href.startsWith("http") ? ' target="_blank" rel="noopener"' : "";
          return `<a class="link" href="${esc(l.href)}"${ext}><strong>${esc(l.title)}</strong><span>${esc(l.sub)}</span></a>`;
        })
        .join("")}</div></section>`)
      .join("");
  }

  // ---------- Wat is nieuw (leest RELEASE_NOTES.md) ----------

  function notesToHtml(md) {
    const bold = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
    let html = "", inList = false;
    for (const line of md.split("\n")) {
      if (line.startsWith("# ") || !line.trim()) continue;
      const item = line.startsWith("- ");
      if (inList && !item) { html += "</ul>"; inList = false; }
      if (line.startsWith("## ")) html += `<h3>${bold(line.slice(3))}</h3>`;
      else if (item) { if (!inList) { html += "<ul>"; inList = true; } html += `<li>${bold(line.slice(2))}</li>`; }
      else html += `<p class="muted">${bold(line)}</p>`;
    }
    return html + (inList ? "</ul>" : "");
  }

  async function loadWhatsNew() {
    try {
      const res = await fetch("RELEASE_NOTES.md", { cache: "no-cache" });
      if (!res.ok) throw new Error(res.status);
      const md = await res.text();
      const version = (md.match(/^## Versie ([\d.]+)/m) || [])[1];
      $("whatsnew-body").innerHTML = notesToHtml(md);
      if (version) {
        $("whatsnew-version").textContent = ` · versie ${version}`;
        $("whatsnew-dot").hidden = localStorage.getItem("seenVersion") === version;
        $("whatsnew-open").dataset.version = version;
      }
    } catch {
      $("whatsnew-body").innerHTML = `<span class="error">Release notes konden niet geladen worden.</span>`;
    }
  }
  function openWhatsNew() {
    $("whatsnew").showModal();
    const v = $("whatsnew-open").dataset.version;
    if (v) localStorage.setItem("seenVersion", v);
    $("whatsnew-dot").hidden = true;
  }
  $("whatsnew-open").addEventListener("click", openWhatsNew);
  $("links-body").addEventListener("click", (e) => {
    if (e.target.closest('[data-action="whatsnew"]')) openWhatsNew();
  });
  $("whatsnew-close").addEventListener("click", () => $("whatsnew").close());
  $("whatsnew").addEventListener("click", (e) => { if (e.target === $("whatsnew")) $("whatsnew").close(); });

  // ---------- Start ----------

  function stamp() {
    $("updated").textContent =
      "Bijgewerkt om " + new Date().toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit", timeZone: TZ });
  }

  async function loadAll() {
    await Promise.all([loadWeather(), loadSnowpack(), loadSnow(), loadLifts(), loadAvalanche(), loadScore()]);
    stamp();
  }

  showTab(location.hash.slice(1));
  offlineBanner();
  renderSummary();
  loadWebcams();
  renderRoutes();
  renderSkiRoute();
  // Pistekaart: eerst een laag erover, zodat je over de kaart heen de pagina kunt scrollen. Tik = kaart gebruiken.
  $("pistemap-cover")?.addEventListener("click", (e) => { e.currentTarget.hidden = true; });
  renderLinks();
  loadWhatsNew();
  loadAll();
  // Elke 15 minuten verversen als de app open staat
  setInterval(loadAll, 15 * 60 * 1000);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") loadAll();
  });
})();

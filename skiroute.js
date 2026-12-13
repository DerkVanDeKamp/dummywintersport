// Routeplanner op de berg: kortste route (in minuten) over liften en pistes.
// Netwerk komt uit data/ski-network.json (OpenStreetMap, gemaakt met scripts/ski-network.mjs).
// Live open/dicht komt uit Intermaps. Werkt in de browser (window.SkiRoute) en in Node (tests).
(function (root) {
  // Snelheden in meter per seconde en wachttijd per lift in seconden
  const LIFT_SPEED = { gondola: 5.5, cable_car: 10, mixed_lift: 5, chair_lift: 5, "t-bar": 3, "j-bar": 3, platter: 3, drag_lift: 3, rope_tow: 2 };
  const LIFT_WAIT = { cable_car: 300, rope_tow: 30 };
  const PISTE_SPEED = { easy: 6, intermediate: 7, difficult: 6, ski_route: 4 };
  const WALK_SPEED = 1.2;
  const LEVEL = { easy: 1, intermediate: 2, difficult: 3, ski_route: 3 };

  function liftLabel(e) {
    return e.n || "Lift";
  }

  // Live status: Intermaps-lijst omzetten naar opzoektabellen
  function statusIndex(live) {
    const lift = new Map();
    for (const l of (live && live.lifts) || []) lift.set(String(l.id).replace(/^L_/, ""), l.status);
    // Pistes per nummer ("33 Knorren" -> "33"), met de moeilijkheid erbij
    const piste = new Map();
    for (const s of (live && live.slopes) || []) {
      const m = String(s.name || "").match(/^(\d+[a-z]?)\b/i);
      if (!m) continue;
      const k = m[1].toLowerCase();
      if (!piste.has(k)) piste.set(k, []);
      piste.get(k).push(s);
    }
    return { lift, piste, known: !!(live && live.lifts && live.lifts.length) };
  }

  function liftStatus(e, idx) {
    if (!idx.known) return "unknown";
    if (!e.im) return "unknown";
    return idx.lift.get(String(e.im)) || "unknown";
  }
  function pisteStatus(e, idx) {
    if (!idx.known || !e.r) return "unknown";
    const list = idx.piste.get(e.r);
    if (!list) return "unknown";
    const same = list.filter((s) => s.difficulty === e.d);
    const pick = same.length ? same : list;
    return pick.some((s) => s.status === "open") ? "open" : "closed";
  }

  // opts: { maxLevel: 1|2|3, ignoreStatus: bool }
  function buildGraph(net, idx, opts) {
    const adj = net.nodes.map(() => []);
    for (const e of net.edges) {
      let cost;
      if (e.k === "l") {
        if (!opts.ignoreStatus && liftStatus(e, idx) === "closed") continue;
        cost = e.m / (LIFT_SPEED[e.t] || 4) + (LIFT_WAIT[e.t] ?? 120);
      } else if (e.k === "p") {
        if ((LEVEL[e.d] || 1) > opts.maxLevel) continue;
        if (!opts.ignoreStatus && pisteStatus(e, idx) === "closed") continue;
        cost = e.m / (PISTE_SPEED[e.d] || 6);
      } else {
        cost = e.m / WALK_SPEED + 10;
      }
      adj[e.a].push({ to: e.b, cost, e });
    }
    return adj;
  }

  function dijkstra(adj, from, targets) {
    const n = adj.length;
    const dist = new Float64Array(n).fill(Infinity);
    const prev = new Array(n).fill(null);
    const done = new Uint8Array(n);
    const want = new Set(targets);
    for (const f of from) dist[f.node] = f.cost || 0;
    // Eenvoudige binaire heap
    const heap = from.map((f) => [f.cost || 0, f.node]);
    const up = (i) => { while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const down = (i) => { for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } };
    heap.sort((a, b) => a[0] - b[0]);
    while (heap.length) {
      const [d, u] = heap[0];
      const last = heap.pop();
      if (heap.length) { heap[0] = last; down(0); }
      if (done[u]) continue;
      done[u] = 1;
      if (want.has(u)) {
        const path = [];
        for (let x = u; prev[x]; x = prev[x].from) path.push(prev[x].e);
        return { cost: d, path: path.reverse(), end: u };
      }
      for (const { to, cost, e } of adj[u]) {
        const nd = d + cost;
        if (nd < dist[to]) { dist[to] = nd; prev[to] = { from: u, e }; heap.push([nd, to]); up(heap.length - 1); }
      }
    }
    return null;
  }

  function addPart(step, d, m) {
    step.m += m;
    step.parts[d] = (step.parts[d] || 0) + m;
  }
  function mergeParts(a, b) {
    a.m += b.m;
    for (const [d, m] of Object.entries(b.parts)) a.parts[d] = (a.parts[d] || 0) + m;
  }
  // Kleur van een stap = de kleur van het langste deel; een korter, zwaarder stuk noemen we apart.
  function finishPiste(s) {
    const byLen = Object.entries(s.parts).sort((x, y) => y[1] - x[1]);
    s.d = byLen[0][0];
    const hardest = Object.keys(s.parts).sort((x, y) => (LEVEL[y] || 1) - (LEVEL[x] || 1))[0];
    s.harder = (LEVEL[hardest] || 1) > (LEVEL[s.d] || 1) ? hardest : null;
    return s;
  }

  // Opeenvolgende stukken samenvoegen tot leesbare stappen
  function toSteps(path, idx) {
    const steps = [];
    for (const e of path) {
      const last = steps[steps.length - 1];
      if (e.k === "l") {
        if (last && last.kind === "lift" && last.im && last.im === e.im) { last.m += e.m; continue; }
        steps.push({ kind: "lift", name: liftLabel(e), im: e.im, m: e.m, t: e.t, status: liftStatus(e, idx),
          secs: e.m / (LIFT_SPEED[e.t] || 4) });
      } else if (e.k === "p") {
        const key = e.r || e.n || "";
        if (last && last.kind === "piste" && (last.key === key || (!key && !last.key)) && last.d === e.d) { addPart(last, e.d, e.m); continue; }
        // Naamloos stukje tussen twee stukken van dezelfde piste: bij de vorige optellen
        if (last && last.kind === "piste" && !key && e.m < 250) { addPart(last, e.d, e.m); continue; }
        // Naam uit Intermaps als OpenStreetMap alleen het nummer heeft ("13" -> "Tappental")
        let name = e.n;
        if (!name && e.r && idx.piste.has(e.r)) name = String(idx.piste.get(e.r)[0].name).replace(/^\d+[a-z]?\s*/i, "") || null;
        steps.push({ kind: "piste", key, ref: e.r, name, d: e.d, m: e.m, parts: { [e.d]: e.m }, status: pisteStatus(e, idx) });
      } else {
        if (last && last.kind === "walk") { last.m += e.m; continue; }
        steps.push({ kind: "walk", m: e.m });
      }
    }
    // Korte loopstukjes (instappen, uitstappen) niet tonen
    let list = steps.filter((s) => !(s.kind === "walk" && s.m < 120));
    // Korte pistestukjes (< 150 m) bij de piste ervoor of erna optellen. De kleur wordt de zwaarste
    // van de twee, zodat een kort rood stukje in een blauwe route niet verdwijnt.
    for (let changed = true; changed; ) {
      changed = false;
      for (let i = 0; i < list.length; i++) {
        const s = list[i];
        if (s.kind !== "piste" || s.m >= 150) continue;
        const prev = list[i - 1], next = list[i + 1];
        const into = prev && prev.kind === "piste" ? prev : next && next.kind === "piste" ? next : null;
        if (!into) continue;
        mergeParts(into, s);
        if (s.status === "closed") into.status = "closed";
        list.splice(i, 1);
        changed = true;
        break;
      }
      // Twee stappen achter elkaar met dezelfde piste samenvoegen
      for (let i = 1; i < list.length; i++) {
        const a = list[i - 1], b = list[i];
        if (a.kind === "piste" && b.kind === "piste" && a.key && a.key === b.key) {
          mergeParts(a, b); list.splice(i, 1); changed = true; break;
        }
      }
    }
    return list.map((x) => (x.kind === "piste" ? finishPiste(x) : x));
  }

  function route(net, live, from, to, opts) {
    const idx = statusIndex(live);
    const adj = buildGraph(net, idx, opts);
    const r = dijkstra(adj, from, to);
    if (!r) return null;
    return { minutes: Math.max(1, Math.round(r.cost / 60)), steps: toSteps(r.path, idx), end: r.end, path: r.path };
  }

  // Waarom geen route? Probeer zonder kleurfilter en zonder open/dicht.
  function explain(net, live, from, to, opts) {
    if (opts.maxLevel < 3 && route(net, live, from, to, { ...opts, maxLevel: 3 })) return "colour";
    if (route(net, live, from, to, { ...opts, ignoreStatus: true })) return "closed";
    if (route(net, live, from, to, { maxLevel: 3, ignoreStatus: true })) return "both";
    return "none";
  }

  const dist = (a, b) => Math.hypot((a[1] - b[1]) * 75500, (a[0] - b[0]) * 111200);
  // Dichtstbijzijnde punten van het netwerk bij een GPS-positie (meerdere, met looptijd als startkosten)
  function nearestStarts(net, lat, lon, max = 400) {
    const out = [];
    net.nodes.forEach((p, i) => { const d = dist([lat, lon], p); if (d <= max) out.push({ node: i, cost: d / WALK_SPEED, d }); });
    out.sort((a, b) => a.d - b.d);
    return out.slice(0, 12);
  }

  // Plekken om uit te kiezen: dal- en bergstations van liften (per lift één keer) en hutten
  function places(net) {
    const lifts = new Map();
    for (const e of net.edges) {
      if (e.k !== "l") continue;
      const key = e.im || e.n;
      if (!lifts.has(key)) lifts.set(key, { name: e.n, bottom: [], top: [] });
      lifts.get(key).bottom.push(e.a);
      lifts.get(key).top.push(e.b);
    }
    // Bij liften in stukken (Möslbahn): dalstation = eerste stuk, bergstation = laatste stuk
    const list = [...lifts.values()].map((l) => {
      // Instappen kan bij elk stuk (ook bij een middenstation), uitstappen bovenaan
      const tops = l.top.filter((t) => !l.bottom.includes(t));
      return { name: l.name.replace(/ \(eerste stuk\)$/, ""), bottom: l.bottom, top: tops.length ? tops : l.top };
    });
    // Liften met dezelfde naam (twee stukken) samenvoegen
    const byName = new Map();
    for (const l of list) {
      if (!byName.has(l.name)) byName.set(l.name, l);
      else { const x = byName.get(l.name); x.bottom.push(...l.bottom); x.top.push(...l.top); }
    }
    const sorted = [...byName.values()].sort((a, b) => a.name.localeCompare(b.name, "de", { numeric: true }));
    // Kinderliftjes en oefenliftjes niet in de keuzelijst (wel in het netwerk)
    const main = sorted.filter((l) => !/übungs|kinder|baby|minilift|penkenkuli|sleeplift/i.test(l.name));
    // Dalliften: gondel of kabelbaan met het dalstation onder 1300 m. Daar kun je mee naar beneden.
    const valley = sorted.filter((l) => {
      const e = net.edges.find((x) => x.k === "l" && x.n === l.name);
      return e && (e.t === "gondola" || e.t === "cable_car") && l.bottom.some((b) => (net.nodes[b][2] ?? 9999) < 1300);
    });
    return { lifts: main, valley, huts: net.huts || [] };
  }

  const api = { route, explain, nearestStarts, places, statusIndex, LEVEL };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SkiRoute = api;
})(typeof window !== "undefined" ? window : globalThis);

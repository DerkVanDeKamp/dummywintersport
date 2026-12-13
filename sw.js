// Service worker: de app opent ook zonder bereik (gondel, hut).
// App-bestanden: eerst netwerk, anders uit de cache. Data (weer, lawine, liften): idem,
// zodat je offline de laatst opgehaalde gegevens ziet.
const CACHE = "wintersport-v50";
const SHELL = ["./", "index.html", "style.css", "config.js", "skiroute.js", "app.js", "data/ski-network.json", "manifest.webmanifest", "icon.svg", "RELEASE_NOTES.md"];
const DATA_HOSTS = ["api.open-meteo.com", "previous-runs-api.open-meteo.com", "static.avalanche.report", "liftradar.eu", "zillertal.intermaps.com"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  const isShell = url.origin === self.location.origin;
  const isData = DATA_HOSTS.includes(url.hostname);
  if (!isShell && !isData) return; // webcams en wind-widget niet cachen

  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(e.request).then((hit) => hit || Response.error()))
  );
});

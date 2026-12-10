const CACHE = "penampil-gambar-v1";
const ASSETS = ["./", "./index.html", "./manifest.json", "./icon.svg", "./sw.js"];

/* Install: cache aset inti */
self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(ASSETS.map(url => cache.add(url).catch(() => {})));
  })());
  self.skipWaiting();
});

/* Activate: hapus cache lama */
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

/* Fetch: cache-first + revalidate */
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(req, { ignoreSearch: true });

    if (cached) {
      fetch(req).then(res => {
        if (res.ok && res.type === "basic") cache.put(req, res.clone());
      }).catch(() => {});
      return cached;
    }

    try {
      const res = await fetch(req);
      if (res.ok && res.type === "basic") cache.put(req, res.clone());
      return res;
    } catch (err) {
      if (req.mode === "navigate") {
        const fb = await cache.match("./index.html") || await cache.match("./");
        if (fb) return fb;
      }
      return new Response("Offline", { status: 503, statusText: "Offline" });
    }
  })());
});

self.addEventListener("message", (e) => {
  if (e.data === "SKIP_WAITING") self.skipWaiting();
});

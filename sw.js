/* ============================================================
   Service Worker — Penampil Gambar PWA
   Strategi: cache-first + background update + offline fallback
   ============================================================ */

const CACHE = "penampil-gambar-v1";
const ASSETS = ["./", "./index.html", "./sw.js"];

/* ---------- Install: simpan aset inti ---------- */
self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(
      ASSETS.map((url) =>
        cache.add(url).catch(() => {
          /* biarkan gagal 1 aset agar aset lain tetap masuk cache */
        })
      )
    );
  })());
  self.skipWaiting();
});

/* ---------- Activate: hapus cache lama ---------- */
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))
    );
    await self.clients.claim();
  })());
});

/* ---------- Fetch: cache-first + revalidate ---------- */
self.addEventListener("fetch", (event) => {
  const req = event.request;

  // Hanya tangani GET same-origin
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(req, { ignoreSearch: true });

    if (cached) {
      // update di background (stale-while-revalidate)
      fetch(req).then((res) => {
        if (res.ok && res.type === "basic") {
          cache.put(req, res.clone());
        }
      }).catch(() => {});
      return cached;
    }

    try {
      const res = await fetch(req);
      if (res.ok && res.type === "basic") {
        cache.put(req, res.clone());
      }
      return res;
    } catch (err) {
      // Fallback offline
      if (req.mode === "navigate") {
        const fallback = await cache.match("./index.html")
                     || await cache.match("./");
        if (fallback) return fallback;
      }
      return new Response("Offline", {
        status: 503,
        statusText: "Offline",
        headers: { "Content-Type": "text/plain; charset=utf-8" }
      });
    }
  })());
});

/* ---------- Pesan dari halaman (opsional) ---------- */
self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});
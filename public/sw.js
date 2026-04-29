// Minimal service worker for Kütusehind.ee.
// Strategy:
//   - HTML pages       → network-first  (so admin/crowd price updates land
//                                        on the next refresh, never stale)
//   - /api/* and /admin → bypass the SW completely
//   - OSM tiles        → cache after fetch (offline-friendly + saves data)
//   - Static assets    → cache-first (Next.js fingerprints filenames)

const VERSION = "v2";
const CACHE_NAME = `ahto-${VERSION}`;
const TILES_CACHE = `ahto-tiles-${VERSION}`;

const STATIC_ASSETS = [
  "/manifest.webmanifest",
  "/icon-192.png",
  "/icon-512.png",
  "/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_ASSETS).catch(() => {})),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== CACHE_NAME && k !== TILES_CACHE)
          .map((k) => caches.delete(k)),
      ),
    ),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);

  // Never touch API or admin — always go to the network.
  if (
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/admin")
  ) {
    return;
  }

  // HTML page navigation → network-first. This is the fix for stale prices:
  // admin updates land on the very next refresh because the SW prefers a
  // fresh fetch and only falls back to cache when the network is offline.
  const isHtml =
    req.mode === "navigate" ||
    (req.headers.get("accept") ?? "").includes("text/html");
  if (isHtml) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() =>
          caches.match(req).then((c) => c ?? caches.match("/")),
        ),
    );
    return;
  }

  // OSM tile servers → cache after fetch (read-through cache).
  if (url.hostname.endsWith("openstreetmap.org")) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(TILES_CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() =>
          caches.match(req).then((c) => c ?? Response.error()),
        ),
    );
    return;
  }

  // Static assets (JS, CSS, images, fonts) → cache-first.
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req)
        .then((res) => {
          if (res.ok && url.origin === self.location.origin) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match("/"));
    }),
  );
});

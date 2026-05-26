// Service Worker for Buffalo Projects PWA — KILL SWITCH
//
// The previous SW (v2) shipped a CacheFirst strategy for /_next/static
// chunks. After deploys, browsers held onto stale JS chunks whose IDs
// no longer matched the freshly-served HTML, leaving navigation dead
// for users with the old SW installed.
//
// This replacement does the minimum to recover those installs: claim
// the client, drop every cache, then unregister. The next load is
// served by the network as if no SW had ever existed.
//
// When the PWA comes back, it needs:
//  - a CACHE_VERSION sourced from the build (not hand-edited)
//  - a NetworkFirst strategy for _next/static (chunk URLs are hashed
//    so this is safe and avoids the stale-chunk failure mode)
//  - an explicit reload flow when a new SW takes control

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.map((key) => caches.delete(key)))),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
      await self.registration.unregister();
      const clients = await self.clients.matchAll({ type: "window" });
      for (const client of clients) {
        client.navigate(client.url).catch(() => {
          /* navigation might be blocked; ignore */
        });
      }
    })(),
  );
});

// Do not intercept any fetches — let the browser do its thing.
self.addEventListener("fetch", () => {});

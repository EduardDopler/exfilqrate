// Service worker for exfilqrate (US-007: offline-capable PWA caching;
// US-010: non-blocking update).
// See arc42 04_solution_strategy.adoc, "Service Worker Resource Cache".
//
// Strategy: network-first, falling back to the cache when the network is
// unreachable. Preferring the network whenever possible means a fresh app
// or protocol version is never masked by a stale cached response — the
// cache only serves content once the device is offline.
//
// Kept as plain JS (not TypeScript): it runs in the separate service-worker
// global scope, not the app's DOM bundle, so it stays outside the project's
// `tsc --noEmit` program rather than requiring a second, conflicting `lib`.

const CACHE_NAME = "exfilqrate-runtime-v1";

self.addEventListener("install", () => {
  // No self.skipWaiting() here: the very first install still activates
  // immediately (there's no existing controller to replace), but a later
  // update deliberately stays "waiting" until the page asks it to take
  // over via the SKIP_WAITING message below — the app only sends that
  // message once the user opts into a non-blocking update prompt (US-010).
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const cacheNames = await caches.keys();
      await Promise.all(
        cacheNames
          .filter((name) => name !== CACHE_NAME)
          .map((name) => caches.delete(name)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;

  if (request.method !== "GET" || !request.url.startsWith(self.location.origin)) {
    return;
  }

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const response = await fetch(request);
        await cache.put(request, response.clone());
        return response;
      } catch (error) {
        const cached = await cache.match(request);
        if (cached) {
          return cached;
        }
        throw error;
      }
    })(),
  );
});

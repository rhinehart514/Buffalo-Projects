// Service Worker for Buffalo Projects PWA
// Version 2.0.0 - PWA Infrastructure

if (
  self.location.hostname === "localhost" ||
  self.location.hostname === "127.0.0.1"
) {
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
      caches
        .keys()
        .then((keys) => Promise.all(keys.map((key) => caches.delete(key))))
        .then(() => self.registration.unregister())
        .then(() => self.clients.claim()),
    );
  });

  self.addEventListener("fetch", () => {});
} else {
  const CACHE_VERSION = "v2";
  const STATIC_CACHE = `buffalo-static-${CACHE_VERSION}`;
  const DYNAMIC_CACHE = `buffalo-dynamic-${CACHE_VERSION}`;
  const API_CACHE = `buffalo-api-${CACHE_VERSION}`;
  const IMAGE_CACHE = `buffalo-images-${CACHE_VERSION}`;

  // Core files to pre-cache for offline use
  const PRECACHE_ASSETS = [
    "/",
    "/dashboard",
    "/dashboard/log",
    "/offline",
    "/manifest.json",
  ];

  // API timeout for NetworkFirst strategy (ms)
  const API_TIMEOUT = 10000;

  // Cache expiration settings (seconds)
  const CACHE_MAX_AGE = {
    api: 5 * 60, // 5 minutes
    images: 30 * 24 * 60 * 60, // 30 days
    static: 365 * 24 * 60 * 60, // 1 year
  };

  // Install event - pre-cache static assets
  self.addEventListener("install", (event) => {
    console.log("[SW] Installing...");

    event.waitUntil(
      caches
        .open(STATIC_CACHE)
        .then((cache) => {
          console.log("[SW] Pre-caching app shell");
          return cache.addAll(PRECACHE_ASSETS);
        })
        .catch((error) => {
          console.error("[SW] Pre-cache failed:", error);
        }),
    );

    // Activate immediately
    self.skipWaiting();
  });

  // Activate event - clean up old caches
  self.addEventListener("activate", (event) => {
    console.log("[SW] Activating...");

    event.waitUntil(
      caches.keys().then((cacheNames) => {
        return Promise.all(
          cacheNames
            .filter((name) => {
              // Remove old version caches
              return (
                name.startsWith("buffalo-") && !name.endsWith(CACHE_VERSION)
              );
            })
            .map((name) => {
              console.log("[SW] Removing old cache:", name);
              return caches.delete(name);
            }),
        );
      }),
    );

    // Take control immediately
    self.clients.claim();
  });

  // Fetch event - route requests to appropriate strategy
  self.addEventListener("fetch", (event) => {
    const { request } = event;
    const url = new URL(request.url);

    // Skip non-GET requests
    if (request.method !== "GET") {
      return;
    }

    // Skip external requests
    if (!url.origin.includes(self.location.origin)) {
      // Exception: Google Fonts
      if (
        url.hostname === "fonts.googleapis.com" ||
        url.hostname === "fonts.gstatic.com"
      ) {
        event.respondWith(cacheFirst(request, STATIC_CACHE));
        return;
      }
      return;
    }

    // API requests: NetworkFirst with timeout
    if (url.pathname.startsWith("/api/")) {
      event.respondWith(
        networkFirstWithTimeout(request, API_CACHE, API_TIMEOUT),
      );
      return;
    }

    // Images: StaleWhileRevalidate
    if (isImageRequest(request)) {
      event.respondWith(staleWhileRevalidate(request, IMAGE_CACHE));
      return;
    }

    // Static assets (JS/CSS): CacheFirst
    if (isStaticAsset(request)) {
      event.respondWith(cacheFirst(request, STATIC_CACHE));
      return;
    }

    // App shell / HTML: NetworkFirst
    event.respondWith(networkFirst(request, DYNAMIC_CACHE));
  });

  // Background sync handler
  self.addEventListener("sync", (event) => {
    console.log("[SW] Background sync:", event.tag);

    if (event.tag === "buffalo-sync") {
      event.waitUntil(processPendingOperations());
    }
  });

  // Push notification handler
  self.addEventListener("push", (event) => {
    const data = event.data?.json() || {};
    const options = {
      body: data.body || "New update from Buffalo",
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      vibrate: [100, 50, 100],
      data: {
        url: data.url || "/dashboard",
        timestamp: Date.now(),
      },
      actions: data.actions || [],
    };

    event.waitUntil(
      self.registration.showNotification(data.title || "Buffalo", options),
    );
  });

  // Notification click handler
  self.addEventListener("notificationclick", (event) => {
    event.notification.close();

    const url = event.notification.data?.url || "/dashboard";

    event.waitUntil(
      clients.matchAll({ type: "window" }).then((clientList) => {
        // Focus existing window if open
        for (const client of clientList) {
          if (client.url.includes(url) && "focus" in client) {
            return client.focus();
          }
        }
        // Open new window
        if (clients.openWindow) {
          return clients.openWindow(url);
        }
      }),
    );
  });

  // --- Caching Strategies ---

  // CacheFirst: Return cached, fallback to network
  async function cacheFirst(request, cacheName) {
    const cache = await caches.open(cacheName);
    const cached = await cache.match(request);

    if (cached) {
      return cached;
    }

    try {
      const response = await fetch(request);
      if (response.ok) {
        cache.put(request, response.clone());
      }
      return response;
    } catch (error) {
      return offlineFallback(request);
    }
  }

  // NetworkFirst: Try network, fallback to cache
  async function networkFirst(request, cacheName) {
    const cache = await caches.open(cacheName);

    try {
      const response = await fetch(request);
      if (response.ok) {
        cache.put(request, response.clone());
      }
      return response;
    } catch (error) {
      const cached = await cache.match(request);
      if (cached) {
        return cached;
      }
      return offlineFallback(request);
    }
  }

  // NetworkFirst with timeout: Try network with timeout, fallback to cache
  async function networkFirstWithTimeout(request, cacheName, timeout) {
    const cache = await caches.open(cacheName);

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeout);

      const response = await fetch(request, { signal: controller.signal });
      clearTimeout(timeoutId);

      if (response.ok) {
        cache.put(request, response.clone());
      }
      return response;
    } catch (error) {
      const cached = await cache.match(request);
      if (cached) {
        return cached;
      }

      // Return JSON error for API requests
      return new Response(
        JSON.stringify({
          error: "Offline",
          message: "Unable to fetch data. Please check your connection.",
          cached: false,
        }),
        {
          status: 503,
          headers: { "Content-Type": "application/json" },
        },
      );
    }
  }

  // StaleWhileRevalidate: Return cached immediately, update in background
  async function staleWhileRevalidate(request, cacheName) {
    const cache = await caches.open(cacheName);
    const cached = await cache.match(request);

    const fetchPromise = fetch(request)
      .then((response) => {
        if (response.ok) {
          cache.put(request, response.clone());
        }
        return response;
      })
      .catch(() => null);

    return cached || (await fetchPromise) || offlineFallback(request);
  }

  // --- Helpers ---

  function isImageRequest(request) {
    const url = new URL(request.url);
    return /\.(jpg|jpeg|gif|png|svg|ico|webp)$/i.test(url.pathname);
  }

  function isStaticAsset(request) {
    const url = new URL(request.url);
    return /\.(js|css|woff|woff2|ttf|eot)$/i.test(url.pathname);
  }

  async function offlineFallback(request) {
    // For navigation requests, show offline page
    if (request.mode === "navigate") {
      const cache = await caches.open(STATIC_CACHE);
      const offline = await cache.match("/offline");
      if (offline) {
        return offline;
      }
    }

    // Generic offline response
    return new Response("Offline - Please check your connection", {
      status: 503,
      statusText: "Service Unavailable",
      headers: { "Content-Type": "text/plain" },
    });
  }

  // Process pending operations from IndexedDB
  async function processPendingOperations() {
    // This communicates with the main thread to process the queue
    const clients = await self.clients.matchAll();
    for (const client of clients) {
      client.postMessage({ type: "PROCESS_SYNC_QUEUE" });
    }
  }

  console.log("[SW] Service worker loaded");
}

// Peyrang web build — service worker (B2C wwwroot/sw.js, adapted to the single-page app).
// Hashed bundles and assets: cache first. Public catalog API and images: network first with a copy for
// offline browsing. Pages: network first, the last app shell when offline.
// Signed-in pages (account, payment) and private data (wallet, orders, profile) are never stored.
const VERSION = "peyrang-mobile-v1";
const STATIC_CACHE = `${VERSION}-static`;
const API_CACHE = `${VERSION}-api`;
const SHELL_CACHE = `${VERSION}-shell`;

self.addEventListener("install", (event) => {
  // The worker script sits at the root of the app, whatever path prefix it is served from
  const base = new URL(self.location.href).pathname.replace(/sw\.js$/, "");
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll([base, `${base}manifest.webmanifest`, `${base}icons/icon-192.png`]))
      .catch(() => undefined)
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => !key.startsWith(VERSION)).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

const networkFirst = (request, cacheName, putWhenOk) =>
  fetch(request)
    .then((response) => {
      if (putWhenOk(response)) {
        const copy = response.clone();
        caches.open(cacheName).then((cache) => cache.put(request, copy));
      }
      return response;
    })
    .catch(() => caches.match(request).then((hit) => hit || caches.match(new URL("./index.html", self.location.href))));

const cacheFirst = (request) =>
  caches.match(request).then(
    (hit) =>
      hit ||
      fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(STATIC_CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      })
  );

const staleWhileRevalidate = (request) =>
  caches.match(request).then((hit) => {
    const network = fetch(request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(STATIC_CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() => hit);
    return hit || network;
  });

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  const path = url.pathname;

  if (request.mode === "navigate") {
    // The app shell is public; signed-in pages are always asked from the network
    if (/\/(account|payment|auth)(\/|$)/.test(path)) return;
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok && response.headers.get("content-type")?.includes("text/html")) {
            const copy = response.clone();
            caches.open(SHELL_CACHE).then((cache) => cache.put(new URL("./index.html", self.location.href), copy));
          }
          return response;
        })
        .catch(() => caches.match(new URL("./index.html", self.location.href)))
    );
    return;
  }

  if (path.includes("/api/")) {
    // Balances, orders and profiles must always be fresh
    if (/\/api\/v1\/(public|lookups)(\/|$)/.test(path) && !path.includes("/wallet") && !path.includes("/client/orders")) {
      event.respondWith(networkFirst(request, API_CACHE, (response) => response.ok));
    }
    return;
  }

  if (path.includes("/media-proxy")) {
    event.respondWith(staleWhileRevalidate(request));
    return;
  }

  // Bundles under /_expo/ and hashed files under /assets/ never change for a given address
  if (path.includes("/_expo/") || path.includes("/assets/")) {
    event.respondWith(cacheFirst(request));
    return;
  }
  if (/\.(woff2?|ttf|png|jpe?g|webp|svg|ico|css)$/i.test(path)) {
    event.respondWith(staleWhileRevalidate(request));
  }
});

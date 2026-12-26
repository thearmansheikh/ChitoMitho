/*
 * Chitto Mitho service worker.
 *
 * It does two small things: shows the offline page when the phone has no signal, and keeps the site's own
 * static files (styles, scripts, pictures) so a page that was opened once opens again on a weak connection.
 *
 * Deliberately NOT cached: every page's HTML (so prices, opening hours and sold-out dishes are always the
 * ones on the server), the basket, the admin, the API, and anything with a query string. Orders never touch
 * this cache, and no request leaves the site's own address.
 */
const VERSION = "cm-v1";
const OFFLINE = "/offline";
const SHELL = [OFFLINE, "/icons/icon-192.png", "/icons/logo.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(VERSION).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()).catch(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // Never held: the admin, the basket, the API, the "order again" lookup, or any search/query address.
  if (url.search) return;
  if (/^\/(admin|api|basket|reorder|track)(\/|$)/.test(url.pathname)) return;

  // A page: always from the network (prices and hours must be current), the offline page when there is no signal.
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).catch(() =>
        caches.match(OFFLINE).then((hit) => hit || new Response("Offline", { status: 503, headers: { "content-type": "text/plain" } })),
      ),
    );
    return;
  }

  // Static files: hashed by Next for scripts and styles, and pictures that do not change. Cache first, then network.
  const isStatic = /^\/_next\/static\//.test(url.pathname) || /\.(png|jpg|jpeg|webp|avif|svg|ico|woff2?)$/.test(url.pathname);
  if (!isStatic) return;
  event.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res && res.ok && res.type === "basic") {
            const copy = res.clone();
            caches.open(VERSION).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        }),
    ),
  );
});

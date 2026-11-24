/* KindredKeeper service worker. Hand-written, no dependencies.
 * scripts/build-sw.mjs fills in the two placeholders below after `next build` and writes public/sw.js.
 *
 * Strategy (latency first, everything local):
 *  - install: precache the shell, icons and every built static asset, so the app works offline after one visit.
 *  - navigations: network first, but a slow network (3 s) falls back to the cached shell, and a failed one too.
 *  - same-origin assets: cache first, so repeat loads never wait on the network.
 *  - never touches other origins, /lab or /sw.js itself. Nothing here sends character data anywhere.
 *  - an updated worker waits; the page asks it to take over with { type: "SKIP_WAITING" }.
 */
const CACHE = "kk-__BUILD_ID__";
const PRECACHE = __PRECACHE__;
const NAVIGATION_TIMEOUT_MS = 3000;
const CACHEABLE = /^\/(_next\/static\/|icons\/|favicon\.ico$|manifest\.webmanifest$)/;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(PRECACHE.map((url) => new Request(url, { cache: "reload" })))),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith("kk-") && key !== CACHE) await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === "/sw.js" || url.pathname.startsWith("/lab")) return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request));
  } else if (CACHEABLE.test(url.pathname)) {
    event.respondWith(cacheFirst(request));
  }
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  const network = fetch(request).then(async (response) => {
    if (response.ok && new URL(request.url).pathname === "/") await cache.put("/", response.clone());
    return response;
  });
  network.catch(() => {}); // a late failure after the timeout must not surface as unhandled
  const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error("slow")), NAVIGATION_TIMEOUT_MS));
  try {
    return await Promise.race([network, timeout]);
  } catch {
    const shell = await cache.match("/");
    if (shell) return shell;
    return network.catch(() => Response.error());
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

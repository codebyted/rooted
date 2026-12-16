// Rooted's service worker. It keeps every file of the app on the device so it opens and
// works with no internet, the way the Android app does. The build fills in PRECACHE: the list
// of files and a hash of each one (offline/sw-plugin.ts).
const PRECACHE = __PRECACHE__;
const CACHE = "rooted-precache-v1";
const KEYS = new Map(PRECACHE.map(({ url, rev }) => [url, `${url}?__rev=${rev}`]));

async function fetchFresh(url) {
  const response = await fetch(url, { cache: "reload" });
  if (!response.ok) throw new Error(`Could not download ${url}: ${response.status}`);
  // Safari refuses a redirected response as the answer to a page load.
  if (!response.redirected) return response;
  return new Response(await response.blob(), { status: response.status, headers: response.headers });
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      const missing = [];
      for (const [url, key] of KEYS) if (!(await cache.match(key))) missing.push([url, key]);
      // A few downloads at a time. Files already saved stay saved if this fails part way.
      const next = async () => {
        for (let item = missing.shift(); item; item = missing.shift()) {
          const [url, key] = item;
          await cache.put(key, await fetchFresh(url));
        }
      };
      await Promise.all(Array.from({ length: 6 }, next));
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([...KEYS.values()].map((key) => new URL(key, self.location.origin).href));
      const cache = await caches.open(CACHE);
      for (const request of await cache.keys()) if (!keep.has(request.url)) await cache.delete(request);
      for (const name of await caches.keys()) if (name !== CACHE) await caches.delete(name);
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "skip-waiting") void self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Every page of the app is the same file; the app picks the screen from the address.
  const isPage = request.mode === "navigate" && !/\.[a-z0-9]+$/i.test(url.pathname);
  const key = KEYS.get(isPage ? "/" : url.pathname);
  if (!key) return;
  event.respondWith(
    caches
      .open(CACHE)
      .then((cache) => cache.match(key))
      .then((saved) => saved ?? fetch(request)),
  );
});

/* Rooted service worker.
 *
 * - Shows push notifications sent by the server (lib/notifications/content.ts builds
 *   the payload: { title, body, url, tag }).
 * - Opens or focuses the app when a notification is tapped.
 * - Shows a friendly offline page when a page cannot be loaded.
 *
 * Personal pages (journal, prayer, notes) are never cached on the device.
 */
const OFFLINE_CACHE = "rooted-offline-v1";
const OFFLINE_URL = "/offline.html";
/** Files the offline page itself uses: served from the cache when the network fails. */
const OFFLINE_ASSETS = ["/icons/icon-192.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(OFFLINE_CACHE)
      .then((cache) => cache.addAll([OFFLINE_URL, ...OFFLINE_ASSETS]))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== OFFLINE_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request).catch(() => caches.match(OFFLINE_URL).then((page) => page || Response.error())),
    );
  } else if (url.origin === self.location.origin && OFFLINE_ASSETS.includes(url.pathname)) {
    // Network first, so updated icons still arrive; the cached copy only when offline.
    event.respondWith(fetch(event.request).catch(() => caches.match(url.pathname).then((file) => file || Response.error())));
  }
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  const title = typeof data.title === "string" && data.title ? data.title : "Rooted";
  // Only same-site paths are opened when the notification is tapped.
  const url = typeof data.url === "string" && /^\/[^/\\]/.test(data.url) ? data.url : "/notifications";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: typeof data.body === "string" ? data.body : "",
      icon: "/icons/icon-192.png",
      badge: "/icons/badge-96.png",
      tag: typeof data.tag === "string" ? data.tag : undefined,
      data: { url },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/notifications", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      for (const client of windows) {
        if (new URL(client.url).origin === self.location.origin && "focus" in client) {
          return client.focus().then((focused) => (focused && "navigate" in focused ? focused.navigate(target) : focused));
        }
      }
      return self.clients.openWindow(target);
    }),
  );
});

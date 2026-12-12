/* Bora Rachar service worker — offline fallback + Web Push reminders. */
const VERSION = "pickup-v1";
const OFFLINE_URL = "/offline";
const PRECACHE = [OFFLINE_URL, "/icons/icon-192.png", "/icons/badge-96.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(PRECACHE)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Network-first for page navigations, falling back to the offline page.
self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return;
  event.respondWith(
    fetch(event.request).catch(async () => (await caches.match(OFFLINE_URL)) || Response.error()),
  );
});

// Payload shape: see src/lib/push.ts (PushPayload).
self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { title: "Bora Rachar", body: event.data ? event.data.text() : "" };
  }

  const title = payload.title || "Bora Rachar";
  const actions = [];
  if (payload.wazeUrl) actions.push({ action: "waze", title: "Abrir no Waze" });
  if (payload.mapsUrl) actions.push({ action: "maps", title: "Google Maps" });

  event.waitUntil(
    self.registration.showNotification(title, {
      body: payload.body || "",
      tag: payload.tag,
      renotify: Boolean(payload.tag),
      icon: "/icons/icon-192.png",
      badge: "/icons/badge-96.png",
      vibrate: [120, 60, 120],
      data: { url: payload.url || "/", wazeUrl: payload.wazeUrl, mapsUrl: payload.mapsUrl },
      actions,
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const data = event.notification.data || {};

  // Action buttons (Android/desktop) open navigation directly. A plain tap opens
  // the route on Google Maps when available (iOS has no action buttons), otherwise the game page.
  let target = data.url || "/";
  if (event.action === "waze" && data.wazeUrl) target = data.wazeUrl;
  else if (event.action === "maps" && data.mapsUrl) target = data.mapsUrl;
  else if (!event.action && data.mapsUrl) target = data.mapsUrl;

  event.waitUntil(
    (async () => {
      const isInternal = target.startsWith(self.location.origin) || target.startsWith("/");
      if (isInternal) {
        const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
        for (const client of windows) {
          if ("navigate" in client) {
            await client.focus();
            return client.navigate(target);
          }
        }
      }
      return self.clients.openWindow(target);
    })(),
  );
});

// Bookaah's service worker: shows push notifications, keeps the number on the app icon, and opens
// the right screen when a notification is tapped. It doesn't cache anything; the app needs a
// connection, as before.

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

function setBadge(count) {
  const nav = self.navigator;
  if (typeof count !== "number" || !nav) return Promise.resolve();
  if (count > 0 && nav.setAppBadge) return nav.setAppBadge(count).catch(() => {});
  if (count <= 0 && nav.clearAppBadge) return nav.clearAppBadge().catch(() => {});
  return Promise.resolve();
}

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {};
  }
  const title = typeof data.title === "string" && data.title ? data.title : "Bookaah";
  const options = {
    body: typeof data.body === "string" ? data.body : "New text",
    tag: typeof data.tag === "string" && data.tag ? data.tag : "bookaah",
    renotify: true,
    icon: "/icons/bookaah-icon-192.png",
    data: { url: typeof data.url === "string" && data.url.startsWith("/") ? data.url : "/app" },
  };
  event.waitUntil(
    Promise.all([self.registration.showNotification(title, options), setBadge(data.badge)]),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const path = (event.notification.data && event.notification.data.url) || "/app";
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const open = windows.find((w) => new URL(w.url).origin === self.location.origin);
      if (open) {
        await open.focus();
        // The open app moves to the screen itself, without reloading.
        open.postMessage({ type: "bookaah:open", path });
        return;
      }
      await self.clients.openWindow(path);
    })(),
  );
});

/* Receives push notifications, even while the site is closed. Nothing is cached. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

async function show(data) {
  const url = new URL(data.url || "/app/notifications", self.location.origin);
  const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  const subscription = await self.registration.pushManager.getSubscription();
  // No pop-up for the page being read right now. Apple requires one for every push.
  const apple = subscription?.endpoint.includes("push.apple.com");
  if (!apple && data.tag !== "test" && windows.some((w) => w.focused && new URL(w.url).pathname === url.pathname)) return;
  await self.registration.showNotification(data.title || "SoftLifeMatch", {
    body: data.body,
    icon: "/icons/icon-192.png",
    tag: data.tag,
    // Sound and vibrate again when a newer one replaces it.
    renotify: Boolean(data.tag),
    silent: false,
    vibrate: [200, 100, 200],
    data: { url: url.href },
  });
}

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data?.json() ?? {};
  } catch {
    // An unreadable message still shows the app's name.
  }
  event.waitUntil(show(data));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  // Only ever open this site.
  const target = new URL(event.notification.data?.url ?? "/app/notifications", self.location.origin);
  const url = target.origin === self.location.origin ? target.href : self.location.origin;
  event.waitUntil(
    (async () => {
      const [open] = await self.clients.matchAll({ type: "window" });
      if (!open) return self.clients.openWindow(url);
      await open.focus();
      return open.navigate(url).catch(() => self.clients.openWindow(url));
    })(),
  );
});

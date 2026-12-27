self.addEventListener("fetch", () => {});

self.addEventListener("push", event => {
  let data = {};
  try { data = event.data.json(); } catch {}
  const call = data.kind === "call";
  event.waitUntil(self.registration.showNotification(data.title || "New notification", {
    body: data.body || "",
    tag: data.kind || "other",
    renotify: true,
    requireInteraction: call,
    vibrate: call ? [500, 300, 500, 300, 500] : [200]
  }));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  event.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true })
    .then(list => list.length ? list[0].focus() : clients.openWindow("./")));
});

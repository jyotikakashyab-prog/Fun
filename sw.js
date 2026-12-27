self.addEventListener("fetch", () => {});

self.addEventListener("push", event => {
  let data = {};
  try { data = event.data.json(); } catch {}
  const call = data.kind === "call";
  event.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then(list => {
    if (list.some(c => c.visibilityState === "visible")) return;
    return self.registration.showNotification(data.title || "FUN 🌷", {
      body: data.body || "Something new is waiting for you",
      icon: data.icon || "icon-192%20(1).png",
      tag: (data.kind || "fun") + (data.from || ""),
      renotify: true,
      requireInteraction: call,
      vibrate: call ? [500, 300, 500, 300, 500] : [200, 100, 200],
      actions: [{ action: "open", title: call ? "Answer" : "Open" }]
    });
  }));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  event.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true })
    .then(list => list.length ? list[0].focus() : clients.openWindow("./")));
});

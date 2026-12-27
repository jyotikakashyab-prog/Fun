self.addEventListener("fetch", () => {});

self.addEventListener("push", event => {
  event.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then(list => {
    if (list.some(c => c.visibilityState === "visible")) return;
    return self.registration.showNotification("FUN 🌷", {
      body: "Something new is waiting for you",
      icon: "icon-192%20(1).png",
      tag: "fun",
      renotify: true,
      vibrate: [300, 100, 300]
    });
  }));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  event.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true })
    .then(list => list.length ? list[0].focus() : clients.openWindow("./")));
});

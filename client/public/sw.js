const CACHE = "krikbuzz-shell-v1";
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(["/", "/manifest.webmanifest"]))
  )
);

self.addEventListener("activate", (e) =>
  e.waitUntil(self.clients.claim())
);

self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (
    e.request.method === "GET" &&
    u.pathname.includes("/api/matches/") &&
    u.pathname.endsWith("/balls")
  ) {
    e.respondWith(
      fetch(e.request)
        .then((r) => {
          const clone = r.clone();
          caches.open(CACHE).then((c) => c.put(e.request, clone));
          return r;
        })
        .catch(() =>
          caches.match(e.request).then(
            (r) =>
              r ||
              new Response(JSON.stringify({ balls: [] }), {
                headers: { "Content-Type": "application/json" },
              })
          )
        )
    );
  }
});

self.addEventListener("push", (e) => {
  const d = e.data?.json() || {
    title: "Krikbuzz Live",
    body: "Match update",
  };
  e.waitUntil(
    self.registration.showNotification(d.title, {
      body: d.body,
      icon: "/icons/icon-192.png",
      badge: "/icons/badge-72.png",
      tag: d.tag || "krikbuzz-match-update",
      renotify: true,
      data: { url: d.url || (d.matchId ? `/match/${d.matchId}` : "/") },
      actions: [{ action: "open-match", title: "Open match" }],
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = new URL(event.notification.data?.url || "/", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      const existing = clients.find((client) => client.url.startsWith(self.location.origin));
      if (existing) {
        return existing.navigate(targetUrl).then(() => existing.focus());
      }
      return self.clients.openWindow(targetUrl);
    })
  );
});


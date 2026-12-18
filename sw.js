// App-shell cache: network first for pages/scripts, cache fallback offline.
const CACHE = "sakan-v32";
const SHELL = ["./", "index.html", "style.css", "app.js?v=27", "core.js?v=7", "dog.js?v=5", "firebase-config.js", "manifest.webmanifest", "icon.svg", "icon-192.png", "badge-96.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: "no-cache" }).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request).then(r => r || caches.match("index.html"))));
});
// الضغط على الإشعار يفتح الموقع على الصفحة المطلوبة
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const go = e.notification.data?.go || "";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(cs => {
    for (const c of cs) { if ("focus" in c) { if (go) c.postMessage({ go }); return c.focus(); } }
    return self.clients.openWindow(new URL("./" + (go ? "#go=" + go : ""), self.registration.scope).href);
  }));
});
// إشعار جاي من الـWorker (Web Push) — بيوصل حتى لو الموقع مقفول
self.addEventListener("push", e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data && e.data.text() }; }
  const go = (/^#go=([a-z]+)$/.exec(d.hash || "") || [])[1] || "";
  e.waitUntil(self.registration.showNotification(d.title || "سكن", {
    body: d.body || "", icon: "icon-192.png", badge: "badge-96.png", tag: "sakan-" + Date.now(), renotify: true,
    data: { go }, lang: "ar", dir: "rtl", vibrate: [120, 60, 120]
  }).then(() => self.registration.getNotifications())
    // رقم على أيقونة التطبيق بعدد الإشعارات اللي لسه ما اتفتحتش (التطبيق بيظبطه أول ما يتفتح)
    .then(n => self.navigator.setAppBadge && self.navigator.setAppBadge(n.length)).catch(() => {}));
});

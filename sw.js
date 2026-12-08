// يجعل المنصة قابلة للتثبيت ويحفظ ملفاتها الثابتة لتفتح بسرعة
const CACHE = "ms-v1";
const CORE = ["./", "index.html", "login.html", "app.html", "css/style.css", "js/firebase.js", "js/common.js", "icons/icon-192.png"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return; // بيانات Firebase والتلاوات لا تُخزَّن
  const isPage = e.request.mode === "navigate" || u.pathname.endsWith(".html") || u.pathname.endsWith(".js");
  if (isPage) {
    // الصفحات والبرمجة: من الشبكة أولاً حتى تصل التحديثات فوراً
    e.respondWith(fetch(e.request).then((r) => { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
  } else {
    e.respondWith(caches.match(e.request).then((m) => m || fetch(e.request).then((r) => { const c = r.clone(); caches.open(CACHE).then((x) => x.put(e.request, c)); return r; })));
  }
});

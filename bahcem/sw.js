const CACHE_NAME = "bahcem-static-v14";
const CORE = ["./", "./manifest.webmanifest", "./assets/vendor/exifr-7.1.3.js", "./assets/vendor/heic-to-1.6.7.js"];
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith("bahcem-") && key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  // Sayfa istekleri: önce ağ (güncel sürüm), çevrimdışıysa önbellek
  if (req.mode === "navigate") {
    event.respondWith(fetch(req).then(res => { const copy = res.clone(); caches.open(CACHE_NAME).then(c => c.put("./", copy)); return res; }).catch(() => caches.match("./")));
    return;
  }
  // Diğer dosyalar: önce önbellek, yoksa ağ
  event.respondWith(caches.match(req).then(cached => cached || fetch(req).then(res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE_NAME).then(c => c.put(req, copy)); } return res; })));
});

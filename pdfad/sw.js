const CACHE_NAME = "toplupdf-isimlendir-pwa-v1-8-3";
const ASSETS = ["./", "./index.html", "./style.css", "./app.js", "./manifest.json", "./icon.svg", "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png", "./apple-touch-icon.png", "./favicon.png", "./oforge-logo-light.png", "./oforge-logo-dark.png"];

// pdf.js / JSZip gibi CDN kütüphaneleri de önbelleğe alınır; böylece ilk çevrimiçi kullanımdan sonra
// uygulama internet olmadan da PDF okuyabilir. (Tesseract dil verisini kendi IndexedDB önbelleğinde tutar.)
const CDN_HOSTS = ["cdnjs.cloudflare.com", "cdn.jsdelivr.net", "tessdata.projectnaptha.com", "fonts.googleapis.com", "fonts.gstatic.com"];
const CDN_PRECACHE = [
  "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await cache.addAll(ASSETS);
      await Promise.allSettled(CDN_PRECACHE.map((url) => cache.add(url)));
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  const sameOrigin = url.origin === self.location.origin;

  // İsteğe bağlı dış betik: service worker araya girmesin (çevrimdışıyken HTML'i JS diye döndürmesin).
  if (sameOrigin && url.pathname.endsWith("/oforge-bridge.js")) return;
  if (!sameOrigin && !CDN_HOSTS.includes(url.hostname)) return;

  event.respondWith(
    caches.match(request).then(
      (cached) =>
        cached ||
        fetch(request)
          .then((response) => {
            if (response && (response.ok || response.type === "opaque") && response.status !== 206) {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
            }
            return response;
          })
          .catch(() => (request.mode === "navigate" ? caches.match("./index.html") : Response.error()))
    )
  );
});

/* PosterForge Studio Pro PWA service worker — v2.3.8 */
const CACHE_NAME = 'posterforge-shell-v2.3.8';
const CORE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/tailwind.css',
  './assets/fonts.css',
  './assets/vendor/jspdf.umd.min.js',
  './assets/vendor/lucide.min.js',
  './assets/fonts/inter-latin-300-normal.woff2',
  './assets/fonts/inter-latin-400-normal.woff2',
  './assets/fonts/inter-latin-500-normal.woff2',
  './assets/fonts/inter-latin-600-normal.woff2',
  './assets/fonts/inter-latin-700-normal.woff2',
  './assets/fonts/inter-latin-800-normal.woff2',
  './assets/fonts/inter-latin-ext-300-normal.woff2',
  './assets/fonts/inter-latin-ext-400-normal.woff2',
  './assets/fonts/inter-latin-ext-500-normal.woff2',
  './assets/fonts/inter-latin-ext-600-normal.woff2',
  './assets/fonts/inter-latin-ext-700-normal.woff2',
  './assets/fonts/inter-latin-ext-800-normal.woff2',
  './assets/fonts/jetbrains-mono-latin-400-normal.woff2',
  './assets/fonts/jetbrains-mono-latin-600-normal.woff2',
  './assets/fonts/jetbrains-mono-latin-ext-400-normal.woff2',
  './assets/fonts/jetbrains-mono-latin-ext-600-normal.woff2',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(CORE);
    // skipWaiting burada ÇAĞRILMAZ: yeni sürüm kullanıcı 'Yenile' deyince devreye girer; aksi halde
    // sayfa çalışma sırasında kendiliğinden yenilenip açık posteri kaybettirirdi.
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('posterforge-shell-') && key !== CACHE_NAME).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Navigasyon: önce ağ, bağlantı yoksa son uygulama kabuğu.
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(req);
        // Yalnızca başarılı yanıtı kabuk olarak sakla (404/500 sayfası çevrimdışı kabuğu bozmasın).
        if (fresh && fresh.ok) {
          const cache = await caches.open(CACHE_NAME);
          cache.put('./index.html', fresh.clone()).catch(() => {});
        }
        return fresh;
      } catch {
        return (await caches.match('./index.html')) || (await caches.match('./')) || Response.error();
      }
    })());
    return;
  }

  // OForge araç köprüsü alan adı kökünden gelir ve sık güncellenir: önce ağ, çevrimdışıysa son kopya.
  if (url.origin === self.location.origin && url.pathname === '/oforge-bridge.js') {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(req);
        if (fresh && fresh.ok) { const cache = await caches.open(CACHE_NAME); cache.put(req, fresh.clone()).catch(() => {}); }
        return fresh;
      } catch {
        return (await caches.match(req)) || Response.error();
      }
    })());
    return;
  }

  // Aynı origin ve CDN kaynakları: cache-first, sonra ağ ve cache'e ekle.
  if (url.origin === self.location.origin || ['cdnjs.cloudflare.com','unpkg.com','cdn.tailwindcss.com','fonts.googleapis.com','fonts.gstatic.com'].includes(url.hostname)) {
    event.respondWith((async () => {
      const cached = await caches.match(req);
      if (cached) return cached;
      try {
        const response = await fetch(req);
        if (response && (response.ok || response.type === 'opaque')) {
          const cache = await caches.open(CACHE_NAME);
          cache.put(req, response.clone()).catch(() => {});
        }
        return response;
      } catch {
        return cached || Response.error();
      }
    })());
  }
});
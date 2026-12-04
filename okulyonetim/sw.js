const V = 'mni-v5-secure';
const ASSETS = [
  './', 'assets/logo.png',
  'css/app.css', 'css/fa.css', 'css/tailwind.css', 'icons/icon-192.png', 'icons/icon-512.png', 'index.html',
  'js/auth.js', 'js/config.js', 'js/core.js', 'js/drive-sync.js', 'js/export.js', 'js/main.js', 'js/menu.js',
  'js/modules/acik5.js', 'js/modules/etkinlik.js', 'js/modules/halk.js', 'js/modules/parasal.js',
  'js/store.js', 'js/totp.js', 'js/vendor/supabase.umd.js', 'js/vendor/xlsx.mini.min.js',
  'manifest.webmanifest', 'webfonts/fa-regular-400.woff2', 'webfonts/fa-solid-900.woff2'
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(V).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== V).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || request.headers.has('authorization')) return;
  // Sadece önceden tanımlanmış statik varlıklar cache'den okunur; ağ yanıtları ve API'ler yazılmaz.
  event.respondWith(caches.match(request).then(cached => cached || fetch(request).catch(() => {
    if (request.mode === 'navigate') return caches.match('./index.html');
    return Response.error();
  })));
});

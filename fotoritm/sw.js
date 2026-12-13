const V = 'foto-ritim-v3.7.4';
const A = [
  './', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png',
  'icon-maskable.png', 'apple-touch-icon.png', 'logo-foto-ritim.png',
  'oforge-light.png', 'oforge-dark.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => Promise.all(A.map(u => c.add(u).catch(() => 0)))));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(key => key !== V).map(key => caches.delete(key))))
    .then(() => clients.claim()));
});

self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting(); });

self.addEventListener('fetch', e => {
  const request = e.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  e.respondWith((async () => {
    const cache = await caches.open(V);
    const cached = await cache.match(request);
    if (cached) return cached;

    try {
      const response = await fetch(request);
      if (response.ok) await cache.put(request, response.clone());
      return response;
    } catch (error) {
      // Only document navigations receive the app shell as an offline fallback.
      if (request.mode === 'navigate') {
        return (await cache.match('./index.html')) || Response.error();
      }
      // Never answer missing scripts, styles, images, or API-like resources with HTML.
      return Response.error();
    }
  })());
});

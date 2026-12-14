const CACHE = 'dersplan-shell-v6';
const BASE = new URL('./', self.registration.scope);
const assets = ['', 'index.html', 'styles.css', 'app.js', 'scheduler.mjs', 'manifest.webmanifest', 'icon.svg'];
const ASSETS = assets.map(asset => new URL(asset, BASE).pathname);
const INDEX = new URL('index.html', BASE).pathname;
self.addEventListener('install', event => event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting())));
self.addEventListener('activate', event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('dersplan-shell-') && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim())));
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  event.respondWith(caches.match(event.request).then(cached => cached || fetch(event.request).then(response => {
    if (response.ok && new URL(event.request.url).origin === self.location.origin) {
      const copy = response.clone(); caches.open(CACHE).then(cache => cache.put(event.request, copy));
    }
    return response;
  }).catch(() => caches.match(INDEX))));
});

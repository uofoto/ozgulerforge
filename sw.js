// Özgüler Forge ana site service worker.
// Alt uygulamalara (/filigran/, /izsizfoto/ vb.) dokunmaz; yalnızca ana sitenin dosyalarını yönetir.
const V = 'oforge-site-v16';
const CORE = [
  '/assets/hadiget-logo-uniform.webp',
  '/assets/app-kontak-studio-uniform.webp',
  '/assets/app-filigran-uniform.webp',
  '/assets/app-ses-cebi-uniform.webp',
  '/assets/app-posterforge-uniform.webp',
  '/assets/app-foto-ritim-uniform.webp',
  '/assets/app-pdfad-uniform.webp','/', '/index.html', '/yasal.html', '/manifest.webmanifest', '/assets/oforge-mark.svg', '/assets/oforge-symbol.png', '/assets/oforge-hero.webp', '/assets/app-filigran-official.webp', '/assets/app-ses-cebi-official.webp', '/assets/app-posterforge-official.webp', '/assets/app-pdfad-official.webp', '/assets/hadiget-logo.webp', '/assets/app-kontak-studio-official.webp', '/assets/app-foto-ritim-official.webp', '/icons/icon-192.png', '/icons/icon-512.png', '/icons/icon-maskable-512.png', '/icons/apple-touch-icon.png', '/icons/favicon-48.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => Promise.all(CORE.map(u => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => (k.startsWith('ozgulerforge-site-') || k.startsWith('oforge-site-')) && k !== V).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const swr = r => caches.open(V).then(c => c.match(r).then(hit => {
  const net = fetch(r).then(res => { if (res.ok || res.type === 'opaque') c.put(r, res.clone()); return res; }).catch(() => hit);
  return hit || net;
}));

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);

  if (u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com') {
    e.respondWith(swr(r));
    return;
  }
  if (u.origin !== location.origin) return;

  const parts = u.pathname.split('/').filter(Boolean);
  const mine = parts.length === 0 || (parts.length === 1 && parts[0].includes('.')) || parts[0] === 'icons' || parts[0] === 'assets';
  if (!mine) return;

  if (r.mode === 'navigate') {
    e.respondWith(
      fetch(r)
        .then(res => { if (res.ok) { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); } return res; })
        .catch(() => caches.match(r, { ignoreSearch: true }).then(m => m || caches.match('/index.html')))
    );
    return;
  }
  e.respondWith(swr(r));
});

// Uygulama kabuğunu önbelleğe alır; ilk yüklemeden sonra internet olmadan da
// açılır (aynı Wi-Fi ağında internet olmasa bile aktarım çalışır).
// Yayında değişiklik yaparsanız version.js içindeki sürümü artırın.
importScripts('version.js'); // sürüm numarası tek yerde: version.js

const CACHE_PREFIX = 'hadiget-v';
const VERSION = CACHE_PREFIX + self.APP_VERSION;
const SHARE = 'hadiget-share'; // paylaşım menüsünden gelen dosyalar geçici olarak burada beklenir

const ASSETS = [
  './',
  'index.html',
  'nasil-kullanilir.html',
  'gizlilik.html',
  'kosullar.html',
  'style.css',
  'doc-nav.js',
  'version.js',
  'i18n.js',
  'zip.js',
  'editor.js',
  'app.js',
  'peer.js',
  'signal.js',
  'discover.js',
  'qr.js',
  'scan.js',
  'vendor/qrcode-generator.js',
  'manifest.webmanifest',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'assets/oforge-logo-light.jpg',
  'assets/oforge-logo-dark.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    (async () => {
      const cache = await caches.open(VERSION);
      await Promise.all(
        ASSETS.map((a) =>
          cache.add(new Request(a, { cache: 'reload' })).catch(() => {})
        )
      );
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => k !== VERSION && k !== SHARE)
          .map((k) => caches.delete(k))
      );
      await self.clients.claim();
      const clients = await self.clients.matchAll({ type: 'window' });
      for (const client of clients) {
        client.postMessage({ type: 'SW_UPDATED', version: self.APP_VERSION });
      }
    })()
  );
});

// Paylaşım menüsünden (Web Share Target) gelen dosyaları al, uygulamaya yönlendir.
async function takeShare(req) {
  try {
    const form = await req.formData();
    const cache = await caches.open(SHARE);
    for (const k of await cache.keys()) await cache.delete(k);
    let i = 0;
    for (const f of form.getAll('files')) {
      if (!(f instanceof File)) continue;
      await cache.put(
        new Request(new URL('__share/' + i++, self.registration.scope).href),
        new Response(f, {
          headers: {
            'X-Name': encodeURIComponent(f.name),
            'X-Type': f.type || '',
          },
        })
      );
    }
    const text = [form.get('title'), form.get('text'), form.get('url')]
      .filter((x) => typeof x === 'string' && x)
      .join('\n');
    if (text) {
      await cache.put(
        new Request(new URL('__share/text', self.registration.scope).href),
        new Response(text)
      );
    }
  } catch {}
  return Response.redirect(new URL('./?share=1', self.registration.scope).href, 303);
}

// HTML ve kritik sürüm/uygulama dosyalarında önce ağ (Network First),
// internet yoksa önbellek; diğer statik dosyalarda önbellek + arka planda güncelleme.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);

  if (req.method === 'POST' && url.pathname.endsWith('/share-target')) {
    e.respondWith(takeShare(req));
    return;
  }

  if (req.method !== 'GET' || url.origin !== location.origin) return;

  const isHtmlOrVersion =
    req.mode === 'navigate' ||
    url.pathname.endsWith('.html') ||
    url.pathname.endsWith('/version.js') ||
    url.pathname.endsWith('/manifest.webmanifest');

  if (isHtmlOrVersion) {
    e.respondWith(
      (async () => {
        const cache = await caches.open(VERSION);
        try {
          const fresh = await fetch(new Request(req, { cache: 'no-store' }));
          if (fresh && fresh.ok) {
            await cache.put(req, fresh.clone());
          }
          return fresh;
        } catch {
          const hit = await cache.match(req, { ignoreSearch: true });
          return hit || Response.error();
        }
      })()
    );
    return;
  }

  e.respondWith(
    (async () => {
      const cache = await caches.open(VERSION);
      const hit = await cache.match(req, { ignoreSearch: true });
      const net = fetch(req)
        .then(async (res) => {
          if (res && res.ok) {
            await cache.put(req, res.clone());
          }
          return res;
        })
        .catch(() => hit);
      return hit || net;
    })()
  );
});

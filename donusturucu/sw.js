const VERSION = 'kontak-v2.19.3';
// FFmpeg WASM (~32 MB) uygulama sürümünden bağımsız, ayrı bir önbellekte tutulur: uygulama sürümü artınca
// silinip yeniden indirilmesin. Çekirdek sürümü değişirse ad değişir ve eski kopya temizlenir.
const CORE_CACHE = 'kontak-core-ffmpeg-0.12.9';
const CORE_CDN = 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.9/dist/esm/ffmpeg-core.wasm';
const CORE_LOCAL = new URL('vendor/core/ffmpeg-core.wasm', self.registration.scope).href;
const CORE_URLS = [CORE_LOCAL, CORE_CDN];
const SHELL = [
  './',
  'index.html',
  'styles.css',
  'manifest.webmanifest',
  'js/app.js',
  'js/preview-zoom.js',
  'js/audio-studio.js',
  'js/audio-recording.js',
  'js/audio-whisper-worker.js',
  'js/engine.js',
  'js/heic.js',
  'js/formats.js',
  'js/photo-tools.js',
  'js/zip.js',
  'js/pdf-tools.js',
  'js/pdf-extras.js',
  'js/pdf-advanced.js',
  'js/pdf-stamp.js',
  'js/video-tools.js',
  'js/queue-tools.js',
  'js/photo-edit.js',
  'js/memory.js',
  'js/frame-picker.js',
  'vendor/mp4box/mp4box.all.min.js',
  'vendor/pdf-lib/pdf-lib.min.js',
  'vendor/heic2any/heic2any.min.js',
  'vendor/pdfjs/pdf.min.mjs',
  'vendor/pdfjs/pdf.worker.min.mjs',
  'vendor/ffmpeg/index.js',
  'vendor/ffmpeg/classes.js',
  'vendor/ffmpeg/const.js',
  'vendor/ffmpeg/errors.js',
  'vendor/ffmpeg/utils.js',
  'vendor/ffmpeg/types.js',
  'vendor/ffmpeg/worker.js',
  'vendor/core/ffmpeg-core.js',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/kontak-mark-192.png',
  'fonts/fonts.css',
  'fonts/figtree-latin-800-normal.woff2',
  'fonts/figtree-latin-ext-800-normal.woff2',
  'fonts/inter-latin-400-normal.woff2',
  'fonts/inter-latin-500-normal.woff2',
  'fonts/inter-latin-600-normal.woff2',
  'fonts/inter-latin-700-normal.woff2',
  'fonts/inter-latin-800-normal.woff2',
  'fonts/inter-latin-ext-400-normal.woff2',
  'fonts/inter-latin-ext-500-normal.woff2',
  'fonts/inter-latin-ext-600-normal.woff2',
  'fonts/inter-latin-ext-700-normal.woff2',
  'fonts/inter-latin-ext-800-normal.woff2',
  'fonts/jetbrains-mono-latin-400-normal.woff2',
  'fonts/jetbrains-mono-latin-500-normal.woff2',
  'fonts/jetbrains-mono-latin-600-normal.woff2',
  'fonts/jetbrains-mono-latin-ext-400-normal.woff2',
  'fonts/jetbrains-mono-latin-ext-500-normal.woff2',
  'fonts/jetbrains-mono-latin-ext-600-normal.woff2',
  'icons/oforge-light.png',
  'icons/oforge-dark.png',
  'icons/maskable-512.png'
];

const isHtml = res => /text\/html/i.test(res.headers.get('content-type') || '');
const isWasm = r => /\.wasm$/i.test(new URL(r.url).pathname);
const isCore = u => CORE_URLS.includes(u);

// Gerçek bir wasm yanıtı mı? (SPA yedeği HTML ya da kesik/boş yanıt önbelleğe girmesin.)
function validCore(res) {
  if (!res || !res.ok || res.type === 'opaque' || isHtml(res)) return false;
  const len = parseInt(res.headers.get('content-length') || '0', 10);
  return !len || len > 1e6; // sıkıştırılmış boyut bile 1 MB'ın çok üstündedir
}

const inflight = new Map();
// Çekirdeği Cache Storage'a koyar; zaten varsa ağa gitmez. Başarıyı yalnızca gerçekten yazılmışsa bildirir.
function ensureCore(url) {
  if (inflight.has(url)) return inflight.get(url);
  const job = (async () => {
    const c = await caches.open(CORE_CACHE);
    if (await c.match(url, { ignoreVary: true })) return { url, ok: true, fresh: false };
    try {
      const res = await fetch(url, { mode: 'cors', credentials: 'omit' });
      if (!validCore(res)) return { url, ok: false, reason: 'geçersiz yanıt' };
      await c.put(url, res);
      return { url, ok: !!(await c.match(url, { ignoreVary: true })), fresh: true };
    } catch (err) {
      await c.delete(url).catch(() => {});
      return { url, ok: false, reason: String(err && err.message || err) };
    }
  })().finally(() => inflight.delete(url));
  inflight.set(url, job);
  return job;
}

async function serveCore(req) {
  const c = await caches.open(CORE_CACHE);
  const hit = await c.match(req.url, { ignoreVary: true });
  if (hit) return hit;
  const res = await fetch(req);
  if (validCore(res)) c.put(req.url, res.clone()).catch(() => {});
  return res;
}

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
    await c.addAll(SHELL);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== VERSION && k !== CORE_CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', e => {
  if (e.data?.type !== 'cache-core') return;
  // Yalnızca bilinen çekirdek adresleri kabul edilir; istemci rastgele adres önbelleğe aldıramaz.
  const wanted = (Array.isArray(e.data.urls) ? e.data.urls : []).filter(isCore);
  if (!wanted.length) return;
  e.waitUntil((async () => {
    const results = await Promise.all(wanted.map(ensureCore));
    const clients = await self.clients.matchAll({ includeUncontrolled: true });
    clients.forEach(cl => cl.postMessage({ type: 'core-cache', results }));
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // FFmpeg çekirdeği (yerel ya da CDN): önce önbellek. Başka hiçbir üçüncü taraf isteğine karışılmaz.
  if (isCore(req.url) && !req.headers.has('range')) {
    e.respondWith(serveCore(req));
    return;
  }
  if (url.origin !== location.origin) return;

  if (isWasm(req)) {
    e.respondWith((async () => {
      const c = await caches.open(VERSION);
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok && res.status === 200 && !isHtml(res)) c.put(req, res.clone());
      return res;
    })());
    return;
  }

  // Network-first for app shell so updates deploy cleanly; fallback to cache offline
  e.respondWith((async () => {
    const c = await caches.open(VERSION);
    try {
      const res = await fetch(req, { cache: 'no-cache' });
      if (res.ok) {
        if (res.status === 200 && (!isHtml(res) || url.pathname.endsWith('/') || url.pathname.endsWith('index.html'))) {
          c.put(req, res.clone());
        }
        return res;
      }
      throw new Error('Bad status');
    } catch {
      const cached = await c.match(req, { ignoreSearch: true });
      return cached || Response.error();
    }
  })());
});

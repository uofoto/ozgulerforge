// Kontak Studio · Ortak HEIC / HEIF yardımcıları (v2.11.0)
// Fotoğraf araçları (Boyutlandır, Gizleme, Metadata, Düzenle, JPG→PDF) HEIC dosyalarını
// önce kayıpsız PNG'ye çözer; sonraki tüm işlemler bu PNG üzerinden yürür.
// 1) Tarayıcı HEIC'i yerleşik çözebiliyorsa (Safari, macOS, bazı Android) doğrudan onu kullanır.
// 2) Aksi halde heic2any (CDN) yüklenir.

export const HEIC_RE = /\.(heic|heif|hif)$/i;
export const IMG_EXT_RE = /\.(jpe?g|png|webp|bmp|gif|avif|tiff?|heic|heif|hif)$/i;

// <input accept> değeri: Windows'ta .heic için MIME kayıtlı olmadığından uzantılar da yazılır.
export const IMAGE_ACCEPT = 'image/*,.heic,.heif,.hif,image/heic,image/heif';

export const isHeic = f => !!f && (HEIC_RE.test(f.name || '') || /^image\/(heic|heif)/i.test(f.type || ''));

// Boş MIME türü (Windows/Chrome'da HEIC) nedeniyle elenmesin diye uzantıya da bakılır.
export const isImageFile = f => !!f && ((f.type || '').startsWith('image/') || IMG_EXT_RE.test(f.name || ''));

let libPromise = null;
// Önce yerel kopya (vendor/heic2any/heic2any.min.js varsa çevrimdışı da çalışır), yoksa CDN.
const LIB_SOURCES = [new URL('../vendor/heic2any/heic2any.min.js', import.meta.url).href, 'https://cdn.jsdelivr.net/npm/heic2any@0.0.4/dist/heic2any.min.js'];
function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = () => window.heic2any ? resolve(window.heic2any) : reject(new Error('yüklenemedi'));
    s.onerror = () => { s.remove(); reject(new Error('indirilemedi')); };
    document.head.appendChild(s);
  });
}
function loadHeic2any() {
  if (window.heic2any) return Promise.resolve(window.heic2any);
  if (!libPromise) {
    libPromise = (async () => {
      for (const src of LIB_SOURCES) { try { return await loadScript(src); } catch { /* sıradaki kaynak */ } }
      throw new Error('HEIC çözücü indirilemedi (internet bağlantısı gerekebilir)');
    })().catch(e => { libPromise = null; throw e; });
  }
  return libPromise;
}

async function viaBrowser(file) {
  const bmp = await createImageBitmap(file, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  try {
    const c = document.createElement('canvas');
    c.width = bmp.width; c.height = bmp.height;
    c.getContext('2d').drawImage(bmp, 0, 0);
    return await new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('PNG üretilemedi')), 'image/png'));
  } finally { bmp.close(); }
}

export async function heicToPngBlob(file) {
  try { return await viaBrowser(file); } catch { /* yerleşik destek yok */ }
  const heic2any = await loadHeic2any();
  const res = await heic2any({ blob: file, toType: 'image/png' });
  return Array.isArray(res) ? res[0] : res;
}

/**
 * HEIC/HEIF ise aynı adlı (.png) bir File döndürür; değilse dosyayı olduğu gibi verir.
 * Dönen File üzerinde: _heic = true, _srcName = özgün ad.
 */
export async function normalizeImage(file) {
  if (!isHeic(file)) return file;
  const blob = await heicToPngBlob(file);
  const stem = (file.name || 'fotograf').replace(/\.[^.]+$/, '') || 'fotograf';
  const out = new File([blob], stem + '.png', { type: 'image/png', lastModified: file.lastModified || Date.now() });
  out._heic = true;
  out._srcName = file.name;
  return out;
}

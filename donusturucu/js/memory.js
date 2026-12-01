// Bellek yönetimi: işlem öncesi tahmin, bütçe, çalışma sırasında izleme ve kaynak bırakma.
// DİKKAT: Tahminler ölçüm değil, kaba sezgisel hesaptır (piksel sayısı × biçim çarpanları). Amaç, "bu dosya
// büyük olasılıkla sığmaz" durumunu işlem başlamadan haber vermektir; kesin değer iddia edilmez.

export const MB = 1048576;
// ffmpeg.wasm çekirdeği tek iş parçacıklı ve 32 bit adreslidir; bu derleme için ~2 GB tavan VARSAYIMDIR (doğrulanmadı).
export const WASM_MAX = 2048 * MB;
const WASM_BASE = 96 * MB; // çekirdeğin kendi yığın/başlatma payı (varsayım)

export function fmtBytes(n) {
  return n < 1024 ? n + ' B' : n < MB ? (n / 1024).toFixed(1) + ' KB' : n < 1024 * MB ? (n / MB).toFixed(n < 10 * MB ? 1 : 0) + ' MB' : (n / (1024 * MB)).toFixed(2) + ' GB';
}

/* ---------- Bütçe ---------- */
// navigator.deviceMemory yalnız Chromium'da vardır ve 8 GB ile sınırlı, yuvarlanmış bir değerdir.
export function memoryBudget(nav = (typeof navigator !== 'undefined' ? navigator : {})) {
  const dm = nav.deviceMemory;
  const mobile = !!(nav.userAgentData?.mobile) || /Android|iPhone|iPad|iPod/i.test(nav.userAgent || '');
  let bytes, source;
  if (dm) { bytes = dm * 1024 * MB * 0.3; source = `cihaz belleği ≈ ${dm} GB (tarayıcı bildirimi)`; }
  else if (mobile) { bytes = 1024 * MB; source = 'telefon/tablet varsayımı (bellek bilgisi alınamadı)'; }
  else { bytes = WASM_MAX; source = 'masaüstü varsayımı (bellek bilgisi alınamadı)'; }
  bytes = Math.min(bytes, WASM_MAX * 0.85);
  return { bytes, source };
}
export function levelOf(bytes, budget) {
  const r = bytes / budget.bytes;
  return r >= 1 ? 'high' : r >= 0.5 ? 'warn' : 'ok';
}

/* ---------- Piksel biçimi başına bayt ---------- */
export function bytesPerPixel(pix, dflt) {
  if (!pix) return dflt;
  let n;
  if (/^gray|^ya/.test(pix)) n = /^ya/.test(pix) ? 2 : 1;
  else if (/^yuva?\d/.test(pix) || /^yuv/.test(pix)) n = /420|411|410/.test(pix) ? 1.5 : /422|440/.test(pix) ? 2 : 3;
  else if (/^(rgba|bgra|argb|abgr|gbrap)/.test(pix)) n = 4;
  else if (/^(rgb|bgr|gbr)/.test(pix)) n = 3;
  else if (/pal8/.test(pix)) n = 4;
  else return dflt;
  const deep = /(9|10|12|14|16|32)(le|be)$/.test(pix) || /(48|64)(le|be)$/.test(pix);
  return deep ? n * 2 : n;
}
function fpsOf(str) {
  const m = /^(\d+)\/(\d+)$/.exec(str || '');
  if (m && +m[2]) return +m[1] / +m[2];
  const f = parseFloat(str);
  return f > 0 ? f : 0;
}

/* ---------- Kodlayıcı çarpanları ---------- */
// encPx: kodlayıcının piksel başına yaklaşık ek çalışma belleği (bayt); ratio: çıktı boyutunun ham boyuta oranı.
const ENC = {
  png: { encPx: 6, ratio: 0.55 }, webp: { encPx: 16, ratio: 0.45 }, tiff: { encPx: 4, ratio: 0.9 },
  jp2: { encPx: 28, ratio: 0.5 }, bmp: { encPx: 1, ratio: 1 }, qoi: { encPx: 2, ratio: 0.6 },
  pam: { encPx: 1, ratio: 1 }, tga: { encPx: 1, ratio: 1 }, jpg: { encPx: 8, ratio: 0.2 }, gif: { encPx: 8, ratio: 0.3 },
};
const VIDEO_ENC = { ffv1: { inflight: 8, ratio: 0.45 }, h264: { inflight: 40, ratio: 0.5 }, default: { inflight: 16, ratio: 0.5 } };

/**
 * it: kuyruk öğesi (info, kind, origSize / file.size); t: hedef biçim (formats.js TARGETS öğesi).
 * Dönüş: { wasm, js, total, outBytes, notes[] } — hepsi bayt cinsinden tahmindir.
 */
export function estimateMemory(it, t) {
  const info = it.info, notes = [];
  const v = info?.streams?.find(s => s.type === 'video' && !s.attached);
  if (!v || !v.width || !v.height) return null;
  const px = v.width * v.height;
  const srcSize = it.origSize || it.file?.size || 0;
  const heavyEnc = t.group === 'image' ? (ENC[t.id] || { encPx: 8, ratio: 0.6 }) : null;
  let wasm, outBytes;

  if (it.kind === 'image' && t.group === 'image') {
    const raw = px * bytesPerPixel(v.pixFmt, 4);
    outBytes = Math.max(raw * heavyEnc.ratio, 0);
    // kaynak kare + dönüştürülmüş kare + kodlayıcı çalışma belleği + MEMFS'teki çıktı
    wasm = WASM_BASE + raw * 2 + px * heavyEnc.encPx + outBytes;
    if (raw > 200 * MB) notes.push('Çok yüksek çözünürlük: tek kare bile yüzlerce MB ham veri demek.');
  } else {
    const fps = fpsOf(v.fps) || (info.frameCount && info.duration ? info.frameCount / info.duration : 25);
    const frames = info.frameCount || (info.duration ? Math.round(info.duration * fps) : 0);
    const frameBytes = px * bytesPerPixel(v.pixFmt, 1.5);
    const e = /ffv1/.test(t.enc?.[0] || '') ? VIDEO_ENC.ffv1 : /x264/.test(t.enc?.[0] || '') ? VIDEO_ENC.h264 : VIDEO_ENC.default;
    if (t.group === 'frames') {
      const per = px * bytesPerPixel(v.pixFmt, 3) * (t.id === 'frames-tiff' ? 0.9 : 0.55);
      outBytes = frames ? per * frames : srcSize * 6;
      notes.push('Tüm kareler çıktı olarak bellekte tutulur ve ZIP’lenir.');
    } else if (frames) {
      outBytes = Math.max(frameBytes * frames * e.ratio, srcSize);
    } else {
      outBytes = srcSize * 3; notes.push('Süre bilinmiyor; çıktı boyutu kaynak boyutundan kaba tahmin edildi.');
    }
    // sürücü: kare tamponları + kodlayıcı ileri bakış + MEMFS'teki çıktı
    wasm = WASM_BASE + frameBytes * e.inflight + outBytes;
  }
  // Çıktı, MEMFS'ten JS'e okunurken ve Blob'a sarılırken kısa süre iki kez bulunur.
  const js = outBytes * 2;
  if (wasm > WASM_MAX) notes.push('Çıktı ffmpeg.wasm belleğine (~2 GB varsayımı) sığmayabilir; bu dosya büyük olasılıkla çökertir.');
  return { wasm, js, total: wasm + js, outBytes, notes };
}

/* ---------- Çalışma sırasında izleme ---------- */
export function readHeap() {
  const m = typeof performance !== 'undefined' ? performance.memory : null; // yalnız Chromium
  return m && m.jsHeapSizeLimit ? { used: m.usedJSHeapSize, limit: m.jsHeapSizeLimit } : null;
}
export async function readStorage() {
  try { const e = await navigator.storage?.estimate?.(); return e && e.quota ? { used: e.usage || 0, quota: e.quota } : null; } catch { return null; }
}

// Bellekte tutulan çıktı + (varsa) JS yığını + depolama kotası → 'ok' | 'warn' | 'critical'
export function pressureOf({ held, budget, heap, storage }) {
  const reasons = [];
  let level = 'ok';
  const bump = (l, why) => { reasons.push(why); if (l === 'critical' || level === 'ok') level = l; };
  if (held >= budget.bytes) bump('critical', `bellekte tutulan çıktılar ${fmtBytes(held)} (bütçe ≈ ${fmtBytes(budget.bytes)})`);
  else if (held >= budget.bytes * 0.6) bump('warn', `bellekte tutulan çıktılar ${fmtBytes(held)}`);
  if (heap) {
    const r = heap.used / heap.limit;
    if (r >= 0.85) bump('critical', `JS yığını %${Math.round(r * 100)} dolu`);
    else if (r >= 0.7) bump('warn', `JS yığını %${Math.round(r * 100)} dolu`);
  }
  if (storage) {
    const r = storage.used / storage.quota;
    if (r >= 0.85) bump('critical', `tarayıcı depolama kotası %${Math.round(r * 100)} dolu`);
    else if (r >= 0.7) bump('warn', `tarayıcı depolama kotası %${Math.round(r * 100)} dolu`);
  }
  return { level, reasons };
}

/* ---------- Kaynak bırakma ---------- */
export function revokeUrl(u) { if (u) { try { URL.revokeObjectURL(u); } catch {} } }
export function releaseResult(r) { revokeUrl(r.url); r.url = null; r.blob = null; r.released = true; }
export function releaseItemResources(it) {
  revokeUrl(it.thumbUrl); it.thumbUrl = null;
  (it.results || []).forEach(r => { revokeUrl(r.url); r.url = null; r.blob = null; });
  it.result = null;
}
export const heldBytes = items => items.reduce((s, i) => s + (i.results || []).reduce((a, r) => a + (r.blob ? r.size : 0), 0), 0);

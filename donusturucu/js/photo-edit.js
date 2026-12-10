// Fotoğraf Düzenle (v2.10.0): döndür/çevir, oranla kırp, en-boy oranını koruyan toplu boyutlandırma,
// ICC renk profili koruma, EXIF/GPS'siz çıktı ve kalite karşılaştırma (PSNR / yaklaşık SSIM).
// Her şey tarayıcıda yapılır. Dönüştürme motoruna ve diğer araçlara dokunmaz.
import { makeZip, crc32 } from './zip.js';
import { isImageFile, normalizeImage } from './heic.js';

const $ = (s, r = document) => r.querySelector(s);
const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v === true) e.setAttribute(k, '');
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(k));
  return e;
};
const fmtSize = n => n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : (n / 1048576).toFixed(2) + ' MB';
const MAX_PIXELS = 80e6;
const MAX_SIDE = 16384;
const photoSig = f => f ? `${f.name}::${f.size}::${f.lastModified || 0}` : '';
const S = { items: [], syncedSigs: new Set(), nextId: 1, running: false, previewId: null, rot: 0, flipH: false, flipV: false, zipUrl: null };

const mk = (w, h) => typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
const toBlob = (c, mime, q) => c.convertToBlob ? c.convertToBlob({ type: mime, quality: q }) : new Promise(r => c.toBlob(r, mime, q));
const tick = () => new Promise(r => setTimeout(r, 0));

/* ---------- ayarlar ---------- */
function readOpts() {
  const num = id => { const v = parseFloat($(id)?.value); return Number.isFinite(v) && v > 0 ? v : 0; };
  return {
    rot: S.rot, flipH: S.flipH, flipV: S.flipV,
    ratio: $('#edCrop').value, fx: +$('#edFx').value / 100, fy: +$('#edFy').value / 100,
    sizeMode: $('#edSizeMode').value, W: num('#edW'), H: num('#edH'), pct: num('#edPct'),
    lock: $('#edLock').checked, noUp: $('#edNoUp').checked,
    format: $('#edFormat').value, quality: +$('#edQuality').value / 100, icc: $('#edIcc').checked,
  };
}

/* ---------- geometri ---------- */
function cropRect(w, h, ratio, fx, fy) {
  if (!ratio || ratio === 'none') return { x: 0, y: 0, w, h };
  const [a, b] = ratio.split(':').map(Number), r = a / b;
  let cw, ch;
  if (w / h > r) { ch = h; cw = Math.max(1, Math.round(h * r)); } else { cw = w; ch = Math.max(1, Math.round(w / r)); }
  return { x: Math.round((w - cw) * fx), y: Math.round((h - ch) * fy), w: cw, h: ch };
}
// Kaynak boyutlarından çıktı boyutlarına giden hesap (önizleme ve gerçek işlem aynı mantığı kullanır).
export function planDims(w, h, o) {
  const swap = o.rot === 90 || o.rot === 270;
  const rw = swap ? h : w, rh = swap ? w : h;
  const c = cropRect(rw, rh, o.ratio, o.fx, o.fy);
  let tw = c.w, th = c.h, s = 1;
  const cap = v => (o.noUp && v > 1 ? 1 : v);
  if (o.sizeMode === 'long' && o.W) s = cap(o.W / Math.max(c.w, c.h));
  else if (o.sizeMode === 'width' && o.W) s = cap(o.W / c.w);
  else if (o.sizeMode === 'height' && o.H) s = cap(o.H / c.h);
  else if (o.sizeMode === 'percent' && o.pct) s = cap(o.pct / 100);
  else if (o.sizeMode === 'exact' && (o.W || o.H)) {
    if (o.lock || !(o.W && o.H)) s = cap(Math.min(o.W ? o.W / c.w : Infinity, o.H ? o.H / c.h : Infinity));
    else { tw = Math.round(o.W); th = Math.round(o.H); s = null; }
  }
  if (s !== null) { tw = Math.max(1, Math.round(c.w * s)); th = Math.max(1, Math.round(c.h * s)); }
  return { rw, rh, crop: c, tw, th };
}
function scaleTo(c, tw, th) {
  let cur = c;
  while (cur.width / 2 >= tw && cur.height / 2 >= th) { // büyük küçültmelerde kademeli yarıya indir: daha temiz sonuç
    const n = mk(Math.max(1, Math.floor(cur.width / 2)), Math.max(1, Math.floor(cur.height / 2)));
    const x = n.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(cur, 0, 0, n.width, n.height); cur = n;
  }
  if (cur.width === tw && cur.height === th) return cur;
  const n = mk(tw, th); const x = n.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(cur, 0, 0, tw, th); return n;
}
// src: ImageBitmap | canvas. resize=false önizleme içindir (yalnızca döndür/çevir/kırp).
function pipeline(src, sw, sh, o, resize) {
  const swap = o.rot === 90 || o.rot === 270;
  const cw = swap ? sh : sw, ch = swap ? sw : sh;
  const a = mk(cw, ch), ax = a.getContext('2d');
  ax.translate(cw / 2, ch / 2); ax.scale(o.flipH ? -1 : 1, o.flipV ? -1 : 1); ax.rotate(o.rot * Math.PI / 180);
  ax.drawImage(src, -sw / 2, -sh / 2);
  const c = cropRect(cw, ch, o.ratio, o.fx, o.fy);
  let out = a;
  if (c.w !== cw || c.h !== ch) { out = mk(c.w, c.h); out.getContext('2d').drawImage(a, c.x, c.y, c.w, c.h, 0, 0, c.w, c.h); }
  if (resize) {
    const d = planDims(sw, sh, o);
    if (d.tw !== out.width || d.th !== out.height) out = scaleTo(out, d.tw, d.th);
  }
  return out;
}

/* ---------- ICC renk profili ---------- */
const u8cat = list => { const o = new Uint8Array(list.reduce((n, p) => n + p.length, 0)); let i = 0; for (const p of list) { o.set(p, i); i += p.length; } return o; };
const be32 = n => new Uint8Array([n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]);
const ascii = s => Uint8Array.from(s, ch => ch.charCodeAt(0));
async function zlib(bytes, mode) {
  const Stream = mode === 'in' ? CompressionStream : DecompressionStream;
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new Stream('deflate'))).arrayBuffer());
}
function jpegIcc(b) {
  const parts = []; let i = 2;
  while (i + 4 <= b.length) {
    if (b[i] !== 0xFF) { i++; continue; }
    const m = b[i + 1];
    if (m === 0xDA || m === 0xD9) break;
    if (m === 0xFF) { i++; continue; }
    if (m === 0x01 || (m >= 0xD0 && m <= 0xD7)) { i += 2; continue; }
    const len = (b[i + 2] << 8) | b[i + 3];
    if (m === 0xE2 && len > 16 && String.fromCharCode(...b.slice(i + 4, i + 16)) === 'ICC_PROFILE\0') parts.push({ seq: b[i + 16], data: b.slice(i + 18, i + 2 + len) });
    i += 2 + len;
  }
  return parts.length ? u8cat(parts.sort((p, q) => p.seq - q.seq).map(p => p.data)) : null;
}
async function pngIcc(b) {
  let i = 8;
  while (i + 8 <= b.length) {
    const len = new DataView(b.buffer, b.byteOffset + i, 4).getUint32(0), type = String.fromCharCode(...b.slice(i + 4, i + 8));
    if (type === 'IDAT') break;
    if (type === 'iCCP') {
      const d = b.slice(i + 8, i + 8 + len), z = d.indexOf(0);
      try { return await zlib(d.slice(z + 2), 'out'); } catch { return null; }
    }
    i += 12 + len;
  }
  return null;
}
async function readIcc(file) {
  try {
    const b = new Uint8Array(await file.arrayBuffer());
    if (b[0] === 0xFF && b[1] === 0xD8) return jpegIcc(b);
    if (b[0] === 0x89 && b[1] === 0x50) return await pngIcc(b);
  } catch {}
  return null;
}
function injectJpegIcc(jpeg, icc) {
  // Tarayıcı kodlayıcısı kendi sRGB profilini yazmış olabilir; çift profil olmasın diye eski APP2 ICC parçaları atılır.
  const head = [jpeg.slice(0, 2)], rest = [];
  let i = 2, inserted = false;
  const segs = [], total = Math.ceil(icc.length / 65519);
  for (let n = 0; n < total; n++) {
    const d = icc.slice(n * 65519, (n + 1) * 65519), len = 2 + 12 + 2 + d.length;
    segs.push(new Uint8Array([0xFF, 0xE2, len >> 8, len & 255]), ascii('ICC_PROFILE\0'), new Uint8Array([n + 1, total]), d);
  }
  while (i + 4 <= jpeg.length && jpeg[i] === 0xFF && jpeg[i + 1] !== 0xDA) {
    const m = jpeg[i + 1], len = (jpeg[i + 2] << 8) | jpeg[i + 3], end = i + 2 + len;
    const isIcc = m === 0xE2 && String.fromCharCode(...jpeg.slice(i + 4, i + 16)) === 'ICC_PROFILE\0';
    if (!inserted && m !== 0xE0 && m !== 0xE1) { rest.push(...segs); inserted = true; }
    if (!isIcc) rest.push(jpeg.slice(i, end));
    i = end;
  }
  if (!inserted) rest.push(...segs);
  return u8cat([...head, ...rest, jpeg.slice(i)]);
}
async function injectPngIcc(png, icc) {
  const comp = await zlib(icc, 'in');
  const body = u8cat([ascii('ICC'), new Uint8Array([0, 0]), comp]);
  const typed = u8cat([ascii('iCCP'), body]);
  const chunk = u8cat([be32(body.length), typed, be32(crc32(typed))]);
  const out = [png.slice(0, 8)]; let i = 8, placed = false;
  while (i + 8 <= png.length) {
    const len = new DataView(png.buffer, png.byteOffset + i, 4).getUint32(0), type = String.fromCharCode(...png.slice(i + 4, i + 8));
    const end = i + 12 + len;
    if (type === 'IDAT' && !placed) { out.push(chunk); placed = true; }
    if (!['iCCP', 'sRGB', 'gAMA', 'cHRM'].includes(type)) out.push(png.slice(i, end));
    i = end;
  }
  return u8cat(out);
}

/* ---------- kalite ölçümü: PSNR (RGB) ve yaklaşık SSIM (parlaklık, 8×8 blok) ---------- */
function scaledData(src, w, h) { const c = mk(w, h), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(src, 0, 0, w, h); return { c, d: x.getImageData(0, 0, w, h).data }; }
function measure(ref, bmp) {
  const k = Math.min(1, 1280 / Math.max(ref.width, ref.height));
  const w = Math.max(1, Math.round(ref.width * k)), h = Math.max(1, Math.round(ref.height * k));
  const A = scaledData(ref, w, h), B = scaledData(bmp, w, h);
  let se = 0; const n = w * h;
  for (let i = 0; i < n * 4; i += 4) { const r = A.d[i] - B.d[i], g = A.d[i + 1] - B.d[i + 1], b = A.d[i + 2] - B.d[i + 2]; se += r * r + g * g + b * b; }
  const mse = se / (n * 3), psnr = mse === 0 ? Infinity : 10 * Math.log10(65025 / mse);
  const Y = (d, i) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
  const C1 = 6.5025, C2 = 58.5225; let sum = 0, cnt = 0;
  for (let by = 0; by + 8 <= h; by += 8) for (let bx = 0; bx + 8 <= w; bx += 8) {
    let mx = 0, my = 0, xx = 0, yy = 0, xy = 0;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const i = ((by + y) * w + bx + x) * 4, p = Y(A.d, i), q = Y(B.d, i); mx += p; my += q; xx += p * p; yy += q * q; xy += p * q; }
    mx /= 64; my /= 64; const vx = xx / 64 - mx * mx, vy = yy / 64 - my * my, cv = xy / 64 - mx * my;
    sum += ((2 * mx * my + C1) * (2 * cv + C2)) / ((mx * mx + my * my + C1) * (vx + vy + C2)); cnt++;
  }
  return { psnr, ssim: cnt ? sum / cnt : 1, refCanvas: A.c };
}
const verdict = (psnr, ssim) => psnr === Infinity ? 'Özdeş (kayıpsız)' : ssim >= 0.99 && psnr >= 40 ? 'Görsel olarak fark edilmez' : ssim >= 0.95 && psnr >= 33 ? 'Çok iyi' : ssim >= 0.9 ? 'İyi; ince ayrıntıda fark olabilir' : 'Belirgin kalite kaybı';

/* ---------- işleme ---------- */
const MIME = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
function targetMime(file, fmt) {
  if (fmt !== 'same') return MIME[fmt];
  return file.type === 'image/jpeg' ? 'image/jpeg' : file.type === 'image/webp' ? 'image/webp' : 'image/png';
}
async function processItem(it, o, used) {
  const mime = targetMime(it.file, o.format);
  const icc = o.icc ? await readIcc(it.file) : null;
  const keep = !!icc && mime !== 'image/webp';
  // Profil korunacaksa ham piksel değerleri alınır ve profil çıktıya yazılır; aksi halde sRGB'ye çevrilir.
  const bmp = await createImageBitmap(it.file, { colorSpaceConversion: keep ? 'none' : 'default' });
  let ref, outBlob, m, w, h;
  try {
    const d = planDims(bmp.width, bmp.height, o);
    if (d.tw * d.th > MAX_PIXELS || Math.max(d.tw, d.th) > MAX_SIDE) throw new Error('Çıktı boyutu sınırı aşıyor (en fazla 80 megapiksel / 16384 px).');
    let c = pipeline(bmp, bmp.width, bmp.height, o, true);
    if (mime === 'image/jpeg') { const f = mk(c.width, c.height), x = f.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, f.width, f.height); x.drawImage(c, 0, 0); c = f; }
    ref = c; w = c.width; h = c.height;
    outBlob = await toBlob(c, mime, mime === 'image/png' ? undefined : o.quality);
    if (!outBlob || outBlob.type !== mime) throw new Error('Tarayıcı bu çıktı biçimini yazamıyor.');
  } finally { bmp.close(); }
  let iccNote = !o.icc ? 'Kapalı: renkler sRGB’ye çevrildi' : mime === 'image/webp' && icc ? 'WebP’ye yazılamadı: renkler sRGB’ye çevrildi' : keep ? 'Korundu' : 'Kaynakta profil yok';
  if (keep) {
    try {
      const raw = new Uint8Array(await outBlob.arrayBuffer());
      outBlob = new Blob([mime === 'image/jpeg' ? injectJpegIcc(raw, icc) : await injectPngIcc(raw, icc)], { type: mime });
    } catch { iccNote = 'Profil yazılamadı'; }
  }
  // Kalite: kodlanmadan önceki düzenlenmiş görüntü ile kodlanmış çıktı karşılaştırılır.
  const dec = await createImageBitmap(outBlob, { colorSpaceConversion: 'none' });
  try { m = measure(ref, dec); } finally { dec.close(); }
  const refBlob = await toBlob(m.refCanvas, 'image/png');
  const stem = it.file.name.replace(/\.[^.]+$/, '') || 'fotograf';
  let name = `${stem}-duzenlendi.${EXT[mime]}`, n = 2;
  while (used.has(name.toLowerCase())) name = `${stem}-duzenlendi-${n++}.${EXT[mime]}`;
  used.add(name.toLowerCase());
  if (it.result) { URL.revokeObjectURL(it.result.url); URL.revokeObjectURL(it.result.refUrl); }
  it.result = { blob: outBlob, name, w, h, size: outBlob.size, psnr: m.psnr, ssim: m.ssim, icc: iccNote, mime, url: URL.createObjectURL(outBlob), refUrl: URL.createObjectURL(refBlob) };
}

async function runAll() {
  if (S.running || !S.items.length) return;
  S.running = true; const o = readOpts(); const used = new Set();
  const status = $('#edStatus'); status.hidden = false;
  let ok = 0, bad = 0;
  render();
  for (const it of S.items) {
    it.status = 'running'; it.error = null; status.textContent = `İşleniyor: ${it.file.name} (${ok + bad + 1}/${S.items.length})`; render(); await tick();
    try { await processItem(it, o, used); it.status = 'done'; ok++; }
    catch (e) { it.status = 'error'; it.error = e?.message || String(e); bad++; }
  }
  S.running = false;
  status.textContent = `${ok} dosya hazır${bad ? `, ${bad} dosya işlenemedi` : ''}. Kaynak dosyalar değiştirilmedi; EXIF ve GPS bilgisi çıktıya yazılmaz.`;
  render();
}

/* ---------- arayüz ---------- */
function openCompare(it) {
  const modal = $('#legalModal'), title = $('#modalTitle'), body = $('#modalBody'), r = it.result;
  if (!modal || !r) return;
  title.textContent = `Kalite karşılaştırma · ${r.name}`;
  const stage = el('div', { class: 'ed-cmp' },
    el('img', { src: r.refUrl, alt: 'Düzenlenmiş, kodlanmamış' }),
    el('div', { class: 'ed-cmp-after', style: 'clip-path: inset(0 0 0 50%)' }, el('img', { src: r.url, alt: 'Çıktı' })),
    el('div', { class: 'ed-cmp-line', style: 'left:50%' }));
  const slider = el('input', {
    type: 'range', min: '0', max: '100', value: '50', class: 'compare-slider', 'aria-label': 'Karşılaştırma çizgisi',
    oninput: e => { const v = e.target.value; stage.querySelector('.ed-cmp-after').style.clipPath = `inset(0 0 0 ${v}%)`; stage.querySelector('.ed-cmp-line').style.left = v + '%'; },
  });
  body.replaceChildren(stage, slider,
    el('div', { class: 'compare-labels' }, el('span', {}, 'SOL: düzenlenmiş, kodlanmamış'), el('span', {}, `SAĞ: çıktı (${fmtSize(r.size)})`)),
    el('p', { class: 'meta' }, r.psnr === Infinity ? 'PSNR: ∞ · SSIM: 1.000 — çıktı, kodlamadan önceki görüntüyle piksel piksel aynı.' : `PSNR ${r.psnr.toFixed(1)} dB · SSIM≈${r.ssim.toFixed(3)} — ${verdict(r.psnr, r.ssim)}.`),
    el('p', { class: 'meta' }, 'Kıyas, boyutlandırma/kırpma sonrası görüntü ile kodlanmış çıktı arasındadır (yalnızca kodlama kaybını ölçer); ekranda en fazla 1280 px’e küçültülmüş sürüm gösterilir.'));
  modal.showModal();
}

function render() {
  const list = $('#edList'); list.replaceChildren();
  const hasItems = S.items.length > 0;
  $('#edRun').disabled = !hasItems || S.running;
  $('#edClear').disabled = !hasItems || S.running;
  const done = S.items.filter(i => i.result);
  $('#edZip').hidden = done.length === 0;
  $('#edZip').textContent = done.length > 1 ? `Hepsini ZIP indir (${done.length})` : 'ZIP olarak indir';
  for (const it of S.items) {
    const r = it.result;
    list.append(el('li', { class: 'ed-item s-' + it.status + (it.id === S.previewId ? ' on' : '') },
      el('div', { class: 'ed-item-main' },
        el('strong', {}, it.file.name),
        el('span', { class: 'meta' }, `${it.w}×${it.h} · ${fmtSize(it.file.size)}`,
          r ? ` → ${r.w}×${r.h} · ${fmtSize(r.size)} (${it.file.size ? (((r.size - it.file.size) / it.file.size) * 100).toFixed(0) : 0}%)` : ''),
        r ? el('span', { class: 'meta' }, r.psnr === Infinity ? 'Kalite: özdeş (kayıpsız)' : `Kalite: PSNR ${r.psnr.toFixed(1)} dB · SSIM≈${r.ssim.toFixed(3)} · ${verdict(r.psnr, r.ssim)}`, ` · Renk profili: ${r.icc}`) : null,
        it.status === 'running' ? el('span', { class: 'meta' }, 'İşleniyor…') : null,
        it.error ? el('span', { class: 'err' }, it.error) : null),
      el('div', { class: 'ed-item-btns' },
        el('button', { type: 'button', class: 'btn small', onclick: () => { S.previewId = it.id; render(); updatePreview(); } }, 'Önizle'),
        r ? el('a', { class: 'btn primary small', href: r.url, download: r.name }, '⬇ İndir') : null,
        r ? el('button', { type: 'button', class: 'btn small', onclick: () => openCompare(it) }, 'Kalite kıyasla') : null,
        el('button', {
          type: 'button', class: 'btn ghost small', disabled: S.running, 'aria-label': it.file.name + ' dosyasını kaldır', onclick: () => {
            if (it.result) { URL.revokeObjectURL(it.result.url); URL.revokeObjectURL(it.result.refUrl); }
            S.items = S.items.filter(x => x !== it); if (S.previewId === it.id) S.previewId = S.items[0]?.id ?? null; render(); updatePreview();
          },
        }, '×'))));
  }
}

let prevJob = 0;
async function updatePreview() {
  const canvas = $('#edPreview'), info = $('#edPreviewInfo'), job = ++prevJob;
  const it = S.items.find(i => i.id === S.previewId);
  const o = readOpts();
  $('#edRotInfo').textContent = `Döndürme: ${S.rot}°${S.flipH ? ' · yatay çevrik' : ''}${S.flipV ? ' · dikey çevrik' : ''}`;
  $('#edQVal').textContent = '%' + $('#edQuality').value;
  const sm = o.sizeMode;
  $('#edW').disabled = !['long', 'width', 'exact'].includes(sm);
  $('#edH').disabled = !['height', 'exact'].includes(sm);
  $('#edPct').disabled = sm !== 'percent';
  $('#edLock').disabled = sm !== 'exact';
  $('#edNoUp').disabled = sm === 'none';
  $('#edQuality').disabled = o.format === 'png';
  if (!it) { canvas.hidden = true; info.textContent = 'Önizleme için fotoğraf ekleyin.'; return; }
  const d = planDims(it.w, it.h, o);
  info.textContent = `${it.w}×${it.h} → ${d.tw}×${d.th}${d.tw * d.th > MAX_PIXELS ? ' (sınırı aşıyor)' : ''}${sm === 'exact' && !o.lock && o.W && o.H ? ' · oran korunmuyor (esnetilir)' : ''}`;
  try {
    if (!it.small) { // önizleme için küçültülmüş kopya bir kez hazırlanır
      const bmp = await createImageBitmap(it.file, { colorSpaceConversion: 'default' });
      const k = Math.min(1, 640 / Math.max(bmp.width, bmp.height));
      it.small = scaledData(bmp, Math.max(1, Math.round(bmp.width * k)), Math.max(1, Math.round(bmp.height * k))).c;
      bmp.close();
    }
    if (job !== prevJob) return;
    const out = pipeline(it.small, it.small.width, it.small.height, o, false);
    canvas.hidden = false; canvas.width = out.width; canvas.height = out.height;
    canvas.getContext('2d').drawImage(out, 0, 0);
  } catch { canvas.hidden = true; info.textContent += ' · önizleme çizilemedi'; }
}

async function addFiles(files, { fromShared = false } = {}) {
  const status = $('#edStatus');
  const incoming = [...(files || [])].filter(isImageFile);
  if (incoming.length && !fromShared) window.__app?.syncSharedPhotoFiles?.(incoming, { addToQueue: true });
  for (const rawFile of incoming) {
    if (!isImageFile(rawFile)) continue;
    const sig = photoSig(rawFile);
    if (fromShared && S.syncedSigs.has(sig)) continue;
    if (!fromShared && S.items.some(x => x.sig === sig)) {
      S.syncedSigs.add(sig);
      continue;
    }
    S.syncedSigs.add(sig);
    try {
      const f = await normalizeImage(rawFile);
      const b = await createImageBitmap(f);
      S.items.push({ id: S.nextId++, sig, file: f, w: b.width, h: b.height, status: 'ready', result: null, error: null });
      b.close();
    } catch (e) {
      status.hidden = false;
      status.textContent = `${rawFile.name} işlenemedi (${e?.message || 'desteklenmeyen biçim'}), atlandı.`;
    }
  }
  if (S.previewId == null || !S.items.some(i => i.id === S.previewId)) S.previewId = S.items[0]?.id ?? null;
  render(); updatePreview();
}

export function initPhotoEdit() {
  const drop = $('#edDrop'), input = $('#edFile');
  if (!drop || !input) return;
  input.addEventListener('change', () => { addFiles(input.files); input.value = ''; });
  ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', e => { e.stopPropagation(); addFiles(e.dataTransfer?.files); });
  document.querySelectorAll('[data-ed-rot]').forEach(b => b.addEventListener('click', () => { S.rot = (S.rot + Number(b.dataset.edRot) + 360) % 360; updatePreview(); }));
  document.querySelectorAll('[data-ed-flip]').forEach(b => b.addEventListener('click', () => { if (b.dataset.edFlip === 'h') S.flipH = !S.flipH; else S.flipV = !S.flipV; updatePreview(); }));
  $('#edReset').addEventListener('click', () => {
    S.rot = 0;
    S.flipH = S.flipV = false;
    $('#edCrop').value = 'none';
    $('#edFx').value = 50;
    $('#edFy').value = 50;
    $('#edSizeMode').value = 'none';
    $('#edW').value = '';
    $('#edH').value = '';
    $('#edPct').value = '';
    $('#edLock').checked = true;
    $('#edNoUp').checked = true;
    $('#edFormat').value = 'same';
    $('#edQuality').value = 92;
    $('#edIcc').checked = true;
    updatePreview();
  });
  ['#edCrop', '#edFx', '#edFy', '#edSizeMode', '#edW', '#edH', '#edPct', '#edLock', '#edNoUp', '#edFormat', '#edQuality', '#edIcc'].forEach(id => {
    const n = $(id); n.addEventListener('input', updatePreview); n.addEventListener('change', updatePreview);
  });
  $('#edRun').addEventListener('click', runAll);
  $('#edClear').addEventListener('click', () => {
    S.items.forEach(i => i.result && (URL.revokeObjectURL(i.result.url), URL.revokeObjectURL(i.result.refUrl)));
    S.items = []; S.previewId = null; $('#edStatus').hidden = true; render(); updatePreview();
  });
  $('#edZip').addEventListener('click', async () => {
    try {
      const entries = S.items.filter(i => i.result).map(i => ({ name: i.result.name, data: i.result.blob }));
      const blob = await makeZip(entries), url = URL.createObjectURL(blob);
      const a = el('a', { href: url, download: 'kontak-duzenlenmis-fotograflar.zip' });
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) { alert('ZIP oluşturulamadı: ' + (e.message || e)); }
  });
  const pullSharedIntoEdit = () => {
    const shared = window.__app?.sharedPhotoFiles || [];
    if (shared.length && window.__app?.tab === 'edit') {
      const unseen = shared.filter(f => !S.syncedSigs.has(photoSig(f)));
      if (unseen.length) {
        addFiles(unseen, { fromShared: true }).then(() => {
          if (window.matchMedia('(max-width: 768px)').matches) {
            document.getElementById('edContextualSlot')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }
        });
      }
    }
  };
  window.addEventListener('photo-tab-changed', pullSharedIntoEdit);
  window.addEventListener('shared-photos-updated', pullSharedIntoEdit);
  render(); updatePreview();
}

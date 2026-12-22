import { Engine, CORE_WASM_URLS } from './engine.js';
import { TARGETS, GROUPS, byId, kindOf, targetAllowed, missingEncoders, plan } from './formats.js';
import { makeZip, splitEntries } from './zip.js';
import { MB, WASM_MAX, fmtBytes, memoryBudget, levelOf, estimateMemory, readHeap, readStorage, pressureOf, releaseResult, releaseItemResources, revokeUrl, heldBytes } from './memory.js';
import { initPhotoTools } from './photo-tools.js';
import { initPdfTools } from './pdf-tools.js';
import { initPhotoEdit } from './photo-edit.js';
import { initPreviewZoom } from './preview-zoom.js';
import './video-tools.js';
import { heicToPngBlob } from './heic.js';
import { newRun, entryFromItem, loadPrefs, buildZipEntries, addRunToHistory, renderRunReport, initQueueTools, saveBlob } from './queue-tools.js';

const $ = (s, r = document) => r.querySelector(s);
const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v === true) e.setAttribute(k, '');
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  for (const k of kids.flat()) if (k != null) e.append(k.nodeType ? k : document.createTextNode(k));
  return e;
};
const fmtSize = n => n < 1024 ? n + ' B'
  : n < 1048576 ? (n / 1024).toFixed(1) + ' KB'
  : n < 1073741824 ? (n / 1048576).toFixed(1) + ' MB'
  : (n / 1073741824).toFixed(2) + ' GB';
const fmtDur = ms => ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(2)} sn`;
const KIND_TR = { image: 'Resim', video: 'Video', animated: 'Hareketli resim', audio: 'Ses', unknown: 'Bilinmiyor' };
const isHeicFile = f => /\.(heic|heif)$/i.test(f?.name || '') || /^image\/(heic|heif)/i.test(f?.type || '');
const isVideoFile = f => /^video\//i.test(f?.type || '') || /\.(mp4|m4v|mov|mkv|avi|webm|wmv|flv|ts|mts|m2ts)$/i.test(f?.name || '');
const isMobileDevice = () => !!navigator.userAgentData?.mobile || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
const videoPreviewPanel = $('#videoPreviewPanel');
let videoPreviewUrl = null;
const closeVideoPreview = () => {
  const player = $('#queueVideoPreview');
  player.pause(); player.removeAttribute('src'); player.load();
  if (videoPreviewUrl) URL.revokeObjectURL(videoPreviewUrl);
  videoPreviewUrl = null;
  if (videoPreviewPanel) { videoPreviewPanel.hidden = true; delete videoPreviewPanel.dataset.itemId; }
};
$('#closeVideoPreview')?.addEventListener('click', closeVideoPreview);
$('#clear')?.addEventListener('click', closeVideoPreview);
function openVideoPreview(item, { scroll = true } = {}) {
  if (!videoPreviewPanel || !isVideoFile(item.file)) return;
  closeVideoPreview();
  videoPreviewUrl = URL.createObjectURL(item.file);
  videoPreviewPanel.dataset.itemId = String(item.id);
  $('#videoPreviewTitle').textContent = `Önizleme · ${item.origName || item.file.name}`;
  const player = $('#queueVideoPreview');
  player.src = videoPreviewUrl; player.load();
  videoPreviewPanel.hidden = false;
  if (scroll) videoPreviewPanel.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

const PRESETS = {
  archive: { target: 'png', fallbackVideo: 'mkv-ffv1', effort: 'small' },
  'web-lossless': { target: 'webp', fallbackVideo: 'mp4-h264', effort: 'balanced' },
  frames: { target: 'frames-png', effort: 'balanced' },
  anim: { target: 'apng', effort: 'balanced' },
};

// Biçim kartlarındaki kısa açıklamalar (ayrıntılı açıklama seçilince alttaki notta görünür).
const CARD_DESC = {
  png: 'Saydamlık ve 16 bit destekli', webp: 'Küçük boyutlu web görseli', tiff: '16 bit arşiv görseli',
  bmp: 'Sıkıştırmasız ham görsel', jpg: 'Her yerde açılan fotoğraf', gif: '256 renkli basit görsel',
  'mkv-ffv1': 'Kayıpsız arşiv; küçültmez, büyüyebilir', 'mp4-h264': 'H.264 kayıpsız (QP 0); küçültme için değil',
  'mov-h264': 'QuickTime kapsayıcısı',
  apng: 'Kayıpsız hareketli PNG', 'gif-anim': '256 renkli animasyon',
  'frames-png': 'Her kareyi ayrı PNG yap',
};

const state = {
  autoRun: false,
  engine: new Engine(), ready: false, engineStatus: 'Motor ilk dosya eklenince yüklenir', engineError: null, engineLoading: false, offlineText: '',
  memBudget: memoryBudget(), memPressure: { level: 'ok', reasons: [] }, memDismissed: null, sinceReset: 0, thumbChain: Promise.resolve(), cmpUrls: [], items: [], nextId: 1, targetId: 'png',
  activePreset: 'archive', verify: true, running: false, cancelled: false,
  chain: Promise.resolve(), current: null,
  studio: null, tab: 'convert', vmode: 'convert', sharedPhotoFiles: [], sharedPdfFiles: [], sharedAudioFiles: [], activePdfTool: '', paused: false, pauseReached: false, pauseResolve: null, run: null, runs: [], runOrder: null, runTargetFor: null,
};
window.__app = state;

function renderFooterEngine() {
  const footerInfo = $('#footerEngineInfo');
  if (!footerInfo || !state.engine.caps?.versionText) return;
  footerInfo.textContent = `FFmpeg ${state.engine.caps.versionText.replace('version ', '')} · WASM` + (state.offlineText ? ` · ${state.offlineText}` : '');
}

function setOffline(text) { state.offlineText = text; renderFooterEngine(); }

function setEngine(text, cls) {
  state.engineStatus = text;
  state.engineError = cls === 'err' ? text : null;
  if (cls === 'ok') renderFooterEngine();
  updateAction();
}

// FFmpeg yalnızca ana dönüştürme kuyruğuna dosya eklenince (ya da kullanıcı isteyince) yüklenir.
// PDF, fotoğraf düzenleme ve metadata araçları ffmpeg kullanmaz; açılışta 32 MB indirilmez.
let bootPromise = null;
function ensureEngine() {
  if (state.ready) return Promise.resolve();
  if (!bootPromise) bootPromise = boot().finally(() => { if (!state.ready) bootPromise = null; });
  return bootPromise;
}
state.ensureEngine = ensureEngine;

async function boot() {
  state.engineLoading = true;
  setEngine('Motor yükleniyor… (~32 MB; internet yalnızca ilk indirmede gerekir)', 'busy');
  try {
    await state.engine.load();
    state.ready = true;
    state.engineLoading = false;
    cacheCore();
    const c = state.engine.caps;
    setEngine(`Motor hazır · ffmpeg ${c.versionText.replace('version ', '')}`, 'ok');
  } catch (e) {
    console.error(e);
    state.engineLoading = false;
    setEngine('Motor yüklenemedi: ' + (e.message || e), 'err'); // sonraki dosya ekleme / düğme yeniden dener
    return;
  }
  renderTargets(); renderItems(); updateAction();
  state.chain = state.chain.then(() => null);
  probePending();
}

// Motor henüz yüklenmediyse, önbellekte olup olmadığını (ağ kullanmadan) altbilgide göster.
async function initOfflineHint() {
  if (state.ready || state.engineLoading) return;
  const { local, cdn } = CORE_WASM_URLS;
  const cached = ('caches' in window) && ((await coreIsCached(local)) || (await coreIsCached(cdn)));
  if (state.ready || state.engineLoading) return;
  const footerInfo = $('#footerEngineInfo');
  if (footerInfo) footerInfo.textContent = 'FFmpeg 5.1.4 · WASM · ' + (cached
    ? 'çevrimdışı hazır ✓ (cihazda önbellekte; dönüştürme için ilk dosyada belleğe alınır)'
    : 'yalnızca video/resim dönüştürmede yüklenir');
}

// FFmpeg çekirdeğini (yerel ya da CDN'den gelen, hangisi kullanıldıysa) Service Worker'a önbelleğe aldırır.
// "Çevrimdışı hazır" yalnızca dosyanın Cache Storage'da gerçekten bulunduğu doğrulanınca gösterilir.
async function coreIsCached(url) {
  try { return !!(await caches.match(url, { ignoreVary: true })); } catch { return false; }
}

function cacheCore() {
  const url = state.engine.wasm?.url;
  if (!url) return;
  if (!('serviceWorker' in navigator) || !('caches' in window)) {
    setOffline('çevrimdışı kullanım bu tarayıcıda desteklenmiyor'); return;
  }
  setOffline('çevrimdışı için önbelleğe alınıyor…');
  let settled = false;
  const finish = async () => {
    if (settled) return; settled = true;
    navigator.serviceWorker.removeEventListener('message', onMsg);
    clearTimeout(timer);
    setOffline(await coreIsCached(url) ? 'çevrimdışı hazır ✓' : 'çevrimdışı için önbelleğe alınamadı (ilk açılışta internet gerekir)');
  };
  const onMsg = ev => { if (ev.data?.type === 'core-cache' && ev.data.results?.some(r => r.url === url)) finish(); };
  navigator.serviceWorker.addEventListener('message', onMsg);
  const timer = setTimeout(finish, 10 * 60 * 1000); // yanıt gelmezse de gerçek durum denetlenir
  navigator.serviceWorker.ready
    .then(r => r.active?.postMessage({ type: 'cache-core', urls: [url] }))
    .catch(finish);
}

// Küçük önizleme: tam boyutlu dosyayı <img> ile göstermek tarayıcıya her fotoğrafı tam çözünürlükte çözdürür
// (50 MP bir JPEG ≈ 200 MB). Bunun yerine tek tek (sıralı) küçültülmüş bir kopya üretilir; tam çözünürlük yalnız
// "Önce / Sonra" penceresi açılınca, geçici olarak çözülür.
const THUMB_PX = 224;
function isThumbable(file) {
  if (!file) return false;
  // Tarayıcıların çoğu HEIC için doğrudan <img> önizlemesi çizemez; çözüldükten sonra PNG'den çizilecek
  if (isHeicFile(file)) return false;
  return file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp|avif|tiff?|qoi)$/i.test(file.name);
}
function queueThumb(it) {
  if (!isThumbable(it.file)) return;
  const file = it.file;
  state.thumbChain = state.thumbChain.then(async () => {
    if (!state.items.includes(it) || it.file !== file || it.thumbUrl) return;
    let url = null;
    try {
      let bmp;
      try { bmp = await createImageBitmap(file, { resizeWidth: THUMB_PX, resizeQuality: 'low' }); }
      catch { bmp = await createImageBitmap(file); }
      const k = Math.min(1, THUMB_PX / bmp.width);
      const w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
      const c = new OffscreenCanvas(w, h);
      c.getContext('2d').drawImage(bmp, 0, 0, w, h);
      bmp.close();
      url = URL.createObjectURL(await c.convertToBlob({ type: 'image/webp', quality: 0.8 }));
    } catch { /* önizleme üretilemezse yer tutucu kalır */ }
    if (!url) return;
    if (state.items.includes(it) && it.file === file) { it.thumbUrl = url; renderItems(); } else revokeUrl(url);
  }).catch(() => {});
}

function addFiles(files) {
  if (!files || !files.length) return;
  routeForFiles(files);
  for (const f of files) {
    state.items.push({
      id: state.nextId++, file: f, origName: f.name, origSize: f.size, thumbUrl: null,
      status: 'queued', kind: null, info: null, error: null, result: null,
      progress: 0, phase: '', elapsedMs: 0,
    });
    queueThumb(state.items[state.items.length - 1]);
  }
  const imgFiles = [...files].filter(f => /^image\//i.test(f?.type || '') || /\.(png|jpe?g|webp|gif|bmp|tiff?|avif|heic|heif|qoi|jp2)$/i.test(f?.name || ''));
  if (imgFiles.length) syncSharedPhotoFiles(imgFiles, { addToQueue: false });
  const pdfFiles = [...files].filter(f => f?.type === 'application/pdf' || /\.pdf$/i.test(f?.name || ''));
  if (pdfFiles.length) syncSharedPdfFiles(pdfFiles);
  const audioFiles = [...files].filter(f => /^audio\//i.test(f?.type || '') || AUDIO_EXT.test(f?.name || ''));
  if (audioFiles.length) syncSharedAudioFiles(audioFiles);
  renderItems(); updateAction();
  if (state.ready) probePending(); else ensureEngine();
}

function syncSharedPhotoFiles(files, { addToQueue = false } = {}) {
  const incoming = [...(files || [])].filter(f => f && (/^image\//i.test(f.type || '') || /\.(png|jpe?g|webp|gif|bmp|tiff?|avif|heic|heif|qoi|jp2)$/i.test(f.name || '')));
  if (!incoming.length) return;
  const sig = f => `${f.name}::${f.size}::${f.lastModified || 0}`;
  const seen = new Set(state.sharedPhotoFiles.map(sig));
  for (const f of incoming) {
    if (!seen.has(sig(f))) {
      seen.add(sig(f));
      state.sharedPhotoFiles.push(f);
    }
  }
  if (addToQueue) {
    const qSeen = new Set(state.items.map(it => sig(it.file)));
    const toQueue = incoming.filter(f => !qSeen.has(sig(f)));
    if (toQueue.length) {
      for (const f of toQueue) {
        state.items.push({
          id: state.nextId++, file: f, origName: f.name, origSize: f.size, thumbUrl: null,
          status: 'queued', kind: null, info: null, error: null, result: null,
          progress: 0, phase: '', elapsedMs: 0,
        });
        queueThumb(state.items[state.items.length - 1]);
      }
      renderItems(); updateAction();
      if (state.ready) probePending(); else ensureEngine();
    }
  }
  window.dispatchEvent(new CustomEvent('shared-photos-updated', { detail: { files: state.sharedPhotoFiles } }));
}
state.syncSharedPhotoFiles = syncSharedPhotoFiles;

function syncSharedPdfFiles(files, { replace = false } = {}) {
  const incoming = [...(files || [])].filter(f => f && (f.type === 'application/pdf' || /\.pdf$/i.test(f.name || '')));
  if (!incoming.length) return;
  if (replace) state.sharedPdfFiles = [];
  const sig = f => `${f.name}::${f.size}::${f.lastModified || 0}`;
  const seen = new Set(state.sharedPdfFiles.map(sig));
  for (const f of incoming) {
    if (!seen.has(sig(f))) {
      seen.add(sig(f));
      state.sharedPdfFiles.push(f);
    }
  }
  window.dispatchEvent(new CustomEvent('shared-pdfs-updated', { detail: { files: state.sharedPdfFiles } }));
}
state.syncSharedPdfFiles = syncSharedPdfFiles;

function syncSharedAudioFiles(files, { replace = false } = {}) {
  const incoming = [...(files || [])].filter(f => f && (/^audio\//i.test(f.type || '') || AUDIO_EXT.test(f.name || '')));
  if (!incoming.length) return;
  if (replace) {
    state.sharedAudioFiles = [...incoming];
  } else {
    const sig = f => `${f.name}::${f.size}::${f.lastModified || 0}`;
    const seen = new Set(state.sharedAudioFiles.map(sig));
    for (const f of incoming) {
      if (!seen.has(sig(f))) {
        seen.add(sig(f));
        state.sharedAudioFiles.push(f);
      }
    }
  }
  window.dispatchEvent(new CustomEvent('shared-audio-updated', { detail: { files: state.sharedAudioFiles, replace } }));
}
state.syncSharedAudioFiles = syncSharedAudioFiles;

// HEIC çözümü ortak modülde (js/heic.js): yerel vendor/heic2any varsa onu, yoksa CDN'i kullanır.
const decodeHeicToPngBlob = heicToPngBlob;

function probePending() {
  state.chain = state.chain.then(async () => {
    for (const it of state.items.filter(i => i.status === 'queued')) {
      while (state.audioBusy) await new Promise(r => setTimeout(r, 300)); // ses işlemi motoru kullanırken probe bekler
      it.status = 'probing'; renderItems();
      try {
        // HEIC/HEIF dosyaları standart FFmpeg.wasm derlemesinde libheif olmadan açılamaz; doğrudan özel çözücüye yönlendir
        if (isHeicFile(it.file)) {
          await tryBrowserDecode(it);
          renderItems(); renderTargets(); updateAction();
          continue;
        }
        const p = await state.engine.mountInput(it.id, it.file);
        it.info = await state.engine.probe(p, it.file);
        it.kind = kindOf(it.info);
        if (it.info.animatedWebp) throw new Error('Hareketli WebP girişi bu FFmpeg sürümünde okunamıyor.');
        if (it.kind === 'audio') throw new Error('Bu dosya yalnızca ses içeriyor; Ses Stüdyosu’nu kullanın.');
        if (it.kind === 'unknown') throw new Error('Görüntü akışı bulunamadı.');
        it.status = 'ready';
      } catch (e) {
        it.status = 'error'; it.error = e.message || String(e);
        if (!it.kind) await tryBrowserDecode(it);
      } finally { await state.engine.unmountInput(it.id); }
      renderItems(); renderTargets(); updateAction();
    }
  });
}

async function tryBrowserDecode(it) {
  const heic = isHeicFile(it.file);
  if (!heic && !/^image\//.test(it.file.type) && !/\.(avif|heic|heif|jxl)$/i.test(it.file.name)) return;
  try {
    let png;
    if (heic) {
      png = await decodeHeicToPngBlob(it.file);
    } else {
      const bmp = await createImageBitmap(it.file, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
      const c = new OffscreenCanvas(bmp.width, bmp.height);
      c.getContext('2d').drawImage(bmp, 0, 0);
      bmp.close();
      png = await c.convertToBlob({ type: 'image/png' });
    }
    const base = (it.origName || it.file.name).replace(/\.[^.]+$/, '');
    revokeUrl(it.thumbUrl); it.thumbUrl = null;
    it.file = new File([png], base + '.png', { type: 'image/png' });
    queueThumb(it);
    it.viaBrowser = true; it.viaHeic = heic; it.error = null; it.status = 'queued';
    const p = await state.engine.mountInput(it.id, it.file);
    it.info = await state.engine.probe(p, it.file); it.kind = kindOf(it.info);
    it.status = it.kind === 'image' ? 'ready' : 'error';
    if (it.status === 'error') it.error = 'HEIC/resim çözücüsü geçerli bir kare üretemedi.';
  } catch (err) {
    it.status = 'error';
    it.error = heic
      ? 'HEIC dosyası çözülemedi: ' + (err?.message || 'Bilinmeyen hata')
      : (it.error || 'Dosya açılamadı.') + ' Tarayıcı çözücüsü de açamadı.';
  }
  finally { await state.engine.unmountInput(it.id); }
}

function applyPreset(key) {
  const pr = PRESETS[key];
  if (!pr) return;
  state.activePreset = key;
  const kinds = new Set(state.items.filter(i => i.kind && i.status !== 'error').map(i => i.kind));
  const hasVid = kinds.has('video') || kinds.has('animated');
  let chosen = pr.target;
  if ((hasVid || state.studio === 'video') && pr.fallbackVideo && byId[chosen]?.group === 'image') chosen = pr.fallbackVideo;
  if (byId[chosen] && !byId[chosen].unstable && !(state.ready && missingEncoders(byId[chosen], state.engine.caps).length)) {
    state.targetId = chosen;
  }
  document.querySelectorAll('.preset').forEach(b => b.classList.toggle('active', b.dataset.preset === key));
  renderTargets(); renderItems(); updateAction();
}

// Hangi stüdyoda hangi hedef grupları görünür (hub'da hepsi).
const VIDEO_MODES = { convert: ['video'], frames: ['frames'], pick: [], anim: ['anim'], tools: [] };
const groupsOf = () => state.studio === 'photo' ? ['image', 'anim']
  : state.studio === 'video' ? VIDEO_MODES[state.vmode] : Object.keys(GROUPS);
const presetsOf = () => state.studio === 'photo' ? ['archive', 'web-lossless', 'anim']
  : state.studio === 'video' ? { convert: ['archive', 'web-lossless'], frames: ['frames'], pick: [], anim: ['anim'], tools: [] }[state.vmode] : null;

function renderTargets() {
  const box = $('#targets'); box.replaceChildren();
  const groups = groupsOf();
  const kinds = new Set(state.items.filter(i => i.kind && i.status !== 'error').map(i => i.kind));
  const isUsable = t => !(state.ready && missingEncoders(t, state.engine.caps).length)
    && (kinds.size === 0 || [...kinds].some(k => targetAllowed(k, t))) && !t.unstable;
  const cur = byId[state.targetId];
  if (!cur || !isUsable(cur) || !groups.includes(cur.group)) {
    const first = TARGETS.find(t => groups.includes(t.group) && isUsable(t)) || TARGETS.find(isUsable);
    if (first) state.targetId = first.id;
  }
  for (const g of groups) {
    const row = el('div', { class: 'tgroup', role: 'radiogroup', 'aria-label': GROUPS[g] });
    row.append(el('h3', {}, GROUPS[g]));
    const cards = el('div', { class: 'pdf-cards' }); // PDF grubuyla aynı kart düzeni
    for (const t of TARGETS.filter(t => t.group === g)) {
      const missing = state.ready ? missingEncoders(t, state.engine.caps) : [];
      const usable = kinds.size === 0 || [...kinds].some(k => targetAllowed(k, t));
      const dis = missing.length > 0 || !usable || !!t.unstable;
      const b = el('button', {
        class: 'pdf-card' + (state.targetId === t.id ? ' on' : '') + (t.lossless ? '' : ' lossy'),
        type: 'button', role: 'radio', 'aria-checked': String(state.targetId === t.id), disabled: dis,
        title: t.unstable ? t.unstable : missing.length ? `Bu ffmpeg derlemesinde yok: ${missing.join(', ')}` : t.hint,
        onclick: () => { state.targetId = t.id; state.activePreset = null; document.querySelectorAll('.preset').forEach(x => x.classList.remove('active')); renderTargets(); renderItems(); updateAction(); },
      }, el('strong', {}, t.label, t.lossless ? null : el('em', { class: 'tag' }, 'kayıplı')),
        el('span', {}, CARD_DESC[t.id] || t.hint));
      cards.append(b);
    }
    row.append(cards); box.append(row);
  }
  // Hızlı profiller yalnızca bulunulan stüdyoya uyanları gösterir.
  const allowedPresets = presetsOf();
  document.querySelectorAll('.preset').forEach(b => { b.hidden = !!allowedPresets && !allowedPresets.includes(b.dataset.preset); });
  updatePanelSummary();
}

function updatePanelSummary() {
  const n = $('#panelSummary'); if (!n) return;
  n.textContent = byId[state.targetId]?.label || '';
}

const passArgs = () => (state.engine.caps.ver >= 5.1 ? ['-fps_mode', 'passthrough'] : ['-vsync', '0']);

function outName(it, t, used) {
  const rawName = it.origName || it.file.name;
  const base = rawName.replace(/\.[^.]+$/, '') || 'dosya';
  let n = `${base}.${t.ext}`;
  if (n.toLowerCase() === rawName.toLowerCase()) n = `${base}-kayipsiz.${t.ext}`;
  let i = 2; const stem = n.replace(/\.[^.]+$/, ''), ext = t.ext;
  while (used.has(n.toLowerCase())) n = `${stem}-${i++}.${ext}`;
  used.add(n.toLowerCase());
  return n;
}

const RUNNABLE = ['ready', 'error-run', 'done', 'skipped'];

// opts.items verilirse yalnızca onlar yeniden denenir (her biri son başarısız olduğu hedefle).
// İşlem başlamadan önce tahmini bellek ihtiyacını denetler; sınırı aşanlar için kullanıcıdan onay ister.
function memoryPreflight(todo, tFor) {
  const rows = todo.map(it => ({ it, t: tFor(it), a: assessItem(it, tFor(it)) })).filter(x => x.a);
  const risky = rows.filter(x => x.a.level === 'high');
  const outSum = rows.reduce((n, x) => n + x.a.outBytes, 0);
  const projected = heldBytes(state.items) + outSum;
  const crowded = projected >= state.memBudget.bytes * 0.8;
  if (!risky.length && !crowded) return true;
  const name = x => x.it.origName || x.it.file.name;
  const parts = [`Bellek uyarısı (bütçe ≈ ${fmtBytes(state.memBudget.bytes)}; ${state.memBudget.source}). Bunlar kaba tahmindir.`];
  if (risky.length) {
    parts.push(`${risky.length} dosyanın tahmini bellek ihtiyacı bu cihaz için yüksek; çökebilir ya da sekmeyi yavaşlatabilir:\n` +
      risky.slice(0, 5).map(x => `• ${name(x)} → ${x.t.label}: ≈ ${fmtBytes(x.a.total)}`).join('\n') + (risky.length > 5 ? `\n• … ve ${risky.length - 5} dosya daha` : ''));
  }
  if (crowded) {
    parts.push(`Çıktılar bellekte tutulur: şu an ${fmtBytes(heldBytes(state.items))} + bu işlemden tahmini ${fmtBytes(outSum)}. Arada indirip “bellekten bırak” yapman önerilir.`);
  }
  parts.push('Yine de başlatılsın mı? (İptal: işlem başlamaz)');
  return confirm(parts.join('\n\n'));
}

async function convertAll(opts = {}) {
  if (state.running || state.videoToolBusy || state.audioBusy) return;
  const retry = Array.isArray(opts.items);
  const tSel = byId[state.targetId];
  const tFor = it => (retry && byId[it.failedTarget]) || tSel;
  const runnable = it => RUNNABLE.includes(it.status) && it.info;
  const used = new Set(state.items.flatMap(i => (i.results || []).map(r => r.name.toLowerCase())));
  const todo = retry
    ? opts.items.filter(it => state.items.includes(it) && runnable(it))
    : state.items.filter(it => runnable(it) && !it.results?.some(r => r.targetId === tSel.id));
  if (!todo.length) { updateAction(); return; }
  if (!opts.skipMemCheck && !memoryPreflight(todo, tFor)) return;
  state.running = true; state.cancelled = false; state.paused = false; state.pauseReached = false;
  const targets = [...new Map(todo.map(it => [tFor(it).id, tFor(it)])).values()];
  const run = state.run = newRun({
    kind: retry ? 'retry' : 'convert', targetLabel: targets.map(t => t.label).join(' + '),
    lossless: targets.every(t => t.lossless), preset: state.activePreset, verify: state.verify,
    engine: state.engine.caps?.versionText,
  });
  state.runs.push(run);
  state.runOrder = new Map(todo.map((it, i) => [it, i]));
  state.runTargetFor = tFor;
  todo.forEach(it => { it.waiting = true; it.outcome = null; it.error = null; });
  state.runTotal = todo.length; state.runDone = 0; state.runPct = 0;
  renderRunReport(null);
  renderItems(); updateAction();
  try {
    for (const it of todo) {
      await waitIfPaused();
      if (state.cancelled || !state.ready) break;
      if (!it.waiting) continue; // tek tek iptal edildi
      it.waiting = false;
      if (!runnable(it)) { state.runTotal--; continue; }
      const t = tFor(it);
      it.attempts = it.attempts || {}; it.attempts[t.id] = (it.attempts[t.id] || 0) + 1;
      const before = it.results?.find(r => r.targetId === t.id);
      await convertOne(it, t, used);
      const after = it.results?.find(r => r.targetId === t.id);
      if (after && after !== before) after.doneAt = Date.now();
      run.entries.push({ ...entryFromItem(it, t, KIND_TR), order: state.runOrder.get(it) });
      state.runDone++;
    }
    // Toplu iptalde sırada kalanlar rapora “iptal” olarak yazılır.
    for (const it of todo) if (it.waiting) markCancelled(it, 'Toplu iptal: sırada beklerken durduruldu.', true);
  } finally {
    run.endedAt = Date.now();
    run.state = state.cancelled ? 'cancelled' : 'completed';
    run.entries.sort((a, b) => a.order - b.order);
    const finished = !state.cancelled && state.runTotal > 0;
    state.running = false; state.current = null; state.runPct = 0; state.paused = false; state.pauseReached = false;
    updateAction(); renderItems();
    addRunToHistory(run);
    renderRunReport(run, reportCtx);
    document.getElementById('runReport')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}

// ---- Duraklat / devam: ffmpeg tek dosyayı askıya alamaz; mevcut dosya bitince sıra bekletilir ----
async function waitIfPaused() {
  while (state.paused && !state.cancelled) {
    const t0 = performance.now();
    state.pauseReached = true; updateAction();
    await new Promise(res => { state.pauseResolve = res; });
    if (state.run) state.run.pausedMs += performance.now() - t0;
  }
  state.pauseReached = false;
}
function setPaused(v) {
  if (!state.running || state.paused === v) return;
  state.paused = v;
  if (v && state.run) state.run.pauseCount++;
  if (!v) { const r = state.pauseResolve; state.pauseResolve = null; r?.(); }
  updateAction();
}

// ---- Sıradaki işlemi iptal etme (çalışan dosyaya dokunmaz) ----
function markCancelled(it, why, inBulk = false) {
  if (!it.waiting) return;
  it.waiting = false; it.outcome = 'cancelled'; it.error = null;
  const t = state.runTargetFor?.(it) || byId[state.targetId];
  it.failedTarget = t.id;
  if (!inBulk) state.runTotal = Math.max(0, state.runTotal - 1);
  state.run?.entries.push({ ...entryFromItem(it, t, KIND_TR, why), order: state.runOrder?.get(it) ?? 0 });
}
function cancelWaiting(it) {
  markCancelled(it, 'Sırada beklerken kullanıcı iptal etti.');
  renderItems(); updateAction();
}
function cancelNext() {
  const next = state.items.filter(i => i.waiting).sort((a, b) => (state.runOrder.get(a) ?? 0) - (state.runOrder.get(b) ?? 0))[0];
  if (next) cancelWaiting(next);
}

// ---- Başarısız / iptal edilen işlemi yeniden deneme ----
const failedItems = () => state.items.filter(i => i.outcome === 'failed' && i.info && RUNNABLE.includes(i.status));
const retryItems = items => { if (!state.running) convertAll({ items }); };
const reportCtx = { retryFailed: () => retryItems(failedItems()) };

// Toplu dönüşümün genel yüzdesi (dönüştürme %80, doğrulama %20 ağırlıklı); geri gitmez.
function overallPct() {
  if (!state.running || !state.runTotal) return 0;
  const cur = state.current;
  let w = 0;
  if (cur && cur.status === 'running') {
    const p = Math.max(0, Math.min(1, cur.progress || 0));
    w = cur.phase === 'Doğrulanıyor' ? 0.8 + 0.2 * p : p * (state.verify ? 0.8 : 1);
  }
  const pct = Math.min(99, Math.floor(((state.runDone + w) / state.runTotal) * 100));
  state.runPct = Math.max(state.runPct || 0, pct);
  return state.runPct;
}
function itemPct(it) {
  const p = Math.max(0, Math.min(1, it.progress || 0));
  return Math.round((it.phase === 'Doğrulanıyor' ? 0.8 + 0.2 * p : p * (state.verify ? 0.8 : 1)) * 100);
}


// ffmpeg.wasm belleği yetmediğinde kullanılan tarayıcı kodlayıcısı (yalnızca JPEG / PNG / WebP resim hedefleri).
const BROWSER_ENCODERS = {
  jpg: { mime: 'image/jpeg', quality: 0.95, exact: false, label: 'JPEG (kalite %95)' },
  png: { mime: 'image/png', quality: undefined, exact: true, label: 'PNG (8 bit)' },
  webp: { mime: 'image/webp', quality: 1, exact: false, label: 'WebP (kalite %100)' },
};
async function browserEncode(it, t, used, t0) {
  const enc = BROWSER_ENCODERS[t.id];
  const bmp = await createImageBitmap(it.file, { colorSpaceConversion: 'none' });
  const c = new OffscreenCanvas(bmp.width, bmp.height);
  const ctx = c.getContext('2d');
  if (t.id === 'jpg') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, c.width, c.height); }
  ctx.drawImage(bmp, 0, 0);
  bmp.close();
  const blob = await c.convertToBlob({ type: enc.mime, quality: enc.quality });
  if (!blob || blob.type !== enc.mime) throw new Error('Tarayıcı bu biçimi yazamıyor.');
  const warnings = ['ffmpeg bu dosyada belleğe/süreye yetmediği için tarayıcının kendi kodlayıcısı kullanıldı.'];
  if (t.id === 'jpg') warnings.push('Saydam alanlar beyaza çevrildi.');
  if (t.id === 'webp') warnings.push('Tarayıcı kodlayıcısı WebP’yi tam kayıpsız yazamaz; kayıplı sayılır.');
  return {
    blob, name: outName(it, t, used), size: blob.size, srcSize: it.origSize || it.file.size,
    durationMs: performance.now() - t0, targetId: t.id, url: null,
    plan: { exact: enc.exact, warnings, notes: [], summary: `tarayıcı kodlayıcısı · ${enc.label}`, args: [] },
    verify: enc.exact ? { skipped: 'Tarayıcı kodlayıcısı kullanıldı; bit-bit doğrulama bu yolda yapılamaz.' } : null,
  };
}

// ---- Bellek tahmini (kaba sezgisel; bkz. js/memory.js) ----
const HEAVY_WASM = 256 * MB; // bu kadar (tahmini) belleğe çıkan işten sonra ffmpeg motoru yeniden başlatılır
const RESET_EVERY = 20;      // ya da bu kadar dosyada bir: wasm yığını küçülmez, parçalanma/sızıntı birikebilir
function assessItem(it, t) {
  if (!it?.info || !t) return null;
  const est = estimateMemory(it, t);
  if (!est) return null;
  let level = levelOf(est.total, state.memBudget);
  if (est.wasm > WASM_MAX * 0.9) level = 'high';
  return { ...est, level };
}

async function convertOne(it, t, used) {
  const eng = state.engine;
  const t0 = performance.now();
  it.error = null; it.progress = 0; it.phase = 'Hazırlanıyor'; it.outcome = null;
  if (!targetAllowed(it.kind, t)) {
    it.outcome = 'skipped';
    it.error = `${t.label} bu dosya türü (${KIND_TR[it.kind]}) için kullanılamaz.`;
    it.status = it.results?.length ? 'done' : 'skipped'; renderItems(); return;
  }
  it.status = 'running'; state.current = it; renderItems();
  const outFile = `/out/o_${it.id}.${t.ext === 'zip' ? 'bin' : t.ext}`;
  const frameDir = `/out/f${it.id}`;
  let inPath, ticker = null, watchdog = null, didReset = false;
  const est = assessItem(it, t);
  it.timedOut = false;
  try {
    inPath = await eng.mountInput(it.id, it.file);
    const isFrames = t.group === 'frames';
    if (isFrames) await eng.ff.createDir(frameDir);
    const outPath = isFrames ? `${frameDir}/f_%06d.${t.id === 'frames-tiff' ? 'tiff' : 'png'}` : outFile;
    const p = plan(it.info, it.kind, t, { inPath, outPath, caps: eng.caps, effort: PRESETS[state.activePreset]?.effort || 'small' });
    if (p.error) throw new Error(p.error);
    eng.onProgress = v => { if (v > it.progress) { it.progress = v; paintProgress(it); } };
    // Tek karelik resimlerde ffmpeg ilerleme bildirmez; çubuk donmuş görünmesin diye yumuşak sahte ilerleme.
    if (it.kind === 'image') {
      ticker = setInterval(() => { it.progress = Math.min(0.92, it.progress + (0.92 - it.progress) * 0.04); paintProgress(it); }, 600);
    }
    // Aşırı uzun süren resim dönüşümü durdurulur; tarayıcı kodlayıcısı yedeğine geçilir.
    if (it.kind === 'image' && BROWSER_ENCODERS[t.id]) {
      watchdog = setTimeout(() => { it.timedOut = true; eng.reset().catch(() => {}); }, 120000);
    }
    it.phase = 'Dönüştürülüyor'; renderItems();
    let r = await eng.run(p.args, { maxLog: 400 });
    if (r.code !== 0 && p.fallbackArgs && !state.cancelled) {
      await eng.rm(outFile);
      r = await eng.run(p.fallbackArgs, { maxLog: 400 });
      if (r.code === 0) p.warnings.push('Altyazı akışları aktarılamadı; altyazısız yazıldı.');
    }
    if (state.cancelled) throw new Error('İptal edildi.');
    if (r.code !== 0) throw new Error('ffmpeg hata verdi: ' + (r.log.split('\n').filter(Boolean).slice(-3).join(' ') || 'kod ' + r.code));

    let blob, size;
    if (isFrames) {
      const names = (await eng.ff.listDir(frameDir)).filter(n => !n.isDir).map(n => n.name).sort();
      if (!names.length) throw new Error('Hiç kare üretilmedi.');
      const entries = [];
      // Her kare okunur okunmaz Blob'a alınır (JS yığınında tutulmaz). Doğrulama kareleri yeniden okumayacaksa
      // wasm belleğindeki kare de hemen silinir; böylece bellekte aynı anda tüm kareler bulunmaz.
      const freeEarly = !(state.verify && p.verify && p.verify.v);
      for (const n of names) {
        entries.push({ name: n, data: new Blob([await eng.readOut(`${frameDir}/${n}`)]) });
        if (freeEarly) await eng.rm(`${frameDir}/${n}`);
      }
      p.frameCount = names.length;
      blob = await makeZip(entries);
    } else {
      const data = await eng.readOut(outFile);
      blob = new Blob([data], { type: t.mime });
    }
    size = blob.size;

    let verify = null;
    if (state.verify && p.verify && p.verify.v) {
      it.phase = 'Doğrulanıyor'; it.progress = 0; renderItems();
      verify = await runVerify(it, p, inPath, isFrames ? frameDir : outFile, t);
    } else if (p.verify?.skip) verify = { skipped: p.verify.skip };
    // Doğrulama zaman aşımında motor sıfırlanıyor olabilir; geçici dosya temizliği
    // çıktı Blob'unun başarıyla kaydedilmesini engellememeli.
    try {
      if (isFrames) await eng.rmDir(frameDir); else await eng.rm(outFile);
    } catch (cleanupError) {
      console.warn('Geçici FFmpeg çıktısı temizlenemedi:', cleanupError);
    }

    it.elapsedMs = performance.now() - t0;
    const resObj = {
      blob, name: outName(it, t, used), size, srcSize: it.origSize || it.file.size,
      durationMs: it.elapsedMs, targetId: t.id, plan: p, verify, url: null,
    };
    it.result = resObj;
    it.results = [...(it.results || []).filter(r => r.targetId !== t.id), resObj];
    it.status = 'done'; it.outcome = 'ok'; it.failedTarget = null;
  } catch (e) {
    it.outcome = state.cancelled ? 'cancelled' : 'failed'; it.failedTarget = t.id;
    it.elapsedMs = performance.now() - t0;
    it.status = it.results?.length ? 'done' : 'error-run';
    it.error = state.cancelled ? 'İptal edildi.' : it.timedOut ? 'ffmpeg çok uzun sürdü ve durduruldu.' : e.fault ? 'ffmpeg çöktü (' + (e.message || 'bilinmeyen hata') + '). Motor yeniden başlatıldı.' : (e.message || String(e));
    const crashed = state.cancelled || e.fault || it.timedOut || /RuntimeError|out of bounds|unreachable|terminated|abort/i.test(it.error);
    if (crashed) { try { await eng.reset(); didReset = true; state.sinceReset = 0; } catch {} }
    else { await eng.rm(outFile); await eng.rmDir(frameDir); }
    // Bellek yetmedi (özellikle telefonlarda büyük fotoğraflar): resim hedeflerinde tarayıcının kendi kodlayıcısı denenir.
    if (crashed && !state.cancelled && it.kind === 'image' && BROWSER_ENCODERS[t.id]) {
      try {
        const resObj = await browserEncode(it, t, used, t0);
        it.result = resObj;
        it.results = [...(it.results || []).filter(r => r.targetId !== t.id), resObj];
        it.status = 'done'; it.error = null; it.outcome = 'ok'; it.failedTarget = null;
      } catch (e2) {
        it.error += ' Tarayıcı kodlayıcısı da çalışmadı: ' + (e2.message || e2);
      }
    }
  } finally {
    if (ticker) clearInterval(ticker);
    if (watchdog) clearTimeout(watchdog);
    eng.onProgress = null;
    try { await eng.unmountInput(it.id); } catch {}
    // İşlem sonrası temizlik: wasm yığını büyüdükten sonra küçülmez. Ağır bir işten sonra (ya da her RESET_EVERY
    // dosyada) çekirdek yeniden başlatılarak tüm geçici bellek tarayıcıya geri verilir.
    state.sinceReset++;
    if (!didReset && !state.cancelled && ((est && est.wasm >= HEAVY_WASM) || state.sinceReset >= RESET_EVERY)) {
      setEngine('Bellek boşaltılıyor, motor yeniden başlatılıyor…', 'busy');
      try {
        await eng.reset(); state.sinceReset = 0;
        setEngine(`Motor hazır · ffmpeg ${eng.caps.versionText.replace('version ', '')}`, 'ok');
      } catch (e2) {
        console.error(e2);
        state.ready = false; bootPromise = null;
        setEngine('Motor yeniden başlatılamadı: ' + (e2.message || e2) + ' Sayfayı yenile.', 'err');
      }
    }
    renderItems();
    updateAction();
    tickMemory();
  }
}

async function runVerify(it, p, inPath, outRef, t) {
  const eng = state.engine, pass = passArgs();
  const v = p.verify;
  // Kare özeti doğrulaması videoyu baştan sona tekrar çözer. FFmpeg bazı
  // mobil tarayıcılarda bu sırada ilerleme olayı göndermeyebilir veya kilitlenebilir.
  const durationMs = Math.max(0, Number(it.info?.duration) || 0) * 1000;
  const timeoutMs = Math.min(5 * 60 * 1000, Math.max(60 * 1000, durationMs * 3 + 30 * 1000));
  let ticker = null, timer = null, timedOut = false;

  const work = (async () => {
    const src = await eng.frameHashes(['-i', inPath], '0:' + v.v.index, v.v.srcPix || v.v.pix, pass, 's' + it.id);
    it.progress = Math.max(it.progress || 0, 0.45); paintProgress(it);
    const outInput = v.frames ? ['-framerate', '1', '-start_number', '1', '-i', `${outRef}/f_%06d.${t.id === 'frames-tiff' ? 'tiff' : 'png'}`] : ['-i', outRef];
    const out = await eng.frameHashes(outInput, '0:v:0', v.v.outPix || v.v.pix, pass, 'o' + it.id, v.v.outVf);
    it.progress = Math.max(it.progress || 0, 0.9); paintProgress(it);
    const res = {
      frames: src.length, outFrames: out.length,
      hashes: src.map(h => h.split(':')[1]), outHashes: out.map(h => h.split(':')[1]),
      ok: false, audioOk: true, audioChecked: 0,
    };
    res.ok = src.length > 0 && src.length === out.length && src.every((h, i) => h === out[i]);
    if (!v.frames && v.audio?.length) {
      for (const a of v.audio) {
        const h1 = await eng.audioHash(['-i', inPath], '0:' + a.srcIndex, 'as' + it.id);
        const h2 = await eng.audioHash(['-i', outRef], '0:a:' + a.k, 'ao' + it.id);
        res.audioChecked++; if (h1 !== h2) res.audioOk = false;
      }
    }
    return res;
  })();

  const timeout = new Promise(resolve => {
    timer = setTimeout(() => {
      timedOut = true;
      // Önce UI sonucunu çöz. Motor reset'i takılsa bile zaman aşımı kullanıcıya ulaşır.
      resolve({ error: `Doğrulama ${Math.ceil(timeoutMs / 60000)} dakika içinde tamamlanamadı; dönüştürülen çıktı korundu, yalnızca doğrulama zaman aşımına uğradı.` });
      // Çalışan FFmpeg komutunu sonlandırmayı ve motoru toparlamayı başlat; asla burada bekleme.
      try {
        const resetTask = eng.reset();
        Promise.resolve(resetTask).catch(err => console.warn('Doğrulama sonrası motor sıfırlanamadı:', err));
      } catch (err) {
        console.warn('Doğrulama sonrası motor sıfırlanamadı:', err);
      }
    }, timeoutMs);
  });

  // İlerleme olayı gelmese bile %80'de sabit kalmasın; doğrulama süresince görünür ilerleme.
  ticker = setInterval(() => {
    if (!timedOut) {
      it.progress = Math.min(0.94, (it.progress || 0) + 0.006);
      paintProgress(it);
    }
  }, 1000);

  try {
    return await Promise.race([work, timeout]);
  } catch (e) {
    if (e.fault) {
      try {
        const resetTask = eng.reset();
        Promise.resolve(resetTask).catch(err => console.warn('FFmpeg motoru sıfırlanamadı:', err));
      } catch (resetError) { console.warn(resetError); }
    }
    return { error: e.message || String(e) };
  } finally {
    clearTimeout(timer);
    clearInterval(ticker);
  }
}

function openCompareModal(it, r) {
  const modal = $('#legalModal');
  const title = $('#modalTitle');
  const body = $('#modalBody');
  if (!modal || !title || !body) return;
  if (!r.blob) return;
  // Tam çözünürlüklü kaynak/çıktı yalnızca bu pencere açıkken bir Object URL ile tutulur; kapanınca bırakılır.
  state.cmpUrls.forEach(revokeUrl); state.cmpUrls = [];
  const beforeUrl = URL.createObjectURL(it.file), afterUrl = URL.createObjectURL(r.blob);
  state.cmpUrls.push(beforeUrl, afterUrl);
  const displayName = it.origName || it.file.name;
  const displaySize = it.origSize || it.file.size;
  title.textContent = `Önce / Sonra Kıyaslama · ${displayName} → ${r.name}`;
  body.innerHTML = '';
  const stage = el('div', { class: 'compare-stage' },
    el('img', { src: beforeUrl, alt: 'Kaynak görüntü' }),
    el('div', { class: 'compare-after-wrap', style: 'clip-path: inset(0 0 0 50%);' },
      el('img', { src: afterUrl, alt: 'Dönüştürülmüş görüntü' })),
    el('div', { class: 'compare-divider', style: 'left: 50%;' }),
    el('div', { class: 'compare-knob', style: 'left: 50%;' }, '↔'));
  const slider = el('input', {
    type: 'range', min: '0', max: '100', value: '50', class: 'compare-slider',
    'aria-label': 'Karşılaştırma çizgisi',
    oninput: e => {
      const val = Number(e.target.value);
      stage.querySelector('.compare-after-wrap').style.clipPath = `inset(0 0 0 ${val}%)`;
      stage.querySelector('.compare-divider').style.left = `${val}%`;
      stage.querySelector('.compare-knob').style.left = `${val}%`;
    },
  });
  stage.addEventListener('pointermove', e => {
    if (e.buttons !== 1 && e.pointerType === 'mouse') return;
    const rect = stage.getBoundingClientRect();
    const pct = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    slider.value = String(pct);
    stage.querySelector('.compare-after-wrap').style.clipPath = `inset(0 0 0 ${pct}%)`;
    stage.querySelector('.compare-divider').style.left = `${pct}%`;
    stage.querySelector('.compare-knob').style.left = `${pct}%`;
  });
  const diffPct = displaySize > 0 ? (((r.size - displaySize) / displaySize) * 100).toFixed(1) : '0.0';
  const labels = el('div', { class: 'compare-labels' },
    el('span', {}, `SOL: Kaynak (${fmtSize(displaySize)})`),
    el('span', {}, `SAĞ: ${r.name} (${fmtSize(r.size)} · ${diffPct > 0 ? '+' + diffPct : diffPct}%)`));
  body.append(stage, slider, labels);
  modal.showModal();
}

$('#legalModal')?.addEventListener('close', () => {
  state.cmpUrls.forEach(revokeUrl); state.cmpUrls = [];
  const b = $('#modalBody'); if (b) b.replaceChildren(); // çözülmüş görselleri DOM'dan da bırak
});

function paintProgress(it) {
  const n = document.querySelector(`[data-id="${it.id}"] .bar > i`);
  if (n) n.style.width = (it.progress * 100).toFixed(1) + '%';
  const s = document.querySelector(`[data-id="${it.id}"] .status`);
  if (s && it.status === 'running') s.textContent = `${it.phase} · %${itemPct(it)}`;
  const go = $('#go');
  if (go && state.running) go.textContent = `Dönüştürülüyor… %${overallPct()}`;
}

function strip(hashes, other) {
  const n = Math.min(hashes.length, 48);
  const box = el('div', { class: 'strip', 'aria-hidden': 'true' });
  for (let i = 0; i < n; i++) {
    const idx = n === hashes.length ? i : Math.floor(i * hashes.length / n);
    const h = hashes[idx] || '000000', hue = parseInt(h.slice(0, 3), 16) % 360, l = 42 + (parseInt(h.slice(3, 5), 16) % 24);
    const bad = other && other[idx] !== hashes[idx];
    box.append(el('b', { style: `background:hsl(${hue} 62% ${l}%)`, class: bad ? 'bad' : '' }));
  }
  return box;
}

function renderResult(r) {
  const p = r.plan, v = r.verify, box = el('div', { class: 'result' });
  let verdict;
  if (!p.exact) verdict = el('p', { class: 'verdict lossy' }, 'Kayıplı dönüşüm. Bit-bit aynı değildir.');
  else if (v?.error) verdict = el('p', { class: 'verdict warn' }, 'Doğrulama yapılamadı: ' + v.error);
  else if (v?.skipped) verdict = el('p', { class: 'verdict warn' }, 'Kayıpsız hedef, ama doğrulanamadı. ' + v.skipped);
  else if (v) {
    const all = v.ok && v.audioOk;
    verdict = el('p', { class: 'verdict ' + (all ? 'ok' : 'bad') },
      all ? `✓ Bit-bit doğrulandı: ${v.frames} kare birebir aynı${v.audioChecked ? ', ses akışı da aynı' : ''}.`
        : `✕ Fark bulundu: kaynak ${v.frames} kare, çıktı ${v.outFrames} kare${v.ok ? '' : ', kare özetleri farklı'}${v.audioOk ? '' : ', ses farklı'}.`);
  } else verdict = el('p', { class: 'verdict neutral' }, 'Kayıpsız hedef; doğrulama kapalı.');
  box.append(verdict);
  if (v && v.hashes) {
    box.append(el('div', { class: 'prints' },
      el('span', {}, 'Kaynak'), strip(v.hashes, v.outHashes),
      el('span', {}, 'Çıktı'), strip(v.outHashes, v.hashes)));
  }
  const msgs = [...p.warnings.map(w => el('li', { class: 'w' }, w)), ...p.notes.map(n => el('li', {}, n))];
  if (msgs.length) box.append(el('ul', { class: 'notes' }, msgs));
  return box;
}

function renderItems() {
  const list = $('#list'); list.replaceChildren();
  $('#empty').hidden = state.items.length > 0;

  const allRes = state.items.flatMap(i => i.results || []);
  const batchBar = $('#batchBar');
  if (allRes.length > 0) {
    const inSum = allRes.reduce((s, r) => s + r.srcSize, 0);
    const outSum = allRes.reduce((s, r) => s + r.size, 0);
    const delta = inSum > 0 ? ((outSum - inSum) / inSum) * 100 : 0;
    const totalMs = allRes.reduce((s, r) => s + (r.durationMs || 0), 0);
    batchBar.hidden = false;
    batchBar.replaceChildren(
      el('span', {}, 'Tamamlanan: ', el('strong', {}, `${allRes.length} çıktı`)),
      el('span', {}, 'Kaynak: ', el('strong', {}, fmtSize(inSum))),
      el('span', {}, 'Çıktı: ', el('strong', {}, fmtSize(outSum))),
      el('span', { class: delta <= 0 ? 'gain-ok' : '' }, `Fark: ${delta > 0 ? '+' : ''}${delta.toFixed(1)}%`),
      el('span', {}, 'Süre: ', el('strong', {}, fmtDur(totalMs)))
    );
  } else {
    batchBar.hidden = true;
  }

  for (const it of state.items) {
    const displayName = it.origName || it.file.name;
    const displaySize = it.origSize || it.file.size;
    const vStream = it.info?.streams.find(s => s.type === 'video' && !s.attached);
    const resMeta = vStream && vStream.width && vStream.height ? `${vStream.width}×${vStream.height}${vStream.pixFmt ? ' · ' + vStream.pixFmt : ''}` : null;
    const meta = [it.kind ? KIND_TR[it.kind] : null, resMeta, fmtSize(displaySize)].filter(Boolean).join(' · ');
    let statusText = {
      queued: 'Sırada', probing: 'İnceleniyor…', ready: 'Hazır', running: `${it.phase} · %${itemPct(it)}`,
      done: 'Bitti', error: 'Açılamadı', 'error-run': 'Hata', skipped: 'Atlandı',
    }[it.status];
    if (it.waiting) statusText = state.paused ? 'Duraklatıldı · sırada' : 'Sırada · bekliyor';
    else if (it.outcome === 'cancelled' && it.status !== 'running') statusText = 'İptal edildi';
    const retryable = !state.running && ['failed', 'cancelled'].includes(it.outcome) && it.info && RUNNABLE.includes(it.status);

    const thumbEl = it.thumbUrl
      ? Object.assign(el('img', { class: 'thumb', src: it.thumbUrl, alt: displayName, loading: 'lazy' }), { _zoomOriginalFile: it.file })
      : el('div', { class: 'thumb-ph' }, (displayName.split('.').pop() || 'FILE').slice(0, 4));

    const card = el('li', { class: 'card s-' + it.status + (it.waiting ? ' is-waiting' : '') + (it.outcome === 'cancelled' && !it.waiting ? ' is-cancelled' : ''), 'data-id': it.id },
      el('div', { class: 'row' },
        thumbEl,
        el('div', { class: 'name' },
          el('strong', {}, displayName),
          el('span', { class: 'meta' }, meta + (it.viaBrowser ? (it.viaHeic ? ' · HEIC → PNG ara katmanı (doğrulama bu PNG’ye göre; EXIF/renk profili korunmaz)' : ' · tarayıcı çözücüsü') : '') + (it.elapsedMs ? ` · ${fmtDur(it.elapsedMs)}` : ''))),
        el('span', { class: 'status' }, statusText),
        el('button', {
          class: 'x', type: 'button', 'aria-label': displayName + ' dosyasını kaldır',
          disabled: it.status === 'running',
          onclick: () => {
            if (it.waiting) markCancelled(it, 'Listeden kaldırıldı.');
            if (videoPreviewPanel?.dataset.itemId === String(it.id)) closeVideoPreview();
            const removedSig = `${it.file.name}::${it.file.size}::${it.file.lastModified || 0}`;
            releaseItemResources(it);
            state.items = state.items.filter(i => i !== it);
            state.sharedPhotoFiles = state.sharedPhotoFiles.filter(f => `${f.name}::${f.size}::${f.lastModified || 0}` !== removedSig);
            renderItems(); renderTargets(); updateAction();
          },
        }, '×')),
      it.status === 'running' ? el('div', { class: 'bar' }, el('i', { style: `width:${(it.progress * 100).toFixed(1)}%` })) : null,
      isVideoFile(it.file) ? el('div', { class: 'card-acts video-preview-action' }, el('button', { type: 'button', class: 'btn small', onclick: () => openVideoPreview(it) }, 'Videoyu önizle')) : null,
      it.status === 'running' && it.kind === 'image' && (vStream?.width * vStream?.height) > 3e6
        ? el('p', { class: 'run-hint' }, `Büyük görsel (${((vStream.width * vStream.height) / 1e6).toFixed(1)} MP): telefonda biraz sürebilir, sayfayı kapatma.`) : null,
      memHint(it),
      it.error ? el('p', { class: 'err' }, it.error) : null,
      it.waiting && state.running
        ? el('div', { class: 'card-acts' }, el('span', { class: 'meta' }, statusText), el('button', {
          type: 'button', class: 'btn small', 'aria-label': displayName + ' dosyasını sıradan çıkar', onclick: () => cancelWaiting(it),
        }, 'Sırayı iptal et')) : null,
      retryable
        ? el('div', { class: 'card-acts' }, el('span', { class: 'meta' }, statusText), el('button', {
          type: 'button', class: 'btn small', 'aria-label': displayName + ' dosyasını yeniden dene', onclick: () => retryItems([it]),
        }, 'Yeniden dene')) : null);

    for (const r of it.results || []) {
      const box = el('div', { class: 'res' }, renderResult(r));
      if (!r.blob) { // indirildikten sonra bellekten bırakılmış çıktı
        box.append(el('div', { class: 'dl' }, el('span', { class: 'meta' }, `${r.name} · ${fmtSize(r.size)} · indirildi, bellekten bırakıldı`)));
        card.append(box); continue;
      }
      const dlBtn = el('button', { type: 'button', class: 'btn primary small dl-btn', onclick: () => downloadResult(r) }, '⬇ İndir');
      const dlRow = el('div', { class: 'dl' },
        dlBtn,
        el('span', { class: 'meta' }, `${r.name} · ${fmtSize(r.size)} · ${r.plan.summary}`));
      const tObj = byId[r.targetId];
      if (it.kind === 'image' && tObj?.group === 'image' && tObj.id !== 'gif') {
        dlRow.append(el('button', {
          type: 'button', class: 'btn small',
          onclick: () => openCompareModal(it, r),
        }, 'Önce / Sonra Kıyasla'));
      }
      box.append(dlRow);
      card.append(box);
    }
    list.append(card);
  }
  updateMemoryUi();
  if (state.studio === 'video' && state.vmode !== 'tools' && state.vmode !== 'pick') {
    const firstVideo = state.items.find(it => isVideoFile(it.file));
    if (firstVideo && videoPreviewPanel?.dataset.itemId !== String(firstVideo.id)) openVideoPreview(firstVideo, { scroll: false });
    else if (!firstVideo && videoPreviewPanel?.dataset.itemId) closeVideoPreview();
  }
  window.dispatchEvent(new Event('video-queue-updated'));
}

function memHint(it) {
  const t = byId[state.targetId];
  if (it.status !== 'ready' || !t || !targetAllowed(it.kind, t)) return null;
  const a = assessItem(it, t);
  if (!a) return null;
  const txt = `Tahmini bellek ≈ ${fmtBytes(a.total)}` + (a.level === 'high' ? ' · bu cihaz için yüksek, çökebilir' : a.level === 'warn' ? ' · yüksek' : '');
  const mobile = isMobileDevice();
  const duration = Number(it.info?.duration) || 0;
  const adviseDesktop = mobile && it.kind === 'video' && (duration > 8 || a.level === 'high' || a.level === 'warn');
  const routeNote = it.kind !== 'video' || !mobile ? null : adviseDesktop
    ? el('span', { class: 'mem-note' }, ` Bu video ${duration > 8 ? `${Math.ceil(duration)} sn ile 8 sn öneri sınırını aşıyor` : 'bu cihaz için yüksek bellek tahmini veriyor'}. İşlemi bilgisayarda aynı uygulamayı açarak yapmanız önerilir. Bu eşik kesin teknik sınır değildir; dosya boyutu ve çözünürlük de etkilidir.`)
    : el('span', { class: 'mem-note' }, ' Kısa video mobilde denenebilir; dosya boyutu ve çözünürlük yine de performansı etkiler.');
  return el('p', { class: 'mem-hint ' + (adviseDesktop ? 'warn' : a.level), title: `Kaba tahmin. Bütçe ≈ ${fmtBytes(state.memBudget.bytes)} (${state.memBudget.source})` },
    txt, ...a.notes.map(n => el('span', { class: 'mem-note' }, ' ' + n)), routeNote);
}

// ---- Çıktı indirme, bellekten bırakma, kritik bellek uyarısı ----
function downloadResult(r) {
  if (!r.blob) return;
  saveBlob(r.blob, r.name); // Object URL burada oluşturulur, 60 sn sonra bırakılır
  r.downloaded = true;
  updateMemoryUi();
}

function releaseDownloaded() {
  for (const it of state.items) for (const r of it.results || []) if (r.downloaded && r.blob) releaseResult(r);
  renderItems(); tickMemory();
}

function updateMemoryUi() {
  const bar = $('#memBar'); if (!bar) return;
  let heldN = 0, dlN = 0, dlBytes = 0, held = 0;
  for (const it of state.items) for (const r of it.results || []) if (r.blob) { heldN++; held += r.size; if (r.downloaded) { dlN++; dlBytes += r.size; } }
  const p = state.memPressure;
  if (!heldN && p.level === 'ok') { bar.hidden = true; bar._sig = ''; return; }
  const dismissed = p.level === 'warn' && state.memDismissed === 'warn';
  const sig = [held, heldN, dlN, dlBytes, p.level, dismissed, p.reasons.join()].join('|');
  if (bar._sig === sig && !bar.hidden) return;
  bar._sig = sig; bar.hidden = false;
  bar.className = 'mem-bar ' + (dismissed ? 'ok' : p.level);
  bar.setAttribute('role', p.level === 'critical' ? 'alert' : 'status');
  const kids = [el('span', {}, `Bellekte tutulan çıktı: `, el('strong', {}, fmtBytes(held)), ` (${heldN} dosya) · tahmini bütçe ≈ ${fmtBytes(state.memBudget.bytes)}`)];
  if (p.level !== 'ok' && !dismissed) {
    kids.push(el('span', { class: 'mem-msg' }, (p.level === 'critical' ? 'Bellek kritik seviyede: ' : 'Bellek doluyor: ') + p.reasons.join(', ') +
      '. Çökmeden önce çıktıları indirip bellekten bırak; gerekirse işlemi küçük gruplara böl.'));
  }
  const acts = el('span', { class: 'mem-acts' });
  if (dlN) acts.append(el('button', { type: 'button', class: 'btn small', onclick: releaseDownloaded }, `İndirilenleri bellekten bırak (${dlN} · ${fmtBytes(dlBytes)})`));
  if (heldN > dlN) acts.append(el('button', { type: 'button', class: 'btn small', onclick: () => downloadAll() }, 'Hepsini ZIP indir'));
  if (p.level === 'warn' && !dismissed) acts.append(el('button', { type: 'button', class: 'btn small ghost', onclick: () => { state.memDismissed = 'warn'; updateMemoryUi(); } }, 'Kapat'));
  kids.push(acts);
  bar.replaceChildren(...kids);
}

let storageCache = null, tickN = 0;
async function tickMemory() {
  if (document.hidden) return;
  if (tickN++ % 5 === 0) storageCache = await readStorage();
  state.memPressure = pressureOf({ held: heldBytes(state.items), budget: state.memBudget, heap: readHeap(), storage: storageCache });
  if (state.memPressure.level === 'critical') state.memDismissed = null; // kritik uyarı her zaman yeniden gösterilir
  updateMemoryUi();
}
setInterval(tickMemory, 3000);


// ---- Stüdyo çarkı: stüdyoya dokun, içeri gir, araçlarını kullan ----
const STUDIOS = {
  photo: { name: 'Fotoğraf Stüdyosu', sub: 'Dönüştür, boyutlandır ve sıkıştır, düzenle, yüz ve plakayı gizle, metadata’yı temizle' },
  video: { name: 'Video Stüdyosu', sub: 'Dönüştür, kırp, sıkıştır, çözünürlük değiştir ve daha fazlası' },
  pdf:   { name: 'PDF Stüdyosu', sub: 'Birleştir, böl, OCR ile metin tanı, Word’e aktar ve daha fazlası' },
  audio: { name: 'Ses Stüdyosu', sub: 'Ses düzenleme, dönüştürme, araçlar ve bilgiler' },
  hub:   { name: 'İşlem Merkezi', sub: 'Bütün dosyalar, işlem kuyruğu, geçmiş ve raporlar' },
};
const VIDEO_EXT = /\.(mkv|avi|mov|ts|mts|m2ts|flv|wmv|mp4|m4v|webm|mpg|mpeg)$/i;
const AUDIO_EXT = /\.(mp3|wav|flac|ogg|aac|m4a|opus|wma)$/i;
const PDF_EXT = /\.pdf$/i;
const studioOfFile = f => {
  if (/^video\//i.test(f?.type || '') || VIDEO_EXT.test(f?.name || '')) return 'video';
  if (/^audio\//i.test(f?.type || '') || AUDIO_EXT.test(f?.name || '')) return 'audio';
  if (f?.type === 'application/pdf' || PDF_EXT.test(f?.name || '')) return 'pdf';
  return 'photo';
};
// Dosya kuyruğu (liste, düğmeler, rapor, bırakma alanı, hedef paneli) tek parça; etkin stüdyonun yuvasına taşınır.
const coreNode = () => $('#convCore');
const isCoreStudio = id => id === 'photo' || id === 'video' || id === 'hub';

function showStudio(id, { push = true, focus = true } = {}) {
  const home = $('#home'), shell = $('#studios');
  if (!id || !STUDIOS[id]) {
    state.studio = null;
    document.body.dataset.view = 'home';
    if (shell) shell.hidden = true; if (home) home.hidden = false;
    if (push && location.hash) history.pushState(null, '', location.pathname + location.search);
    renderTargets();
    return;
  }
  state.studio = id;
  document.body.dataset.view = id;
  if (home) home.hidden = true; if (shell) shell.hidden = false;
  document.querySelectorAll('.studio').forEach(x => { x.hidden = x.dataset.studio !== id; });
  document.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-current', c.dataset.go === id ? 'page' : 'false'));
  $('#studioName').textContent = STUDIOS[id].name;
  $('#studioSub').textContent = STUDIOS[id].sub;
  document.title = `${STUDIOS[id].name} · Kontak Studio`;
  if (isCoreStudio(id)) {
    const slot = document.querySelector(`.slot[data-slot="${id}"]`), core = coreNode();
    if (slot && core && core.parentElement !== slot) slot.append(core);
    const emptyEl = $('#empty');
    const fileInput = $('#file');
    if (id === 'photo') {
      if (emptyEl) emptyEl.textContent = 'Henüz fotoğraf yok. Bir veya daha fazla fotoğraf ekleyince dönüştürme kuyruğu burada açılır.';
      if (fileInput) fileInput.setAttribute('accept', 'image/*,.tif,.tiff,.bmp,.qoi,.tga,.pam,.ppm,.pgm,.pbm,.jp2,.j2k,.exr,.psd,.dds,.pcx,.avif,.heic,.heif,.hif,.jxl,.apng,.ico');
      showTab(state.tab);
    } else {
      if (emptyEl) emptyEl.textContent = 'Henüz dosya yok. Bir resim ya da video ekleyince kuyruk burada açılır.';
      if (fileInput) fileInput.setAttribute('accept', 'image/*,video/*,.mkv,.avi,.mov,.ts,.mts,.m2ts,.flv,.wmv,.tif,.tiff,.bmp,.qoi,.tga,.pam,.ppm,.pgm,.pbm,.jp2,.j2k,.exr,.psd,.dds,.pcx,.avif,.heic,.heif,.hif,.jxl,.apng,.ico');
    }
    if (id === 'video') setVideoMode(state.vmode);
  }
  if (push && location.hash !== '#' + id) history.pushState(null, '', '#' + id);
  renderTargets(); renderItems(); updateAction();
  window.scrollTo({ top: 0, behavior: 'auto' });
  if (focus) $('#studioName')?.focus({ preventScroll: true });
  window.dispatchEvent(new Event('video-mode-changed'));
  if (typeof syncContextualWorkflow === 'function') syncContextualWorkflow();
}

function showTab(k) {
  state.tab = k;
  document.querySelectorAll('#studio-photo [data-tab]').forEach(t => {
    const on = t.dataset.tab === k;
    t.setAttribute('aria-pressed', String(on)); t.classList.toggle('on', on);
  });
  document.querySelectorAll('#studio-photo .tabpane').forEach(p => { p.hidden = p.dataset.pane !== k; });
  if (typeof syncContextualWorkflow === 'function') syncContextualWorkflow();
  window.dispatchEvent(new CustomEvent('photo-tab-changed', { detail: { tab: k } }));
}
function setVideoMode(m) {
  state.vmode = m;
  if (m === 'tools' || m === 'pick') closeVideoPreview();
  document.body.dataset.vmode = m;
  $('#videoToolsPanel').hidden = m !== 'tools';
  $('#framePickerPanel').hidden = m !== 'pick';
  $('#panel').hidden = m === 'tools' || m === 'pick';
  document.querySelectorAll('#studio-video [data-vmode]').forEach(t => {
    const on = t.dataset.vmode === m;
    t.setAttribute('aria-pressed', String(on)); t.classList.toggle('on', on);
  });
  renderTargets(); renderItems(); updateAction();
  window.dispatchEvent(new Event('video-mode-changed'));
}

function initStudios() {
  document.querySelectorAll('.donut .seg').forEach(g => {
    const open = () => showStudio(g.dataset.studio);
    g.addEventListener('click', open);
    g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
    // Dosya çarkın üstüne bırakılırsa uygun stüdyo açılır (dosyaları pencere düzeyindeki işleyici ekler).
    g.addEventListener('dragover', e => { e.preventDefault(); g.classList.add('over'); });
    g.addEventListener('dragleave', () => g.classList.remove('over'));
    g.addEventListener('drop', () => g.classList.remove('over'));
  });
  document.addEventListener('click', e => {
    const go = e.target.closest('[data-go]'); if (go) showStudio(go.dataset.go);
  });
  $('#studioBack')?.addEventListener('click', () => showStudio(null));
  $('#hubHistory')?.addEventListener('click', () => $('#historyTop')?.click());
  // Araç kartları (PDF Stüdyosu'ndaki kart düzeniyle aynı)
  document.querySelectorAll('#studio-photo [data-tab]').forEach(t => t.addEventListener('click', () => showTab(t.dataset.tab)));
  document.querySelectorAll('#studio-video [data-vmode]').forEach(t => t.addEventListener('click', () => setVideoMode(t.dataset.vmode)));
  // Araç panelleri sekme içeriği olduğu için başlığı kapanmaz.
  document.querySelectorAll('details.tool > summary').forEach(sm => sm.addEventListener('click', e => e.preventDefault()));
  // Tarayıcı geri/ileri ve doğrudan bağlantı (#photo, #video, #pdf, #audio, #hub)
  const fromHash = () => showStudio(location.hash.slice(1), { push: false, focus: false });
  window.addEventListener('popstate', fromHash);
  window.addEventListener('hashchange', fromHash);
  return fromHash;
}

function updateAction() {
  const t = byId[state.targetId];
  const ready = state.items.filter(i => ['ready', 'done', 'error-run'].includes(i.status) && i.info);
  const btn = $('#go');
  btn.hidden = state.studio === 'video' && (state.vmode === 'tools' || state.vmode === 'pick');
  btn.disabled = !state.ready || state.running || state.videoToolBusy || ready.length === 0;
  if (!state.ready) {
    btn.textContent = state.engineError ? state.engineError : state.engineLoading ? 'Motor yükleniyor…' : 'Önce dosya ekle';
  const warm = $('#warmEngine'); if (warm) warm.hidden = state.ready || state.engineLoading;
  } else {
    const warm = $('#warmEngine'); if (warm) warm.hidden = true;
    btn.textContent = state.running ? `Dönüştürülüyor… %${overallPct()}` : `${t ? t.label : ''} olarak dönüştür (${ready.length || 0})`;
  }
  $('#cancel').hidden = !state.running;
  const waiting = state.items.filter(i => i.waiting).length;
  const pauseBtn = $('#pause');
  pauseBtn.hidden = !state.running;
  pauseBtn.textContent = state.paused ? '▶ Devam et' : '⏸ Duraklat';
  pauseBtn.disabled = !state.paused && waiting === 0;
  pauseBtn.setAttribute('aria-pressed', String(state.paused));
  $('#cancelNext').hidden = !state.running;
  $('#cancelNext').disabled = waiting === 0;
  const nFail = failedItems().length;
  $('#retryFailed').hidden = state.running || nFail === 0;
  $('#retryFailed').textContent = `Başarısızları yeniden dene (${nFail})`;
  const note = $('#queueNote');
  note.hidden = !state.running;
  if (state.running) {
    note.textContent = state.paused
      ? (state.pauseReached
        ? `Duraklatıldı · ${waiting} dosya bekliyor. Devam etmek için “Devam et”e bas.`
        : 'Duraklatma istendi: ffmpeg çalışan dosyayı yarıda durduramaz, mevcut dosya bitince sıra duracak.')
      : `${waiting} dosya sırada. Çalışan dosya bitince duraklatabilir veya sıradakileri tek tek iptal edebilirsin.`;
  }
  const done = state.items.flatMap(i => i.results || []);
  $('#zipAll').hidden = done.length === 0;
  $('#zipAll').textContent = done.length > 1 ? `Hepsini ZIP indir (${done.length})` : 'ZIP olarak indir';
  $('#clear').hidden = state.items.length === 0 || state.running;
  // Halkadaki bir biçimin üstüne bırakılan dosyalar çözümlenince kendiliğinden dönüştürülür.
  if (state.autoRun && state.ready && !state.running && state.items.length && !state.items.some(i => i.status === 'probing' || i.status === 'queued')) {
    state.autoRun = false;
    if (ready.length) convertAll();
  }
}
window.addEventListener('video-tools-state', updateAction);

async function downloadAll() {
  const done = state.items.flatMap(i => i.results || []);
  if (!done.length) return;
  try {
    const { entries, zipName, results } = buildZipEntries(state.items, loadPrefs(), byId, KIND_TR, state.runs);
    if (!results.length) { alert('İndirilecek çıktı kalmadı: hepsi daha önce indirilip bellekten bırakılmış.'); return; }
    // Parçalı işleme: çıktılar tek arşive sığmayacak kadar büyükse (ZIP64 yok, 4 GB sınırı) bağımsız ciltlere bölünür.
    const limit = Math.max(256 * MB, Math.min(1536 * MB, state.memBudget.bytes * 0.6));
    const isReport = e => /(^|\/)rapor\.(txt|csv)$/.test(e.name);
    const body = entries.filter(e => !isReport(e)), reports = entries.filter(isReport);
    const vols = splitEntries(body, limit);
    if (!vols.length) vols.push([]);
    vols[0] = [...reports, ...vols[0]];
    const base = zipName.replace(/\.zip$/i, '');
    for (let i = 0; i < vols.length; i++) {
      saveBlob(await makeZip(vols[i]), vols.length > 1 ? `${base}-${i + 1}-of-${vols.length}.zip` : zipName);
      if (i < vols.length - 1) await new Promise(r => setTimeout(r, 800)); // tarayıcının çoklu indirmeyi işlemesi için
    }
    results.forEach(r => { r.downloaded = true; });
    if (vols.length > 1) alert(`Çıktılar büyük olduğu için ${vols.length} ayrı ZIP olarak indirildi. Tarayıcı çoklu indirme izni isterse izin ver.`);
    updateMemoryUi();
  } catch (e) {
    alert('ZIP oluşturulamadı: ' + (e.message || e) + ' Dosyaları tek tek indirin.');
  }
}

// Dosya türü açık stüdyoya uymuyorsa (ya da çarktayken dosya geldiyse) ilgili stüdyoya geçilir.
function routeForFiles(files) {
  const kinds = new Set([...files].map(studioOfFile));
  if (kinds.size !== 1) { if (!state.studio) showStudio('photo'); return; }
  const target = [...kinds][0];
  if (state.studio !== target && state.studio !== 'hub') showStudio(target, { focus: false });
}

function handleQuickHomeFiles(files) {
  const list = [...(files || [])];
  if (!list.length) return;
  const targets = new Set(list.map(studioOfFile));
  if (targets.size === 1) {
    const only = [...targets][0];
    if (only === 'pdf') {
      showStudio('pdf');
      return;
    }
    if (only === 'audio') {
      syncSharedAudioFiles(list);
      showStudio('audio');
      return;
    }
  }
  addFiles(list);
}

const homeQuickInput = $('#homeQuickFile');
homeQuickInput?.addEventListener('change', () => {
  handleQuickHomeFiles([...homeQuickInput.files]);
  homeQuickInput.value = '';
});

const drop = $('#drop'), input = $('#file');
input.addEventListener('change', () => { addFiles([...input.files]); input.value = ''; });
['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); }));
drop.addEventListener('drop', e => addFiles([...e.dataTransfer.files]));
window.addEventListener('dragover', e => e.preventDefault());
window.addEventListener('drop', e => { e.preventDefault(); if (e.target !== drop && !drop.contains(e.target)) addFiles([...e.dataTransfer.files]); });
window.addEventListener('paste', e => { const f = [...(e.clipboardData?.files || [])]; if (f.length) addFiles(f); });
window.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'enter' && !$('#go').disabled) {
    e.preventDefault();
    convertAll();
  }
});

document.querySelectorAll('.preset').forEach(btn => {
  btn.addEventListener('click', () => applyPreset(btn.dataset.preset));
});

$('#go').addEventListener('click', () => convertAll());
$('#pause').addEventListener('click', () => setPaused(!state.paused));
$('#cancelNext').addEventListener('click', cancelNext);
$('#retryFailed').addEventListener('click', () => retryItems(failedItems()));
$('#cancel').addEventListener('click', async () => {
  state.cancelled = true; setPaused(false); $('#cancel').disabled = true;
  setEngine('İptal ediliyor, motor yeniden başlatılıyor…', 'busy');
  try {
    await state.engine.reset();
    setEngine(`Motor hazır · ffmpeg ${state.engine.caps.versionText.replace('version ', '')}`, 'ok');
  } catch (e) {
    console.error(e);
    state.ready = false; bootPromise = null;
    setEngine('Motor yeniden başlatılamadı: ' + (e.message || e) + ' Sayfayı yenile.', 'err');
  } finally { $('#cancel').disabled = false; }
});
$('#zipAll').addEventListener('click', downloadAll);
$('#clear').addEventListener('click', () => {
  state.items.forEach(releaseItemResources);
  state.items = []; state.sharedPhotoFiles = []; state.sharedPdfFiles = []; state.sharedAudioFiles = []; state.runs = []; state.run = null; state.memDismissed = null;
  renderRunReport(null);
  renderItems(); renderTargets(); updateAction();
});

// Açılır bölümler: geniş ekranda açık, telefonda kapalı başlar; kullanıcı dokunduysa tercihine saygı duyulur.
(function initFolds() {
  const mq = window.matchMedia('(min-width: 700px)');
  const folds = [...document.querySelectorAll('details.fold[data-auto]')];
  const sync = () => folds.forEach(d => { if (!d.dataset.touched) d.open = mq.matches; });
  folds.forEach(d => d.querySelector('summary')?.addEventListener('click', () => { d.dataset.touched = '1'; }));
  mq.addEventListener?.('change', sync);
  sync();
})();


// Görsel/video önizleme ile işlem adımlarını bağlamsal yuvaya taşıyıp orijinal konumunu koruyan yardımcı
const contextualAnchors = new WeakMap();

function parkInSlot(el, slot) {
  if (!el || !slot) return;
  if (!contextualAnchors.has(el)) {
    contextualAnchors.set(el, {
      parent: el.parentNode,
      nextSibling: el.nextSibling
    });
  }
  if (el.parentNode !== slot) {
    slot.appendChild(el);
  }
}

function restoreFromSlot(el) {
  const anchor = el && contextualAnchors.get(el);
  if (!anchor || !anchor.parent) return;
  if (el.parentNode !== anchor.parent) {
    if (anchor.nextSibling && anchor.nextSibling.parentNode === anchor.parent) {
      anchor.parent.insertBefore(el, anchor.nextSibling);
    } else {
      anchor.parent.appendChild(el);
    }
  }
}

function syncContextualWorkflow() {
  const isMobile = window.matchMedia('(max-width: 768px)').matches;

  // 1) Video Stüdyosu -> Kare Seçici (#framePickerPanel)
  const fpSlot = $('#fpContextualSlot');
  const fpActions = document.querySelector('#framePickerPanel .fp-row.fp-actions');
  const fpChips = $('#fpChips');
  if (fpSlot && fpActions) {
    if (isMobile) {
      parkInSlot(fpActions, fpSlot);
      if (fpChips) parkInSlot(fpChips, fpSlot);
    } else {
      if (fpChips) restoreFromSlot(fpChips);
      restoreFromSlot(fpActions);
    }
  }

  // 2) Video Stüdyosu -> Video Düzenleme Araçları (#videoToolsPanel)
  const vtSlot = $('#vtContextualSlot');
  const vtCards = document.querySelector('#videoToolsPanel .video-tool-cards');
  const vtAdv = document.querySelector('#videoToolsPanel .video-advanced-tools');
  const vtOptions = document.querySelector('#videoToolsPanel .video-tool-options');
  const vtActions = document.querySelector('#videoToolsPanel .audio-actions');
  if (vtSlot && vtCards && vtOptions) {
    if (isMobile && state.studio === 'video' && state.vmode === 'tools') {
      parkInSlot(vtCards, vtSlot);
      if (vtAdv) parkInSlot(vtAdv, vtSlot);
      parkInSlot(vtOptions, vtSlot);
      if (vtActions) parkInSlot(vtActions, vtSlot);
    } else {
      if (vtActions) restoreFromSlot(vtActions);
      restoreFromSlot(vtOptions);
      if (vtAdv) restoreFromSlot(vtAdv);
      restoreFromSlot(vtCards);
    }
  }

  // 3) Fotoğraf Stüdyosu -> Düzenle (#pane-edit)
  const edSlot = $('#edContextualSlot');
  const edCol = document.querySelector('#pane-edit .ed-grid > .ed-col:first-child');
  const edActions = document.querySelector('#pane-edit .pt-actions');
  if (edSlot && edCol) {
    if (isMobile && state.studio === 'photo' && state.tab === 'edit') {
      parkInSlot(edCol, edSlot);
      if (edActions) parkInSlot(edActions, edSlot);
    } else {
      if (edActions) restoreFromSlot(edActions);
      restoreFromSlot(edCol);
    }
  }

  // 4) Fotoğraf Stüdyosu -> Yüz ve Plaka Gizleme (#pane-redact)
  const rdSlot = $('#rdContextualSlot');
  const rdSide = document.querySelector('#pane-redact .rd-side');
  const rdFooter = document.querySelector('#pane-redact .rd-footer-bar');
  if (rdSlot && rdSide) {
    if (isMobile && state.studio === 'photo' && state.tab === 'redact') {
      parkInSlot(rdSide, rdSlot);
      if (rdFooter) parkInSlot(rdFooter, rdSlot);
    } else {
      if (rdFooter) restoreFromSlot(rdFooter);
      restoreFromSlot(rdSide);
    }
  }
}

window.addEventListener('resize', syncContextualWorkflow, { passive: true });
window.addEventListener('video-mode-changed', syncContextualWorkflow);
window.addEventListener('video-queue-updated', () => {
  syncContextualWorkflow();
  if (window.matchMedia('(max-width: 768px)').matches && state.studio === 'video') {
    const targetSlot = state.vmode === 'pick' ? $('#fpContextualSlot') : $('#vtContextualSlot');
    targetSlot?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
});

// Fotoğraf sekmeleri veya dosya seçimi değiştiğinde de bağlamsal yerleşimi güncelle
document.querySelectorAll('#studio-photo [data-tab]').forEach(btn => {
  btn.addEventListener('click', () => requestAnimationFrame(syncContextualWorkflow));
});
['edFile', 'rdFile'].forEach(id => {
  document.getElementById(id)?.addEventListener('change', () => {
    requestAnimationFrame(() => {
      syncContextualWorkflow();
      if (window.matchMedia('(max-width: 768px)').matches) {
        const slot = id === 'edFile' ? $('#edContextualSlot') : $('#rdContextualSlot');
        slot?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    });
  });
});
syncContextualWorkflow();

async function pwa() {
  if (!('serviceWorker' in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.register('./sw.js');
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) $('#update').hidden = false; });
    });
    // Güncelleme arka planda denetlenir: uygulamaya her dönüldüğünde yeni sürüm var mı bakılır.
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  } catch (e) { console.warn('SW kaydı başarısız', e); }
}
$('#update').addEventListener('click', () => location.reload());

document.querySelector(`.preset[data-preset="${state.activePreset}"]`)?.classList.add('active');
initPhotoTools();
initPdfTools();
initPhotoEdit();
initPreviewZoom();
initQueueTools();
$('#warmEngine')?.addEventListener('click', () => ensureEngine());
const applyStudioHash = initStudios();
renderTargets(); renderItems(); updateAction(); applyStudioHash(); pwa(); initOfflineHint();

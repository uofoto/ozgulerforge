// Kare seçici: ffmpeg.wasm beklemeden, tarayıcının kendi (donanım) video çözücüsüyle kareleri anında gösterir.
//
//  • MP4 / MOV / M4V  → mp4box ile ayrıştırılır, WebCodecs (VideoDecoder) ile çözülür. Videonun TÜM kareleri
//    küçük resim şeridine akarak dolar; seçilen kare en yakın anahtar kareden itibaren çözülüp TAM çözünürlükte,
//    birebir (kare-doğru) alınır. 10 sn'lik bir video saniyeler içinde şeritte görünür.
//  • Diğer kapsayıcılar (WebM, MKV …) ya da WebCodecs'in desteklemediği durumlar → <video> öğesiyle yedek mod.
//
// ffmpeg motoru bu modda hiç kullanılmaz; yüklenmesi beklenmez.
import { makeZip } from './zip.js';

const $ = id => document.getElementById(id);
const MP4_RE = /\.(mp4|m4v|mov|3gp)$/i;
const BIG_FILE = 2 * 1024 ** 3;          // bundan büyük dosyalarda örnekler belleğe alınmaz → yedek mod
const CACHE_BYTES = 256 * 1024 ** 2;     // tam çözünürlüklü kare önbelleği üst sınırı
const MAX_THUMBS = 360;                  // şeritteki en çok küçük resim (kare sayısı fazlaysa N karede bir)
const EL_MAX_THUMBS = 48;                // yedek modda her küçük resim bir arama (seek) demektir
const THUMB_PX = 128;                    // küçük resim yüksekliği (CSS'te 64 px; retina için 2x)
const AHEAD = 6, BEHIND = 8;             // seçilen kareyle birlikte önbelleğe alınan komşu kareler (ok tuşuyla gezinme anında olsun)
const BIG_PIXELS = 2.2e6;                // bundan büyük karelerde (1080p üstü) komşu önbelleği küçültülür: her kare onlarca MB'tır

const fmtTime = s => {
  const m = Math.floor(s / 60), r = s - m * 60;
  return `${String(m).padStart(2, '0')}:${r.toFixed(3).padStart(6, '0')}`;
};
const cleanName = name => (name || 'video').replace(/\.[^.]+$/, '').replace(/[^\p{L}\p{N}._-]+/gu, '_').slice(0, 80) || 'video';
const modeLabel = s => s.mode === 'webcodecs' ? 'Hızlı mod (WebCodecs)' : 'Yedek mod (<video>)';
const tick = () => new Promise(r => setTimeout(r, 0));

let mp4boxPromise = null;
function loadMp4box() {
  if (window.MP4Box) return Promise.resolve(window.MP4Box);
  mp4boxPromise ||= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = new URL('../vendor/mp4box/mp4box.all.min.js', import.meta.url).href;
    s.onload = () => window.MP4Box ? resolve(window.MP4Box) : reject(new Error('mp4box yüklenemedi.'));
    s.onerror = () => { mp4boxPromise = null; reject(new Error('mp4box dosyası yüklenemedi.')); };
    document.head.append(s);
  });
  return mp4boxPromise;
}

// Kaynak (dönmemiş) boyutlu bir görüntüyü, döndürme uygulayarak dw×dh'lik tuvale çizer.
function paint(ctx, src, rot, dw, dh) {
  ctx.save();
  ctx.clearRect(0, 0, dw, dh);
  ctx.translate(dw / 2, dh / 2);
  ctx.rotate(rot * Math.PI / 180);
  const w = rot % 180 ? dh : dw, h = rot % 180 ? dw : dh;
  ctx.drawImage(src, -w / 2, -h / 2, w, h);
  ctx.restore();
}

/* ───────────────────────── WebCodecs oturumu (MP4 / MOV) ───────────────────────── */
class WcSession {
  constructor(o) { Object.assign(this, o); this.chain = Promise.resolve(); this.cache = new Map(); this.cacheBytes = 0; this.closed = false; this.mode = 'webcodecs'; this.busy = 0; this.waiters = []; }

  static async open(file) {
    if (!('VideoDecoder' in window) || !('EncodedVideoChunk' in window)) throw new Error('Bu tarayıcıda WebCodecs yok.');
    if (!MP4_RE.test(file.name)) throw new Error('MP4 değil.');
    if (file.size > BIG_FILE) throw new Error('Dosya çok büyük.');
    const MP4Box = await loadMp4box();
    const { track, samples, description } = await WcSession.demux(MP4Box, file);
    if (!samples.length) throw new Error('Videoda kare bulunamadı.');
    const config = {
      codec: track.codec, codedWidth: track.video.width, codedHeight: track.video.height,
      ...(description ? { description } : {}), optimizeForLatency: true,
    };
    const sup = await VideoDecoder.isConfigSupported(config).catch(() => ({ supported: false }));
    if (!sup.supported) throw new Error(`Tarayıcı bu kodeği (${track.codec}) çözemiyor.`);
    // Sunum sırası (B-kareler yüzünden çözme sırasından farklıdır).
    const order = [...samples.keys()].sort((a, b) => samples[a].cts - samples[b].cts);
    const timescale = samples[0].timescale, t0 = samples[order[0]].cts;
    const tsOf = si => Math.round(samples[si].cts * 1e6 / timescale);
    const presByTs = new Map(order.map((si, p) => [tsOf(si), p]));
    const m = track.matrix;
    const rot = m ? (((Math.round(Math.atan2(m[1], m[0]) * 180 / Math.PI / 90) * 90) % 360) + 360) % 360 : 0;
    const w = track.video.width, h = track.video.height;
    return new WcSession({
      file, samples, order, config, presByTs, tsOf, rot, srcW: w, srcH: h,
      dispW: rot % 180 ? h : w, dispH: rot % 180 ? w : h,
      n: samples.length, timeOf: p => (samples[order[p]].cts - t0) / timescale,
    });
  }

  static demux(MP4Box, file) {
    return new Promise((resolve, reject) => {
      const mp4 = MP4Box.createFile();
      let track = null, description, expected = 0;
      const samples = [];
      mp4.onError = e => reject(new Error('MP4 çözümlenemedi: ' + e));
      mp4.onReady = info => { try {
        track = info.videoTracks[0];
        if (!track) return reject(new Error('Videoda görüntü akışı yok.'));
        expected = track.nb_samples;
        const trak = mp4.getTrackById(track.id);
        const e = trak.mdia.minf.stbl.stsd.entries[0], box = e.avcC || e.hvcC || e.av1C;
        if (box) {
          const DS = window.DataStream || MP4Box.DataStream;   // mp4box tarayıcı derlemesinde global `DataStream` olarak gelir
          if (!DS) throw new Error('mp4box DataStream bulunamadı.');
          const ds = new DS(undefined, 0, DS.BIG_ENDIAN); box.write(ds); description = new Uint8Array(ds.buffer, 8);
        }
        mp4.setExtractionOptions(track.id, null, { nbSamples: 500 });
        mp4.start();
      } catch (e) { reject(e); } };
      mp4.onSamples = (id, user, list) => {
        for (const s of list) samples.push({ data: s.data, cts: s.cts, is_sync: s.is_sync, timescale: s.timescale });
        if (list.length) mp4.releaseUsedSamples(id, list[list.length - 1].number + 1);
      };
      (async () => {
        const CH = 8 * 1048576;
        for (let off = 0; off < file.size; off += CH) {
          const buf = await file.slice(off, off + CH).arrayBuffer();
          buf.fileStart = off;
          mp4.appendBuffer(buf);
          if (off && !(off / CH % 4)) await tick();
        }
        mp4.flush();
        if (!track) throw new Error('MP4 başlığı (moov) okunamadı.');
        if (samples.length < expected * 0.98) throw new Error('MP4 örnekleri eksik okundu.');
        resolve({ track, samples, description });
      })().catch(reject);
    });
  }

  chunk(si) {
    const s = this.samples[si];
    return new EncodedVideoChunk({ type: s.is_sync ? 'key' : 'delta', timestamp: this.tsOf(si), data: s.data });
  }

  // Kullanıcı bir kareye giderken tarama duraklar; çözücü gücü önce kullanıcıya gider.
  async gate() { while (this.busy > 0 && !this.closed) await new Promise(r => this.waiters.push(r)); }
  wake() { const w = this.waiters; this.waiters = []; for (const r of w) r(); }

  // 1. aşama: yalnızca anahtar kareler çözülür (bağımsızdırlar) → şerit saniyenin altında seyrek de olsa dolar.
  // 2. aşama: tüm kareler sırayla çözülüp şerit tam doldurulur (arka planda, kullanıcıya yol vererek).
  // onThumb(t, frame, exact): exact=false → anahtar kare, o küçük resmin karesine yakın bir kare.
  async scanThumbs(step, onThumb, onProgress) {
    let err = null, done = 0, phase = 1;
    const dec = new VideoDecoder({
      output: f => {
        const p = this.presByTs.get(f.timestamp);
        try {
          if (p !== undefined && !this.closed) {
            if (phase === 1) onThumb(Math.min(Math.ceil(this.n / step) - 1, Math.round(p / step)), f, false);
            else if (p % step === 0) onThumb(p / step, f, true);
          }
        } finally { f.close(); }
        if (phase === 2) onProgress?.(++done);
      },
      error: e => { err = e; },
    });
    dec.configure(this.config);
    const feed = async i => {
      await this.gate();
      if (this.closed) return false;
      if (err) throw err;
      dec.decode(this.chunk(i));
      if (dec.decodeQueueSize > 8) await new Promise(r => dec.addEventListener('dequeue', r, { once: true }));
      return true;
    };
    try {
      for (let i = 0; i < this.samples.length; i++) if (this.samples[i].is_sync && !await feed(i)) return;
      await dec.flush(); if (err) throw err;
      phase = 2; dec.reset(); dec.configure(this.config);
      for (let i = 0; i < this.samples.length; i++) if (!await feed(i)) return;
      await dec.flush(); if (err) throw err;
    } finally { try { dec.close(); } catch { } }
  }

  seekDecoder() {
    if (this.dec && this.dec.state === 'configured') return this.dec;
    this.sink = null;
    this.dec = new VideoDecoder({
      output: f => { if (this.sink) this.sink(f); else f.close(); },
      error: e => { this.decErr = e; },
    });
    this.dec.configure(this.config);
    return this.dec;
  }

  remember(p, bmp) {
    const frameBytes = this.srcW * this.srcH * 4;
    const limit = (this.srcW * this.srcH > BIG_PIXELS) ? Math.min(CACHE_BYTES, 96 * 1024 ** 2) : CACHE_BYTES;
    this.cache.set(p, bmp); this.cacheBytes += frameBytes;
    while (this.cacheBytes > limit && this.cache.size > 1) {
      const [k, v] = this.cache.entries().next().value;
      this.cache.delete(k); v.close(); this.cacheBytes -= frameBytes;
    }
  }

  // p. sunum karesini tam çözünürlükte (dönmemiş ImageBitmap) verir. Eski istekler (isStale) atlanır → null.
  getFrame(p, isStale) {
    this.busy++;
    const run = this.chain.then(async () => {
      if (this.closed || (isStale && isStale())) return null;
      const hit = this.cache.get(p);
      if (hit) { this.cache.delete(p); this.cache.set(p, hit); return hit; }
      const si = this.order[p];
      let k = si; while (k > 0 && !this.samples[k].is_sync) k--;
      const pending = [], big = this.srcW * this.srcH > BIG_PIXELS;
      const seq = this.lastP !== undefined && Math.abs(p - this.lastP) === 1;   // ardışık gezinme: ilerisini daha çok önden çöz
      const ahead = big ? (seq ? 4 : 1) : (seq ? 12 : AHEAD), behind = big ? 2 : BEHIND;
      this.lastP = p;
      this.decErr = null;
      const dec = this.seekDecoder();
      this.sink = f => {
        const q = this.presByTs.get(f.timestamp);
        if (q !== undefined && q <= p + ahead && q >= p - behind) pending.push(createImageBitmap(f).then(b => [q, b]));
        f.close();
      };
      try {
        const last = Math.min(this.samples.length - 1, si + ahead);
        for (let i = k; i <= last; i++) {
          dec.decode(this.chunk(i));
          if (dec.decodeQueueSize > 24) await new Promise(r => dec.addEventListener('dequeue', r, { once: true }));
        }
        await dec.flush();
      } catch (e) { try { dec.close(); } catch { } this.dec = null; throw e; }
      finally { this.sink = null; }
      if (this.decErr) { try { dec.close(); } catch { } this.dec = null; throw this.decErr; }
      let target = null;
      for (const [q, b] of await Promise.all(pending)) {
        if (this.cache.has(q)) { b.close(); continue; }
        this.remember(q, b);
        if (q === p) target = b;
      }
      if (!target) throw new Error('Kare çözülemedi.');
      return target;
    });
    this.chain = run.catch(() => { });
    run.catch(() => { }).then(() => { if (--this.busy <= 0) { this.busy = 0; this.wake(); } });
    return run;
  }

  close() {
    this.closed = true; this.wake();
    try { this.dec?.close(); } catch { }
    for (const b of this.cache.values()) b.close();
    this.cache.clear(); this.samples = [];
  }
}

/* ───────────────────────── <video> yedek oturumu ───────────────────────── */
class ElSession {
  constructor(file, fps) { this.file = file; this.fps = fps || 30; this.chain = Promise.resolve(); this.closed = false; this.mode = 'video'; this.rot = 0; }

  static async open(file, fps) {
    const s = new ElSession(file, fps);
    const v = s.video = document.createElement('video');
    v.muted = true; v.playsInline = true; v.preload = 'auto';
    s.url = URL.createObjectURL(file);
    await new Promise((res, rej) => {
      v.onloadedmetadata = res;
      v.onerror = () => rej(new Error('Bu biçim tarayıcıda doğrudan açılamıyor. “Video dönüştür” bölümünden MP4’e çevirip tekrar deneyin.'));
      v.src = s.url;
    });
    if (!isFinite(v.duration) || !v.videoWidth) throw new Error('Video süresi/boyutu okunamadı.');
    s.srcW = s.dispW = v.videoWidth; s.srcH = s.dispH = v.videoHeight;
    s.n = Math.max(1, Math.round(v.duration * s.fps));
    s.timeOf = p => p / s.fps;
    return s;
  }

  async seek(p) {
    const v = this.video, t = Math.min(Math.max(0, v.duration - 0.001), (p + 0.5) / this.fps);
    if (Math.abs(v.currentTime - t) < 1e-4 && v.readyState >= 2) return;
    await new Promise((res, rej) => {
      const ok = () => { v.removeEventListener('error', bad); res(); };
      const bad = () => { v.removeEventListener('seeked', ok); rej(new Error('Arama başarısız.')); };
      v.addEventListener('seeked', ok, { once: true }); v.addEventListener('error', bad, { once: true });
      v.currentTime = t;
    });
  }

  getFrame(p, isStale) {
    const run = this.chain.then(async () => {
      if (this.closed || (isStale && isStale())) return null;
      await this.seek(p);
      const bmp = await createImageBitmap(this.video);
      this.last?.close(); this.last = bmp;
      return bmp;
    });
    this.chain = run.catch(() => { });
    return run;
  }

  async scanThumbs(step, onThumb, onProgress) {
    // Çok fazla arama yavaş olur; küçük resimler seyrek örneklenir.
    for (let t = 0, p = 0; p < this.n; t++, p += step) {
      if (this.closed) return;
      await this.chain;
      const run = this.chain.then(async () => { if (this.closed) return; await this.seek(p); onThumb(t, this.video, true); });
      this.chain = run.catch(() => { });
      await run; onProgress?.(t + 1);
    }
  }

  close() { this.closed = true; this.last?.close(); this.video.removeAttribute('src'); this.video.load(); URL.revokeObjectURL(this.url); }
}

/* ───────────────────────── Arayüz ───────────────────────── */
const panel = $('framePickerPanel');
if (panel) init();

function init() {
  const stage = $('fpStage'), sctx = stage.getContext('2d'), strip = $('fpStrip'), slider = $('fpSlider');
  const info = $('fpInfo'), statusEl = $('fpStatus'), srcSel = $('fpSource'), srcLabel = $('fpSourceLabel');
  const chips = $('fpChips'), zipBtn = $('fpZip');
  let session = null, item = null, loadId = 0, reqId = 0, cur = 0, step = 1, thumbCanvases = [], thumbOk = [], stageP = -1, stageExact = false;
  const selected = new Set();

  const status = (t, err = false) => { statusEl.textContent = t; statusEl.classList.toggle('audio-error', err); };
  const videoItems = () => (window.__app?.items || []).filter(it => it.file && (it.kind === 'video' || /^video\//i.test(it.file.type || '') || /\.(mp4|m4v|mov|mkv|avi|webm|wmv|flv|ts|mts|m2ts|mpg|mpeg|3gp|ogv)$/i.test(it.file.name)));
  const visible = () => !panel.hidden && panel.offsetParent !== null && document.body.dataset.vmode === 'pick';
  const fpsOf = it => { const m = /^(\d+)\/(\d+)$/.exec(it?.info?.fps || ''); return m && +m[2] ? +m[1] / +m[2] : (parseFloat(it?.info?.fps) || 0); };

  function setControls(on) {
    panel.querySelectorAll('[data-fp-step],#fpDownload,#fpCopy,#fpAdd').forEach(b => { b.disabled = !on; });
    slider.disabled = !on;
    zipBtn.disabled = !on || !selected.size;
  }

  function closeSession() {
    loadId++; reqId++;
    session?.close(); session = null; item = null;
    strip.replaceChildren(); thumbCanvases = []; thumbOk = []; selected.clear(); renderChips();
    sctx.clearRect(0, 0, stage.width, stage.height); stage.width = 16; stage.height = 9;
    stageP = -1; stageExact = false; info.textContent = '—'; slider.max = 0; slider.value = 0;
    setControls(false);
  }

  function renderChips() {
    chips.replaceChildren();
    for (const p of [...selected].sort((a, b) => a - b)) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'fp-chip'; b.dataset.p = p; b.title = 'Seçimden çıkar';
      b.textContent = `#${p + 1} ✕`;
      chips.append(b);
    }
    zipBtn.textContent = `Seçilenleri ZIP indir (${selected.size})`;
    zipBtn.disabled = !session || !selected.size;
    strip.querySelectorAll('.fp-thumb').forEach(t => t.classList.toggle('sel', selected.has(+t.dataset.p)));
  }

  function showThumbInstantly(p) {
    const t = Math.floor(p / step);
    if (!thumbOk[t]) return false;
    paint(sctx, thumbCanvases[t], 0, stage.width, stage.height); // küçük resim zaten döndürülmüş
    return true;
  }

  function updateInfo(extra = '') {
    if (!session) return;
    info.textContent = `Kare ${cur + 1} / ${session.n} · ${fmtTime(session.timeOf(cur))}${extra}`;
  }

  async function goTo(p, { scroll = true } = {}) {
    if (!session) return;
    p = Math.max(0, Math.min(session.n - 1, p | 0));
    cur = p; slider.value = p;
    const t = Math.floor(p / step);
    strip.querySelectorAll('.fp-thumb.on').forEach(x => x.classList.remove('on'));
    const tb = strip.children[t];
    if (tb) { tb.classList.add('on'); if (scroll) tb.scrollIntoView({ block: 'nearest', inline: 'center' }); }
    stageExact = false;
    const inst = showThumbInstantly(p);
    updateInfo(inst ? ' · netleşiyor…' : ' · çözülüyor…');
    const id = ++reqId, s = session;
    try {
      const bmp = await s.getFrame(p, () => id !== reqId);
      if (!bmp || id !== reqId || s !== session) return;
      stage.width = s.dispW; stage.height = s.dispH;
      paint(sctx, bmp, s.rot, s.dispW, s.dispH);
      stageP = p; stageExact = true;
      updateInfo(` · ${s.dispW}×${s.dispH}`);
    } catch (e) {
      if (id === reqId) { updateInfo(''); status('Kare çözülemedi: ' + (e?.message || e), true); }
    }
  }

  function buildStrip() {
    const s = session;
    step = Math.max(1, Math.ceil(s.n / (s.mode === 'video' ? EL_MAX_THUMBS : MAX_THUMBS)));
    const T = Math.ceil(s.n / step), tw = Math.max(16, Math.round(THUMB_PX * s.dispW / s.dispH));
    const frag = document.createDocumentFragment();
    thumbCanvases = []; thumbOk = new Array(T).fill(false);
    for (let t = 0; t < T; t++) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'fp-thumb'; b.dataset.p = t * step; b.setAttribute('role', 'option');
      const c = document.createElement('canvas'); c.width = tw; c.height = THUMB_PX;
      const l = document.createElement('span'); l.textContent = t * step + 1;
      b.append(c, l); frag.append(b); thumbCanvases.push(c);
    }
    strip.replaceChildren(frag);
  }

  async function load(it) {
    closeSession();
    const id = loadId;
    item = it;
    status('Video açılıyor…');
    let s;
    try { s = await WcSession.open(it.file); }
    catch (e1) {
      try { s = await ElSession.open(it.file, fpsOf(it)); status('', false); }
      catch (e2) { if (id === loadId) status(e2?.message || String(e2), true); return; }
      s.reason = e1?.message;
    }
    if (id !== loadId) { s.close(); return; }
    session = s;
    slider.max = s.n - 1; slider.value = 0;
    stage.width = s.dispW; stage.height = s.dispH;
    buildStrip(); setControls(true); renderChips();
    const approx = s.mode === 'video' ? ` (yedek mod${s.reason ? ': ' + s.reason : ''}; kare sayısı süre × kare hızından tahmin edildi)` : '';
    status(`${modeLabel(s)} · ${s.n} kare${approx}. Küçük resimler dolduruluyor…`);
    const t0 = performance.now();
    const scan = s.scanThumbs(step, (t, frame, exact) => {
      const c = thumbCanvases[t]; if (!c) return;
      if (!exact && thumbOk[t]) return;              // yaklaşık (anahtar kare) küçük resim, doluysa dokunma
      paint(c.getContext('2d'), frame, s.rot, c.width, c.height);
      thumbOk[t] = true;
      if (t === Math.floor(cur / step) && !stageExact) showThumbInstantly(cur);
    }, n => {
      if (id !== loadId) return;
      if (n === s.n || n % 30 === 0) status(`${modeLabel(s)} · ${n} / ${s.n} kare işlendi…`);
    });
    goTo(0);
    try {
      await scan;
      if (id === loadId) status(`${modeLabel(s)} · ${s.n} kare hazır (${((performance.now() - t0) / 1000).toFixed(1)} sn).${step > 1 ? ` Şeritte her ${step}. kare görünür; ok tuşları her kareyi gezer.` : ''}`);
    } catch (e) {
      if (id === loadId) status('Küçük resim taraması durdu: ' + (e?.message || e) + ' — kare gezinme yine de çalışır.', true);
    }
  }

  async function fullCanvas(p) {
    const s = session;
    const bmp = await s.getFrame(p, null);
    if (!bmp) throw new Error('Kare alınamadı.');
    const c = document.createElement('canvas'); c.width = s.dispW; c.height = s.dispH;
    paint(c.getContext('2d'), bmp, s.rot, s.dispW, s.dispH);
    return c;
  }
  const toPng = c => new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('PNG üretilemedi.')), 'image/png'));
  const frameName = p => `${cleanName(item.file.name)}_kare_${String(p + 1).padStart(6, '0')}.png`;
  function save(blob, name) {
    const a = document.createElement('a'), u = URL.createObjectURL(blob);
    a.href = u; a.download = name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 30000);
  }

  // Olaylar
  panel.addEventListener('click', async e => {
    const th = e.target.closest('.fp-thumb');
    if (th) { goTo(+th.dataset.p, { scroll: false }); return; }
    const ch = e.target.closest('.fp-chip');
    if (ch) { selected.delete(+ch.dataset.p); renderChips(); return; }
    const st = e.target.closest('[data-fp-step]');
    if (st) { goTo(cur + +st.dataset.fpStep); return; }
  });
  slider.addEventListener('input', () => goTo(+slider.value));
  $('fpAdd').addEventListener('click', () => { selected.has(cur) ? selected.delete(cur) : selected.add(cur); renderChips(); });
  $('fpDownload').addEventListener('click', async () => {
    if (!session) return;
    try { const c = stageExact && stageP === cur ? stage : await fullCanvas(cur); save(await toPng(c), frameName(cur)); status(`Kare ${cur + 1} PNG olarak indirildi.`); }
    catch (e) { status(e.message, true); }
  });
  $('fpCopy').addEventListener('click', async () => {
    if (!session) return;
    try {
      if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') throw new Error('Bu tarayıcı panoya görsel kopyalamayı desteklemiyor.');
      const c = stageExact && stageP === cur ? stage : await fullCanvas(cur);
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': toPng(c) })]);
      status(`Kare ${cur + 1} panoya kopyalandı.`);
    } catch (e) { status(e.message || String(e), true); }
  });
  zipBtn.addEventListener('click', async () => {
    if (!session || !selected.size) return;
    zipBtn.disabled = true;
    try {
      const entries = []; let i = 0;
      for (const p of [...selected].sort((a, b) => a - b)) {
        status(`ZIP hazırlanıyor… ${++i} / ${selected.size}`);
        entries.push({ name: frameName(p), data: await toPng(await fullCanvas(p)) });
      }
      save(await makeZip(entries), `${cleanName(item.file.name)}_secili_kareler.zip`);
      status(`${entries.length} kare ZIP olarak indirildi.`);
    } catch (e) { status(e.message || String(e), true); }
    finally { zipBtn.disabled = !selected.size; }
  });
  document.addEventListener('keydown', e => {
    if (!visible() || !session || e.altKey || e.ctrlKey || e.metaKey) return;
    const tag = e.target.tagName;
    if (e.target === slider) { if (e.key.startsWith('Arrow')) return; }            // aralık kutusu oku kendisi işler
    else if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    else if (tag === 'BUTTON' && (e.key === 'Enter' || e.key === ' ')) return;     // düğmenin kendi tıklaması
    const big = e.shiftKey ? 10 : 1;
    if (e.key === 'ArrowRight') goTo(cur + big); else if (e.key === 'ArrowLeft') goTo(cur - big);
    else if (e.key === 'Home') goTo(0); else if (e.key === 'End') goTo(session.n - 1);
    else if (e.key === 'Enter') $('fpAdd').click();
    else return;
    e.preventDefault();
  });

  srcSel.addEventListener('change', () => { const it = videoItems().find(x => String(x.id) === srcSel.value); if (it) load(it); });

  function refresh() {
    if (!visible()) { if (session || item) closeSession(); return; }
    const items = videoItems();
    srcSel.replaceChildren(...items.map(it => { const o = document.createElement('option'); o.value = it.id; o.textContent = it.file.name; return o; }));
    srcLabel.hidden = items.length < 2;
    if (!items.length) { if (session || item) closeSession(); status('Bir video ekleyin; kareler anında burada belirir.'); return; }
    if (item && items.includes(item)) { srcSel.value = item.id; return; }
    srcSel.value = items[0].id;
    load(items[0]);
  }
  window.addEventListener('video-queue-updated', refresh);
  window.addEventListener('video-mode-changed', refresh);
  window.addEventListener('pagehide', closeSession);
  setControls(false);
  refresh();
}

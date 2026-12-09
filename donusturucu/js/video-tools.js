import { estimateMemory, memoryBudget, fmtBytes, WASM_MAX } from './memory.js';
const $ = id => document.getElementById(id);
const tools = {
  trim: 'Video kırpma', compress: 'Video sıkıştırma', resolution: 'Çözünürlük değiştirme',
  extractAudio: 'Videodan ses çıkarma', mute: 'Videoyu sessize alma', rotate: 'Video döndürme',
  merge: 'Video birleştirme', fps: 'FPS değiştirme', aspect: 'Dikey / yatay kadraj',
  targetsize: 'Hedef boyuta sıkıştırma', bitrate: 'Bitrate ayarı',
};
let selectedTool = 'trim', busy = false, runId = 0, sourceId = null, sourceUrl = null, previewUrl = null, candidate = null;
let autoPreviewTimer = null, previewRevision = 0, pendingPreview = false, cancelRequested = false;
const status = (text, error = false) => { const node = $('videoToolStatus'); node.textContent = text; node.classList.toggle('audio-error', error); };
const cleanName = name => (name || 'video').replace(/\.[^.]+$/, '').replace(/[^\p{L}\p{N}._-]+/gu, '_').slice(0, 80) || 'video';
const videoItems = () => (window.__app?.items || []).filter(it => it.file && (it.kind === 'video' || /^video\//i.test(it.file.type || '') || /\.(mp4|m4v|mov|mkv|avi|webm|wmv|flv|ts|mts|m2ts|mpg|mpeg)$/i.test(it.file.name)));
const encoderArgs = (crf, preset = 'ultrafast') => ['-c:v', 'libx264', '-preset', preset, '-crf', String(crf), '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart'];
// libx264 + yuv420p tek sayılı genişlik/yükseklikte hata verir; boyutlar çifte yuvarlanır.
const EVEN = 'scale=trunc(iw/2)*2:trunc(ih/2)*2';
const rateArgs = kbps => ['-c:v', 'libx264', '-preset', 'veryfast', '-b:v', `${kbps}k`, '-maxrate', `${Math.round(kbps * 1.3)}k`, '-bufsize', `${Math.round(kbps * 2)}k`, '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart'];
const fpsOfStr = s => { const m = /^(\d+)\/(\d+)$/.exec(s || ''); return m && +m[2] ? +m[1] / +m[2] : (parseFloat(s) || 0); };
// Hedef MB → video bitrate (kbps). Ses 128 kbps, kapsayıcı payı için %5 pay bırakılır.
function targetKbps(info, hasAudio) {
  const mb = Number($('videoTargetMB').value);
  if (!Number.isFinite(mb) || mb <= 0) throw new Error('Hedef boyut (MB) sıfırdan büyük olmalı.');
  const dur = Number(info.duration);
  if (!Number.isFinite(dur) || dur <= 0) throw new Error('Video süresi okunamadığı için hedef boyut hesaplanamadı.');
  const v = Math.floor((mb * 1048576 * 8 / dur * 0.95 - (hasAudio ? 128000 : 0)) / 1000);
  if (v < 100) throw new Error('Hedef boyut bu süre için çok küçük (en az ~100 kbps video bitrate gerekir). Daha büyük bir MB değeri girin.');
  return v;
}
function memoryConfirm(items) {
  const budget = memoryBudget(); let total = 0, worst = 0;
  for (const it of items) { const e = estimateMemory(it, { group: 'video', enc: ['libx264'] }); if (e) { worst = Math.max(worst, e.wasm); total += e.total; } }
  const tooBig = worst > WASM_MAX;
  if (!tooBig && total <= budget.bytes) return true;
  return confirm(`Tahmini bellek ihtiyacı ≈ ${fmtBytes(total)} (cihaz bütçesi ≈ ${fmtBytes(budget.bytes)}). ${tooBig ? 'Bu işlem büyük olasılıkla tarayıcıyı çökertir. ' : ''}Yine de devam edilsin mi?`);
}
async function handleToolError(e) {
  if (cancelRequested) { status('İşlem iptal edildi.'); return; }
  if (e && e.fault) {
    try { await window.__app?.engine?.reset(); } catch {}
    status(`FFmpeg çöktü (${e.message || 'bilinmeyen hata'}). Motor yeniden başlatıldı; daha küçük bir dosya ya da düşük çözünürlük deneyin.`, true);
    return;
  }
  status(e?.message || String(e), true);
}

function clearPreview() {
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = null; candidate = null;
  $('videoToolVersionSwitch').hidden = true;
  $('videoToolDownload').hidden = true;
  $('videoToolAudioPreview').hidden = true; $('videoToolAudioPreview').removeAttribute('src'); $('videoToolAudioPreview').load();
  $('videoToolPreview').hidden = false;
  if (sourceUrl) $('videoToolPreview').src = sourceUrl;
  $('videoToolPreview').load(); $('videoToolPreviewLabel').textContent = 'Orijinal video';
  setPreviewVersion('original');
}

function refreshSourcePreview() {
  const select = $('videoToolSource'), items = videoItems();
  if (sourceId && !items.some(it => String(it.id) === String(sourceId))) { sourceId = null; clearPreview(); }
  select.replaceChildren();
  items.forEach((it, i) => {
    const option = document.createElement('option'); option.value = String(it.id); option.textContent = it.origName || it.file.name; select.append(option);
    if (sourceId == null && i === 0) sourceId = String(it.id);
  });
  if (sourceId != null) select.value = String(sourceId);
  select.disabled = busy || items.length < 2;
  $('videoToolSourceLabel').hidden = items.length < 2;
  const item = items.find(it => String(it.id) === String(sourceId));
  if (!item) {
    if (sourceUrl) URL.revokeObjectURL(sourceUrl); sourceUrl = null;
    if (!candidate) $('videoToolPreviewPanel').hidden = true;
    return;
  }
  $('videoToolPreviewPanel').hidden = false;
  if (!sourceUrl || $('videoToolPreview').dataset.fileId !== String(item.id)) {
    if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    sourceUrl = URL.createObjectURL(item.file);
    $('videoToolPreview').dataset.fileId = String(item.id);
    if (!candidate) $('videoToolPreview').src = sourceUrl;
    $('videoToolPreview').load();
  }
  if (!candidate) setPreviewVersion('original');
}

function selectTool(tool) {
  selectedTool = tool;
  clearPreview();
  document.querySelectorAll('[data-video-tool]').forEach(b => {
    const on = b.dataset.videoTool === tool;
    b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
  });
  document.querySelectorAll('[data-video-show]').forEach(x => { x.hidden = !x.dataset.videoShow.split(' ').includes(tool); });
  status(`${tools[tool]} seçildi. Önizleme hazırlanıyor…`);
  scheduleAutoPreview(250, false);
}

function scheduleAutoPreview(delay = 350, reset = true) {
  clearTimeout(autoPreviewTimer); autoPreviewTimer = null;
  const revision = ++previewRevision;
  if (reset) clearPreview();
  const count = videoItems().length;
  if (!count) return;
  if (selectedTool === 'merge' && count < 2) { status('Birleştirme için en az iki video ekleyin.'); return; }
  status(`${tools[selectedTool]} · değişiklik otomatik hazırlanıyor…`);
  autoPreviewTimer = setTimeout(() => {
    autoPreviewTimer = null;
    if (busy) { pendingPreview = true; return; }
    makePreview(revision);
  }, delay);
}

function setControlsBusy(value) {
  document.querySelectorAll('#videoToolsPanel [data-video-tool], #videoToolsPanel input, #videoToolsPanel select, [data-video-preview-version]').forEach(x => { x.disabled = value; });
  $('videoToolDownload').disabled = value;
  $('videoToolCancel').hidden = !value;
  $('videoToolSource').disabled = value || videoItems().length < 2;
}

function showResult(entry, sourceItem, isAutoPreview = true) {
  clearPreview(); candidate = entry; previewUrl = URL.createObjectURL(entry.blob);
  refreshSourcePreview();
  $('videoToolPreviewPanel').hidden = false;
  $('videoToolVersionSwitch').hidden = false;
  $('videoToolDownload').hidden = false;
  setPreviewVersion('result');
  status(`${isAutoPreview ? 'Otomatik önizleme hazır' : 'Tam çıktı hazır'}: ${sourceItem?.origName || sourceItem?.file.name || 'video'}.`);
}

function setPreviewVersion(version) {
  $('videoToolPreview').pause(); $('videoToolAudioPreview').pause();
  const isResult = version === 'result' && !!candidate && !!previewUrl;
  const isAudio = isResult && candidate.mime.startsWith('audio/');
  $('videoToolPreview').hidden = isAudio;
  $('videoToolAudioPreview').hidden = !isAudio;
  if (isResult) {
    $('videoToolPreviewLabel').textContent = 'İşlenmiş sonuç';
    if (isAudio) { $('videoToolAudioPreview').src = previewUrl; $('videoToolAudioPreview').load(); }
    else { $('videoToolPreview').src = previewUrl; $('videoToolPreview').load(); }
  } else {
    $('videoToolPreviewLabel').textContent = 'Orijinal video';
    if (sourceUrl) { $('videoToolPreview').src = sourceUrl; $('videoToolPreview').load(); }
  }
  document.querySelectorAll('[data-video-preview-version]').forEach(button => {
    const on = button.dataset.videoPreviewVersion === (isResult ? 'result' : 'original');
    button.classList.toggle('on', on); button.setAttribute('aria-pressed', String(on));
  });
}

async function readyFiles() {
  const app = window.__app;
  if (!app?.ensureEngine) throw new Error('Video motoru hazırlanamadı. Sayfayı yenileyip tekrar deneyin.');
  if (!videoItems().length) throw new Error('Önce ana dosya alanından bir veya daha fazla video ekleyin.');
  status('Video motoru hazırlanıyor…');
  await app.ensureEngine();
  if (!app.ready) throw new Error(app.engineError || 'Video motoru başlatılamadı.');
  for (let i = 0; i < 160; i++) {
    const items = videoItems();
    if (items.length && items.every(it => it.info || it.status === 'error')) break;
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  const items = videoItems().filter(it => it.info && it.kind === 'video' && it.status !== 'error');
  if (!items.length) throw new Error('Kuyrukta işlenebilir video bulunamadı.');
  return items;
}

async function runSingle(engine, item, operation, index, batchSize, id, preview = false) {
  const file = item.file, inputId = `videotool_${id}_${index}`;
  let path, outPath;
  try {
    path = await engine.mountInput(inputId, file);
    const info = item.info || await engine.probe(path, file);
    const hasAudio = info.streams.some(s => s.type === 'audio');
    const ext = operation === 'extractAudio' ? 'mp3' : 'mp4';
    outPath = `/out/vtool_${id}_${index}.${ext}`;
    let args = ['-hide_banner', '-y', '-i', path];
    let usedKbps = 0;
    if (operation === 'trim') {
      const start = Math.max(0, Number($('videoTrimStart').value) || 0);
      const cutAmount = Math.max(0, Number($('videoTrimDuration').value) || 0);
      if (!Number.isFinite(cutAmount) || cutAmount <= 0) throw new Error('Kesilecek süre sıfırdan büyük olmalı.');
      if (info.duration && start >= info.duration) throw new Error('Başlangıç zamanı videonun süresinden kısa olmalı.');
      // Seçenek A: Videodan kesilecek süre (cutAmount) kadar kısaltılır.
      // Başlangıç X'ten başlar, sondan cutAmount kadar eksiltilir; kalan süre en az 0.1 sn olacak şekilde hesaplanır.
      const totalDur = Number(info.duration) || 0;
      const effectiveEnd = totalDur > 0 ? Math.max(start + 0.1, totalDur - cutAmount) : null;
      const duration = effectiveEnd !== null ? Math.max(0.1, effectiveEnd - start) : cutAmount;
      args.push('-ss', String(start), '-t', String(duration), '-map', '0:v:0', '-map', '0:a:0?', '-vf', preview ? 'scale=-2:480' : EVEN, ...encoderArgs(23));
    } else if (operation === 'compress') {
      args.push('-map', '0:v:0', '-map', '0:a:0?', '-vf', preview ? 'scale=-2:480' : EVEN, ...encoderArgs($('videoCrf').value, 'veryfast'));
    } else if (operation === 'resolution') {
      const height = Math.min(preview ? 480 : Infinity, Number($('videoResolution').value) || 720);
      args.push('-map', '0:v:0', '-map', '0:a:0?', '-vf', `scale=-2:trunc(min(ih\\,${height})/2)*2`, ...encoderArgs(23));
    } else if (operation === 'aspect') {
      let [width, height] = $('videoAspectRatio').value.split(':').map(Number);
      if (!Number.isInteger(width) || !Number.isInteger(height) || width < 2 || height < 2) throw new Error('Geçerli bir en-boy oranı seçin.');
      if (preview) { const scale = Math.min(1, 480 / Math.max(width, height)); width = Math.max(2, Math.floor(width * scale / 2) * 2); height = Math.max(2, Math.floor(height * scale / 2) * 2); }
      const fit = $('videoAspectFit').value;
      const vf = fit === 'pad'
        ? `scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2,setsar=1`
        : `scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},setsar=1`;
      args.push('-map', '0:v:0', '-map', '0:a:0?', '-vf', vf, ...encoderArgs(23));
    } else if (operation === 'extractAudio') {
      if (!hasAudio) throw new Error(`${file.name}: ses akışı bulunamadı.`);
      args = ['-hide_banner', '-y', '-i', path, '-map', '0:a:0', '-vn', ...(preview ? ['-t', '5'] : []), '-c:a', 'libmp3lame', '-b:a', '192k'];
    } else if (operation === 'mute') {
      args.push('-map', '0:v:0', '-an', '-vf', preview ? 'scale=-2:480' : EVEN, '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '23', '-pix_fmt', 'yuv420p', '-movflags', '+faststart');
    } else if (operation === 'rotate') {
      const rotation = $('videoRotation').value;
      const filter = rotation === '180' ? 'hflip,vflip' : `transpose=${rotation}`;
      args.push('-map', '0:v:0', '-map', '0:a:0?', '-vf', `${filter},${preview ? 'scale=-2:480' : EVEN}`, ...encoderArgs(23));
    } else if (operation === 'fps') {
      args.push('-map', '0:v:0', '-map', '0:a:0?', '-vf', `fps=${Number($('videoFps').value) || 30},${preview ? 'scale=-2:480' : EVEN}`, ...encoderArgs(23));
    } else if (operation === 'bitrate' || operation === 'targetsize') {
      usedKbps = operation === 'bitrate' ? Math.max(100, Math.min(50000, Number($('videoBitrateKbps').value) || 2000)) : targetKbps(info, hasAudio);
      args.push('-map', '0:v:0', '-map', '0:a:0?', '-vf', preview ? 'scale=-2:480' : EVEN, ...rateArgs(usedKbps));
    }
    if (preview && !['trim', 'extractAudio'].includes(operation)) args.push('-t', '5');
    args.push(outPath);
    status(`${tools[operation]} · ${index + 1}/${batchSize}: ${file.name}`);
    const result = await engine.run(args, { maxLog: 250 });
    if (result.code !== 0) throw new Error(result.log.split('\n').filter(Boolean).slice(-3).join(' ') || 'FFmpeg işlemi başarısız oldu.');
    let blob = new Blob([await engine.readOut(outPath)], { type: operation === 'extractAudio' ? 'audio/mpeg' : 'video/mp4' });
    let note = '';
    if (operation === 'targetsize' && !preview) {
      const goal = Number($('videoTargetMB').value) * 1048576;
      if (blob.size > goal * 1.02) { // tek geçişli bitrate hedefi aştıysa oranla düzeltip bir kez daha dene
        const k = Math.floor(usedKbps * goal / blob.size * 0.97);
        if (k >= 100) {
          args[args.indexOf('-b:v') + 1] = `${k}k`; args[args.indexOf('-maxrate') + 1] = `${Math.round(k * 1.3)}k`; args[args.indexOf('-bufsize') + 1] = `${Math.round(k * 2)}k`;
          status(`${tools[operation]} · hedef aşıldı, ikinci geçiş yapılıyor…`);
          const r2 = await engine.run(args, { maxLog: 250 });
          if (r2.code === 0) blob = new Blob([await engine.readOut(outPath)], { type: 'video/mp4' });
        }
      }
      note = blob.size > goal * 1.05 ? `Hedef (${fmtBytes(goal)}) tam tutturulamadı; çıktı ${fmtBytes(blob.size)}.` : `Çıktı ${fmtBytes(blob.size)} (hedef ${fmtBytes(goal)}).`;
    } else if (operation === 'compress' && !preview && blob.size >= (file.size || 0)) {
      note = `Uyarı: sonuç (${fmtBytes(blob.size)}) kaynaktan (${fmtBytes(file.size)}) küçük değil; kaynak zaten yüksek oranda sıkıştırılmış olabilir. “Daha küçük dosya” ya da “Hedef boyuta sıkıştır” seçeneğini deneyin.`;
    }
    await engine.rm(outPath); outPath = null;
    return { name: `${cleanName(file.name)}_${operation}.${ext}`, blob, mime: blob.type, note };
  } finally {
    if (outPath) await engine.rm(outPath);
    await engine.unmountInput(inputId);
  }
}

async function runMerge(engine, items, id, preview = false) {
  if (items.length < 2) throw new Error('Birleştirme için en az iki video ekleyin.');
  const mounted = [], output = `/out/vtool_${id}_merged.mp4`;
  try {
    const infos = [];
    for (let i = 0; i < items.length; i++) {
      const path = await engine.mountInput(`videotool_${id}_${i}`, items[i].file);
      mounted.push(`videotool_${id}_${i}`); infos.push(items[i].info || await engine.probe(path, items[i].file));
    }
    const noVideo = infos.findIndex(info => !info.streams.some(s => s.type === 'video' && !s.attached));
    if (noVideo !== -1) throw new Error(`${items[noVideo].file.name}: video akışı bulunamadı.`);
    if (!engine.caps?.encoders?.has('libx264')) throw new Error('Bu tarayıcı FFmpeg motorunda MP4/H.264 kodlayıcısı yok.');
    const streams = infos.map(info => info.streams.find(s => s.type === 'video' && !s.attached));
    // Hedef çerçeve ilk videonun yönüne ve oranına göre belirlenir (dikey videolar yatay çerçeveye sıkıştırılmaz).
    const first = streams[0] || {}, w0 = first.width || 1280, h0 = first.height || 720, portrait = h0 > w0;
    const k = Math.min(1, (preview ? 480 : portrait ? 1080 : 1920) / w0, (preview ? 480 : portrait ? 1920 : 1080) / h0);
    const width = Math.max(2, Math.floor(w0 * k / 2) * 2), height = Math.max(2, Math.floor(h0 * k / 2) * 2);
    const outFps = Math.min(60, Math.max(15, Math.round(fpsOfStr(first.fps) || 30)));
    const args = ['-hide_banner', '-y'];
    for (let i = 0; i < items.length; i++) args.push('-i', `/in_videotool_${id}_${i}/src${(items[i].file.name.match(/\.[A-Za-z0-9]+$/) || [''])[0]}`);
    const silentInput = new Map(); let nextInput = items.length;
    for (let i = 0; i < items.length; i++) if (!infos[i].streams.some(s => s.type === 'audio')) {
      const duration = Number(infos[i].duration);
      if (!Number.isFinite(duration) || duration <= 0) throw new Error(`${items[i].file.name}: süresi okunamadığından birleştirilemedi.`);
      silentInput.set(i, nextInput++);
      args.push('-f', 'lavfi', '-t', String(duration), '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100');
    }
    const filters = [];
    for (let i = 0; i < items.length; i++) {
      filters.push(`[${i}:v:0]scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=${outFps},setpts=PTS-STARTPTS[v${i}]`);
      const aIndex = silentInput.has(i) ? silentInput.get(i) : i;
      const aStream = silentInput.has(i) ? `${aIndex}:a:0` : `${i}:a:0`;
      filters.push(`[${aStream}]aresample=44100,asetpts=PTS-STARTPTS[a${i}]`);
    }
    const concatIn = items.map((_, i) => `[v${i}][a${i}]`).join('');
    filters.push(`${concatIn}concat=n=${items.length}:v=1:a=1[vout][aout]`);
    args.push('-filter_complex', filters.join(';'), '-map', '[vout]', '-map', '[aout]', '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '23', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', ...(preview ? ['-t', '5'] : []), output);
    status(`Birleştiriliyor · ${items.length} video`);
    const result = await engine.run(args, { maxLog: 300 });
    if (result.code !== 0) throw new Error(result.log.split('\n').filter(Boolean).slice(-4).join(' ') || 'Videolar birleştirilemedi.');
    const blob = new Blob([await engine.readOut(output)], { type: 'video/mp4' });
    return { name: 'birlesik-video.mp4', blob, mime: blob.type };
  } finally {
    await engine.rm(output);
    for (const idName of mounted) await engine.unmountInput(idName);
  }
}

async function makePreview(revision = previewRevision) {
  if (busy) { pendingPreview = true; return; }
  const app = window.__app;
  if (app?.running || app?.audioBusy) { status('Önce sürmekte olan başka işlemin bitmesini bekleyin.', true); return; }
  busy = true; if (app) app.videoToolBusy = true;
  setControlsBusy(true); window.dispatchEvent(new Event('video-tools-state'));
  try {
    const engine = app?.engine;
    if (!engine) throw new Error('Video motoru kullanılamıyor.');
    const items = await readyFiles();
    const requestedId = $('videoToolSource').value;
    let sourceItem = items.find(it => String(it.id) === String(requestedId));
    if (!sourceItem) sourceItem = items[0];
    if (selectedTool !== 'merge') {
      const index = items.indexOf(sourceItem), id = ++runId;
      const entry = await runSingle(engine, sourceItem, selectedTool, index, 1, id, true);
      if (revision === previewRevision) showResult(entry, sourceItem);
    } else {
      const entry = await runMerge(engine, items, ++runId, true);
      if (revision === previewRevision) showResult(entry, sourceItem);
    }
    if (cancelRequested) return;
    if (revision === previewRevision && selectedTool === 'aspect') {
      const [w, h] = $('videoAspectRatio').value.split(':');
      const ratio = $('videoAspectRatio').selectedOptions[0].textContent.split(' · ')[0];
      status(`${ratio} otomatik önizlemesi hazır · tam çıktı ${w}×${h}.`);
    } else if (revision === previewRevision) status('Otomatik önizleme hazır. Orijinal/sonuç arasında geçiş yapabilir veya tüm videoyu indirebilirsiniz.');
  } catch (e) { await handleToolError(e); }
  finally {
    cancelRequested = false;
    if (window.__app?.engine) window.__app.engine.onProgress = null;
    busy = false; if (window.__app) window.__app.videoToolBusy = false;
    setControlsBusy(false); window.dispatchEvent(new Event('video-tools-state'));
    if (pendingPreview) { pendingPreview = false; scheduleAutoPreview(0, false); }
  }
}

async function downloadFullResult() {
  if (!candidate || busy) return;
  const app = window.__app;
  if (app?.running || app?.audioBusy) { status('Önce sürmekte olan başka işlemin bitmesini bekleyin.', true); return; }
  busy = true; if (app) app.videoToolBusy = true;
  setControlsBusy(true); window.dispatchEvent(new Event('video-tools-state'));
  status('Tam video seçtiğiniz ayarlarla işleniyor…');
  try {
    const engine = app?.engine;
    const items = await readyFiles();
    const sourceItem = items.find(it => String(it.id) === String($('videoToolSource').value)) || items[0];
    if (selectedTool !== 'extractAudio' && !memoryConfirm(selectedTool === 'merge' ? items : [sourceItem])) { status('İşlem, bellek uyarısı nedeniyle başlatılmadı.'); return; }
    const entry = selectedTool === 'merge'
      ? await runMerge(engine, items, ++runId, false)
      : await runSingle(engine, sourceItem, selectedTool, items.indexOf(sourceItem), 1, ++runId, false);
    const url = URL.createObjectURL(entry.blob);
    const link = document.createElement('a'); link.href = url; link.download = entry.name;
    document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000);
    status(entry.note ? `Tam video indirildi. ${entry.note}` : 'Tam video indirildi. Kuyruktaki orijinal dosya korunuyor.', !!entry.note && /^Uyarı|tutturulamadı/.test(entry.note));
  } catch (e) { await handleToolError(e); }
  finally {
    cancelRequested = false;
    if (window.__app?.engine) window.__app.engine.onProgress = null;
    busy = false; if (window.__app) window.__app.videoToolBusy = false;
    setControlsBusy(false); window.dispatchEvent(new Event('video-tools-state'));
    if (pendingPreview) { pendingPreview = false; scheduleAutoPreview(0, false); }
  }
}

document.querySelectorAll('[data-video-tool]').forEach(button => button.addEventListener('click', () => { if (!busy) selectTool(button.dataset.videoTool); }));
$('videoToolSource').addEventListener('change', () => {
  sourceId = $('videoToolSource').value || null; clearPreview(); refreshSourcePreview();
  scheduleAutoPreview(250, false);
});
$('videoToolDownload').addEventListener('click', downloadFullResult);
$('videoToolCancel').addEventListener('click', async () => {
  if (!busy) return;
  cancelRequested = true; pendingPreview = false; clearTimeout(autoPreviewTimer);
  status('İptal ediliyor…');
  try { await window.__app?.engine?.reset(); } catch {}
});
  document.querySelectorAll('[data-video-preview-version]').forEach(button => button.addEventListener('click', () => setPreviewVersion(button.dataset.videoPreviewVersion)));
document.querySelectorAll('#videoToolsPanel input').forEach(control => control.addEventListener('input', () => scheduleAutoPreview(500)));
document.querySelectorAll('#videoToolsPanel select:not(#videoToolSource)').forEach(control => control.addEventListener('change', () => scheduleAutoPreview(250)));
window.addEventListener('video-queue-updated', () => {
  refreshSourcePreview();
  if (document.body.dataset.view === 'video' && document.body.dataset.vmode === 'tools' && selectedTool === 'merge' && videoItems().length >= 2) scheduleAutoPreview(300);
});
window.addEventListener('pagehide', () => { clearPreview(); if (sourceUrl) URL.revokeObjectURL(sourceUrl); });
selectTool('trim');
refreshSourcePreview();

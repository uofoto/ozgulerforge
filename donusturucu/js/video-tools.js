const $ = id => document.getElementById(id);
const tools = {
  trim: 'Video kırpma', compress: 'Video sıkıştırma', resolution: 'Çözünürlük değiştirme',
  extractAudio: 'Videodan ses çıkarma', mute: 'Videoyu sessize alma', rotate: 'Video döndürme',
  merge: 'Video birleştirme', fps: 'FPS değiştirme', aspect: 'Dikey / yatay kadraj',
};
let selectedTool = 'trim', busy = false, runId = 0, sourceId = null, sourceUrl = null, previewUrl = null, candidate = null;
let autoPreviewTimer = null, previewRevision = 0, pendingPreview = false;
const status = (text, error = false) => { const node = $('videoToolStatus'); node.textContent = text; node.classList.toggle('audio-error', error); };
const cleanName = name => (name || 'video').replace(/\.[^.]+$/, '').replace(/[^\p{L}\p{N}._-]+/gu, '_').slice(0, 80) || 'video';
const videoItems = () => (window.__app?.items || []).filter(it => it.file && (it.kind === 'video' || /^video\//i.test(it.file.type || '') || /\.(mp4|m4v|mov|mkv|avi|webm|wmv|flv|ts|mts|m2ts|mpg|mpeg)$/i.test(it.file.name)));
const encoderArgs = crf => ['-c:v', 'libx264', '-preset', 'ultrafast', '-crf', String(crf), '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart'];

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
    if (operation === 'trim') {
      const start = Math.max(0, Number($('videoTrimStart').value) || 0);
      const duration = Number($('videoTrimDuration').value);
      if (!Number.isFinite(duration) || duration <= 0) throw new Error('Kırpma süresi sıfırdan büyük olmalı.');
      if (info.duration && start >= info.duration) throw new Error('Başlangıç zamanı videonun süresinden kısa olmalı.');
      args.push('-ss', String(start), '-t', String(preview ? Math.min(duration, 5) : duration), '-map', '0:v:0', '-map', '0:a:0?');
      if (preview) args.push('-vf', 'scale=-2:480');
      args.push(...encoderArgs(23));
    } else if (operation === 'compress') {
      args.push('-map', '0:v:0', '-map', '0:a:0?', ...(preview ? ['-vf', 'scale=-2:480'] : []), ...encoderArgs($('videoCrf').value));
    } else if (operation === 'resolution') {
      const height = Math.min(preview ? 480 : Infinity, Number($('videoResolution').value) || 720);
      args.push('-map', '0:v:0', '-map', '0:a:0?', '-vf', `scale=-2:${height}`, ...encoderArgs(23));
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
      args.push('-map', '0:v:0', '-an', ...(preview ? ['-vf', 'scale=-2:480'] : []), '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '23', '-pix_fmt', 'yuv420p', '-movflags', '+faststart');
    } else if (operation === 'rotate') {
      const rotation = $('videoRotation').value;
      const filter = rotation === '180' ? 'hflip,vflip' : `transpose=${rotation}`;
      args.push('-map', '0:v:0', '-map', '0:a:0?', '-vf', preview ? `${filter},scale=-2:480` : filter, ...encoderArgs(23));
    } else if (operation === 'fps') {
      args.push('-map', '0:v:0', '-map', '0:a:0?', '-vf', `fps=${Number($('videoFps').value) || 30}${preview ? ',scale=-2:480' : ''}`, ...encoderArgs(23));
    }
    if (preview && !['trim', 'extractAudio'].includes(operation)) args.push('-t', '5');
    args.push(outPath);
    status(`${tools[operation]} · ${index + 1}/${batchSize}: ${file.name}`);
    const result = await engine.run(args, { maxLog: 250 });
    if (result.code !== 0) throw new Error(result.log.split('\n').filter(Boolean).slice(-3).join(' ') || 'FFmpeg işlemi başarısız oldu.');
    const blob = new Blob([await engine.readOut(outPath)], { type: operation === 'extractAudio' ? 'audio/mpeg' : 'video/mp4' });
    await engine.rm(outPath); outPath = null;
    return { name: `${cleanName(file.name)}_${operation}.${ext}`, blob, mime: blob.type };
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
    const width = Math.max(2, Math.min(preview ? 480 : 1920, Math.ceil(Math.max(...streams.map(s => s?.width || 1280)) / 2) * 2));
    const height = Math.max(2, Math.min(preview ? 480 : 1080, Math.ceil(Math.max(...streams.map(s => s?.height || 720)) / 2) * 2));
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
      filters.push(`[${i}:v:0]scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=30,setpts=PTS-STARTPTS[v${i}]`);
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
  if (app?.running) { status('Önce ana dönüştürme işleminin bitmesini bekleyin.', true); return; }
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
    if (revision === previewRevision && selectedTool === 'aspect') {
      const [w, h] = $('videoAspectRatio').value.split(':');
      const ratio = $('videoAspectRatio').selectedOptions[0].textContent.split(' · ')[0];
      status(`${ratio} otomatik önizlemesi hazır · tam çıktı ${w}×${h}.`);
    } else if (revision === previewRevision) status('Otomatik önizleme hazır. Orijinal/sonuç arasında geçiş yapabilir veya tüm videoyu indirebilirsiniz.');
  } catch (e) { status(e.message || String(e), true); }
  finally {
    if (window.__app?.engine) window.__app.engine.onProgress = null;
    busy = false; if (window.__app) window.__app.videoToolBusy = false;
    setControlsBusy(false); window.dispatchEvent(new Event('video-tools-state'));
    if (pendingPreview) { pendingPreview = false; scheduleAutoPreview(0, false); }
  }
}

async function downloadFullResult() {
  if (!candidate || busy) return;
  const app = window.__app;
  if (app?.running) { status('Önce ana dönüştürme işleminin bitmesini bekleyin.', true); return; }
  busy = true; if (app) app.videoToolBusy = true;
  setControlsBusy(true); window.dispatchEvent(new Event('video-tools-state'));
  status('Tam video seçtiğiniz ayarlarla işleniyor…');
  try {
    const engine = app?.engine;
    const items = await readyFiles();
    const sourceItem = items.find(it => String(it.id) === String($('videoToolSource').value)) || items[0];
    const entry = selectedTool === 'merge'
      ? await runMerge(engine, items, ++runId, false)
      : await runSingle(engine, sourceItem, selectedTool, items.indexOf(sourceItem), 1, ++runId, false);
    const url = URL.createObjectURL(entry.blob);
    const link = document.createElement('a'); link.href = url; link.download = entry.name;
    document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000);
    status('Tam video indirildi. Kuyruktaki orijinal dosya korunuyor.');
  } catch (e) { status(e.message || String(e), true); }
  finally {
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

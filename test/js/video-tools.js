const $ = id => document.getElementById(id);
const tools = {
  trim: 'Video kırpma', compress: 'Video sıkıştırma', resolution: 'Çözünürlük değiştirme',
  extractAudio: 'Videodan ses çıkarma', mute: 'Videoyu sessize alma', rotate: 'Video döndürme',
  merge: 'Video birleştirme', fps: 'FPS değiştirme', aspect: 'Dikey / yatay kadraj',
};
let selectedTool = 'trim', busy = false, runId = 0, sourceId = null, sourceUrl = null, previewUrl = null, candidate = null;
const status = (text, error = false) => { const node = $('videoToolStatus'); node.textContent = text; node.classList.toggle('audio-error', error); };
const cleanName = name => (name || 'video').replace(/\.[^.]+$/, '').replace(/[^\p{L}\p{N}._-]+/gu, '_').slice(0, 80) || 'video';
const videoItems = () => (window.__app?.items || []).filter(it => it.file && (it.kind === 'video' || /^video\//i.test(it.file.type || '') || /\.(mp4|m4v|mov|mkv|avi|webm|wmv|flv|ts|mts|m2ts|mpg|mpeg)$/i.test(it.file.name)));
const encoderArgs = crf => ['-c:v', 'libx264', '-preset', 'ultrafast', '-crf', String(crf), '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart'];

function clearPreview() {
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = null; candidate = null;
  $('videoToolCompare').hidden = true;
  $('videoToolApply').disabled = true; $('videoToolDiscard').disabled = true;
  $('videoCompareAfterView').hidden = true;
  $('videoToolAfter').removeAttribute('src'); $('videoToolAfter').load();
  $('videoToolAfterAudio').removeAttribute('src'); $('videoToolAfterAudio').load();
  $('videoToolAfter').hidden = false; $('videoToolAfterAudio').hidden = true;
  setCompareMode('before');
  $('videoCompareHint').textContent = 'Bir araç seçip “Önizleme oluştur”a basın.';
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
  select.disabled = items.length < 2;
  const item = items.find(it => String(it.id) === String(sourceId));
  if (!item) {
    if (sourceUrl) URL.revokeObjectURL(sourceUrl); sourceUrl = null;
    $('videoToolBefore').removeAttribute('src'); $('videoToolBefore').load();
    $('videoCompareViews').hidden = true; $('videoToolCompare').hidden = true;
    return;
  }
  $('videoCompareViews').hidden = false;
  if (!sourceUrl || $('videoToolBefore').dataset.fileId !== String(item.id)) {
    if (sourceUrl) URL.revokeObjectURL(sourceUrl);
    sourceUrl = URL.createObjectURL(item.file);
    $('videoToolBefore').src = sourceUrl; $('videoToolBefore').dataset.fileId = String(item.id); $('videoToolBefore').load();
  }
}

function selectTool(tool) {
  selectedTool = tool;
  clearPreview();
  document.querySelectorAll('[data-video-tool]').forEach(b => {
    const on = b.dataset.videoTool === tool;
    b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
  });
  document.querySelectorAll('[data-video-show]').forEach(x => { x.hidden = !x.dataset.videoShow.split(' ').includes(tool); });
  $('videoToolRun').textContent = 'Önizleme oluştur';
  status(`${tools[tool]} seçildi. Önizleme oluşturup sonucu uygulamadan önce karşılaştırın.`);
}

function showCompare(entry, sourceItem) {
  clearPreview(); candidate = entry; previewUrl = URL.createObjectURL(entry.blob);
  refreshSourcePreview();
  if (entry.mime.startsWith('audio/')) {
    $('videoToolAfter').hidden = true; $('videoToolAfterAudio').hidden = false;
    $('videoToolAfterAudio').src = previewUrl; $('videoToolAfterAudio').load();
  } else {
    $('videoToolAfterAudio').hidden = true; $('videoToolAfter').hidden = false;
    $('videoToolAfter').src = previewUrl; $('videoToolAfter').load();
  }
  $('videoToolCompare').hidden = false;
  $('videoCompareAfterView').hidden = false;
  setCompareMode('split');
  $('videoCompareHint').textContent = `${sourceItem?.origName || sourceItem?.file.name || 'Kaynak video'} · Önizleme geçicidir; uygulamak için indirin.`;
  $('videoToolApply').disabled = false; $('videoToolDiscard').disabled = false;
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

async function runSingle(engine, item, operation, index, batchSize, id) {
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
      args.push('-ss', String(start), '-t', String(duration), '-map', '0:v:0', '-map', '0:a:0?');
      args.push(...encoderArgs(23));
    } else if (operation === 'compress') {
      args.push('-map', '0:v:0', '-map', '0:a:0?', ...encoderArgs($('videoCrf').value));
    } else if (operation === 'resolution') {
      const height = Number($('videoResolution').value) || 720;
      args.push('-map', '0:v:0', '-map', '0:a:0?', '-vf', `scale=-2:${height}`, ...encoderArgs(23));
    } else if (operation === 'aspect') {
      const [width, height] = $('videoAspectRatio').value.split(':').map(Number);
      if (!Number.isInteger(width) || !Number.isInteger(height) || width < 2 || height < 2) throw new Error('Geçerli bir en-boy oranı seçin.');
      const fit = $('videoAspectFit').value;
      const vf = fit === 'pad'
        ? `scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2,setsar=1`
        : `scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},setsar=1`;
      args.push('-map', '0:v:0', '-map', '0:a:0?', '-vf', vf, ...encoderArgs(23));
    } else if (operation === 'extractAudio') {
      if (!hasAudio) throw new Error(`${file.name}: ses akışı bulunamadı.`);
      args = ['-hide_banner', '-y', '-i', path, '-map', '0:a:0', '-vn', '-c:a', 'libmp3lame', '-b:a', '192k'];
    } else if (operation === 'mute') {
      args.push('-map', '0:v:0', '-an', '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '23', '-pix_fmt', 'yuv420p', '-movflags', '+faststart');
    } else if (operation === 'rotate') {
      const rotation = $('videoRotation').value;
      const filter = rotation === '180' ? 'hflip,vflip' : `transpose=${rotation}`;
      args.push('-map', '0:v:0', '-map', '0:a:0?', '-vf', filter, ...encoderArgs(23));
    } else if (operation === 'fps') {
      args.push('-map', '0:v:0', '-map', '0:a:0?', '-vf', `fps=${Number($('videoFps').value) || 30}`, ...encoderArgs(23));
    }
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

async function runMerge(engine, items, id) {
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
    const width = Math.max(2, Math.min(1920, Math.ceil(Math.max(...streams.map(s => s?.width || 1280)) / 2) * 2));
    const height = Math.max(2, Math.min(1080, Math.ceil(Math.max(...streams.map(s => s?.height || 720)) / 2) * 2));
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
    args.push('-filter_complex', filters.join(';'), '-map', '[vout]', '-map', '[aout]', '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '23', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', output);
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

async function makePreview() {
  if (busy) return;
  const app = window.__app;
  if (app?.running) { status('Önce ana dönüştürme işleminin bitmesini bekleyin.', true); return; }
  busy = true; if (app) app.videoToolBusy = true;
  $('videoToolRun').disabled = true; window.dispatchEvent(new Event('video-tools-state')); clearPreview();
  try {
    const engine = app?.engine;
    if (!engine) throw new Error('Video motoru kullanılamıyor.');
    const items = await readyFiles();
    const requestedId = $('videoToolSource').value;
    let sourceItem = items.find(it => String(it.id) === String(requestedId));
    if (!sourceItem) sourceItem = items[0];
    if (selectedTool !== 'merge') {
      const index = items.indexOf(sourceItem), id = ++runId;
      const entry = await runSingle(engine, sourceItem, selectedTool, index, 1, id);
      showCompare(entry, sourceItem);
    } else {
      const entry = await runMerge(engine, items, ++runId);
      showCompare(entry, sourceItem);
    }
    status('Önizleme hazır. Öncesi/sonrası karşılaştırın; uygun değilse vazgeçin, uygunsa indirin.');
  } catch (e) { status(e.message || String(e), true); }
  finally {
    if (window.__app?.engine) window.__app.engine.onProgress = null;
    busy = false; if (window.__app) window.__app.videoToolBusy = false;
    $('videoToolRun').disabled = false; window.dispatchEvent(new Event('video-tools-state'));
  }
}

function applyPreview() {
  if (!candidate || !previewUrl) return;
  const link = document.createElement('a'); link.href = previewUrl; link.download = candidate.name;
  document.body.append(link); link.click(); link.remove();
  $('videoToolApply').disabled = true;
  $('videoCompareHint').textContent = 'Uygulandı: dosya indirildi. Kaynak kuyrukta değişmeden kaldı.';
  status('Önizlenen çıktı indirildi; kaynak dosya değiştirilmedi.');
}

function setCompareMode(mode) {
  $('videoCompareViews').dataset.mode = mode;
  $('videoCompareAfterView').hidden = mode === 'before';
  document.querySelector('[data-compare-view="before"]').hidden = mode === 'after';
  document.querySelectorAll('[data-video-compare]').forEach(button => {
    const on = button.dataset.videoCompare === mode;
    button.classList.toggle('on', on); button.setAttribute('aria-pressed', String(on));
  });
}

document.querySelectorAll('[data-video-tool]').forEach(button => button.addEventListener('click', () => selectTool(button.dataset.videoTool)));
$('videoToolRun').addEventListener('click', makePreview);
$('videoToolSource').addEventListener('change', () => {
  sourceId = $('videoToolSource').value || null; clearPreview(); refreshSourcePreview();
  status('Kaynak önizleme güncellendi. Ayarları gözden geçirip “Önizleme oluştur”a basın.');
});
$('videoToolApply').addEventListener('click', applyPreview);
$('videoToolDiscard').addEventListener('click', () => { clearPreview(); status('Geçici önizleme kaldırıldı; kaynak dosya korunuyor.'); });
document.querySelectorAll('[data-video-compare]').forEach(button => button.addEventListener('click', () => setCompareMode(button.dataset.videoCompare)));
$('videoToolClear').addEventListener('click', () => { clearPreview(); status('Önizleme temizlendi. Kaynak dosya kuyrukta duruyor.'); });
document.querySelectorAll('#videoToolsPanel input, #videoToolsPanel select').forEach(control => control.addEventListener('input', clearPreview));
document.querySelectorAll('#videoToolsPanel input, #videoToolsPanel select').forEach(control => control.addEventListener('change', clearPreview));
window.addEventListener('video-queue-updated', refreshSourcePreview);
window.addEventListener('pagehide', () => { clearPreview(); if (sourceUrl) URL.revokeObjectURL(sourceUrl); });
selectTool('trim');
refreshSourcePreview();

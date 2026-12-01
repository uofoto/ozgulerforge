const $ = id => document.getElementById(id);
const tools = {
  trim: 'Video kırpma', compress: 'Video sıkıştırma', resolution: 'Çözünürlük değiştirme',
  extractAudio: 'Videodan ses çıkarma', mute: 'Videoyu sessize alma', rotate: 'Video döndürme',
  merge: 'Video birleştirme', fps: 'FPS değiştirme',
};
let selectedTool = 'trim', busy = false, runId = 0, resultUrls = [];
const status = (text, error = false) => { const node = $('videoToolStatus'); node.textContent = text; node.classList.toggle('audio-error', error); };
const cleanName = name => (name || 'video').replace(/\.[^.]+$/, '').replace(/[^\p{L}\p{N}._-]+/gu, '_').slice(0, 80) || 'video';
const videoItems = () => (window.__app?.items || []).filter(it => it.file && (it.kind === 'video' || /^video\//i.test(it.file.type || '') || /\.(mp4|m4v|mov|mkv|avi|webm|wmv|flv|ts|mts|m2ts|mpg|mpeg)$/i.test(it.file.name)));
const encoderArgs = crf => ['-c:v', 'libx264', '-preset', 'ultrafast', '-crf', String(crf), '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart'];

function selectTool(tool) {
  selectedTool = tool;
  document.querySelectorAll('[data-video-tool]').forEach(b => {
    const on = b.dataset.videoTool === tool;
    b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
  });
  document.querySelectorAll('[data-video-show]').forEach(x => { x.hidden = !x.dataset.videoShow.split(' ').includes(tool); });
  status(`${tools[tool]} seçildi. Dosya ekleyip işlemi başlatın.`);
}

function clearResults() {
  resultUrls.forEach(URL.revokeObjectURL); resultUrls = [];
  $('videoToolResults').replaceChildren(); $('videoToolResults').hidden = true;
}

function showResults(entries) {
  clearResults();
  const host = $('videoToolResults');
  for (const entry of entries) {
    const url = URL.createObjectURL(entry.blob); resultUrls.push(url);
    const media = entry.mime.startsWith('audio/') ? document.createElement('audio') : document.createElement('video');
    media.controls = true; media.preload = 'metadata'; media.playsInline = true; media.src = url;
    const card = document.createElement('article'); card.className = 'video-tool-result';
    const title = document.createElement('strong'); title.textContent = entry.name;
    const link = document.createElement('a'); link.className = 'btn small'; link.href = url; link.download = entry.name; link.textContent = `İndir · ${entry.name}`;
    card.append(title, media, link); host.append(card);
  }
  host.hidden = entries.length === 0;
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

async function run() {
  if (busy) return;
  const app = window.__app;
  if (app?.running) { status('Önce ana dönüştürme işleminin bitmesini bekleyin.', true); return; }
  busy = true; if (app) app.videoToolBusy = true;
  $('videoToolRun').disabled = true; window.dispatchEvent(new Event('video-tools-state')); clearResults();
  try {
    const engine = app?.engine;
    if (!engine) throw new Error('Video motoru kullanılamıyor.');
    const items = await readyFiles();
    if (selectedTool === 'merge') {
      const result = await runMerge(engine, items, ++runId);
      showResults([result]);
    } else {
      const results = [];
      const id = ++runId;
      for (let i = 0; i < items.length; i++) {
        if (selectedTool === 'extractAudio' && !items[i].info.streams.some(s => s.type === 'audio')) continue;
        results.push(await runSingle(engine, items[i], selectedTool, i, items.length, id));
      }
      if (!results.length) throw new Error('Seçilen videolarda işlenecek ses akışı bulunamadı.');
      showResults(results);
    }
    status('İşlem tamamlandı. Sonucu aşağıda önizleyip indirebilirsiniz.');
  } catch (e) { status(e.message || String(e), true); }
  finally {
    if (window.__app?.engine) window.__app.engine.onProgress = null;
    busy = false; if (window.__app) window.__app.videoToolBusy = false;
    $('videoToolRun').disabled = false; window.dispatchEvent(new Event('video-tools-state'));
  }
}

document.querySelectorAll('[data-video-tool]').forEach(button => button.addEventListener('click', () => selectTool(button.dataset.videoTool)));
$('videoToolRun').addEventListener('click', run);
$('videoToolClear').addEventListener('click', () => { clearResults(); status('Sonuçlar temizlendi.'); });
window.addEventListener('pagehide', clearResults);
selectTool('trim');

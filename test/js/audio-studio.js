import { Engine } from './engine.js';
import { makeZip } from './zip.js';

const $ = id => document.getElementById(id);
const engine = new Engine();
let ready = false, busy = false, lastUrl = null, previewUrl = null, previewDuration = 0, peaks = [], outputBlobs = [], resultUrls = [];
const extOf = f => (f.name.match(/\.([a-z0-9]+)$/i)?.[1] || 'dat').toLowerCase();
const safe = s => (s || 'ses').replace(/[^\p{L}\p{N}._-]+/gu,'_').slice(0,80);
function setStatus(t, error=false) { const n=$('audioStatus'); n.textContent=t; n.classList.toggle('audio-error',error); }
function showAction() { const a=$('audioAction').value; document.querySelectorAll('#studio-audio [data-show]').forEach(x=>x.hidden=!x.dataset.show.split(' ').includes(a)); $('audioFiles').multiple=true; const rec=a==='recording'; document.querySelector('.audio-studio').classList.toggle('audio-recording-mode',rec); $('audioRecordPanel').hidden=!rec; }
const actionGroup={convert:'convert',batchConvert:'convert',extract:'convert',trim:'edit',exportSection:'edit',merge:'edit',speed:'edit',reverse:'edit',volume:'tools',silence:'tools',fade:'tools',channels:'tools',recording:'tools',info:'info',metadata:'info'};
function selectCategory(group) { document.querySelectorAll('[data-audio-category]').forEach(b=>{const on=b.dataset.audioCategory===group;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));}); document.querySelectorAll('[data-audio-tools]').forEach(panel=>panel.hidden=panel.dataset.audioTools!==group); }
document.querySelectorAll('[data-audio-category]').forEach(b=>b.addEventListener('click',()=>{selectCategory(b.dataset.audioCategory);document.querySelector(`[data-audio-tools="${b.dataset.audioCategory}"] [data-audio-action]`)?.click();}));
document.querySelectorAll('[data-audio-action]').forEach(b=>b.addEventListener('click',()=>{const action=b.dataset.audioAction;$('audioAction').value=action;selectCategory(actionGroup[action]);document.querySelectorAll('[data-audio-action]').forEach(c=>{const on=c===b;c.classList.toggle('on',on);c.setAttribute('aria-pressed',String(on));});showAction();}));
$('audioAction').addEventListener('change',showAction); showAction();
$('audioRun').addEventListener('click', run);
$('audioClear').addEventListener('click', clearAudioStudio);
$('audioZip').addEventListener('click', downloadZip);
$('audioApply').addEventListener('click', applyOutput);
$('audioDiscard').addEventListener('click', discardOutput);
$('audioFiles').addEventListener('change', loadPreview);
$('audioPlayer').addEventListener('loadedmetadata', () => { previewDuration=$('audioPlayer').duration||0; $('audioDuration').textContent=clock(previewDuration); $('visualEnd').max=String(previewDuration); $('visualEnd').value=String(previewDuration); $('audioEnd').value=String(previewDuration.toFixed(2)); $('visualEndLabel').value=clock(previewDuration); drawWave(); });
$('audioVideoPlayer').addEventListener('loadedmetadata', () => { previewDuration=$('audioVideoPlayer').duration||0; $('audioDuration').textContent=clock(previewDuration); $('audioEnd').value=String(previewDuration.toFixed(2)); });
$('audioPlayer').addEventListener('timeupdate', () => { if($('audioPlayer').currentTime >= Number($('audioEnd').value || Infinity) && !$('audioPlayer').paused) $('audioPlayer').pause(); });
$('visualStart').addEventListener('input', () => { const v=Number($('visualStart').value); $('audioStart').value=v.toFixed(2); $('visualStartLabel').value=clock(v); if(Number($('visualEnd').value)<v) $('visualEnd').value=String(v); drawWave(); });
$('visualEnd').addEventListener('input', () => { const v=Number($('visualEnd').value); $('audioEnd').value=v.toFixed(2); $('visualEndLabel').value=clock(v); if(Number($('visualStart').value)>v) $('visualStart').value=String(v); drawWave(); });
$('audioStart').addEventListener('input', () => { if(previewDuration) $('visualStart').value=String(Math.min(previewDuration,Number($('audioStart').value)||0)); drawWave(); });
$('audioEnd').addEventListener('input', () => { if(previewDuration) $('visualEnd').value=String(Math.min(previewDuration,Number($('audioEnd').value)||previewDuration)); drawWave(); });
$('audioPlayer').addEventListener('timeupdate', drawWave);
$('audioWaveform').addEventListener('click', e => { if(!previewDuration)return; const r=e.currentTarget.getBoundingClientRect(); $('audioPlayer').currentTime=Math.max(0,Math.min(previewDuration,(e.clientX-r.left)/r.width*previewDuration)); });
window.addEventListener('resize', drawWave);
function clock(s) { if(!Number.isFinite(s)||s<0)return '—'; const m=Math.floor(s/60), sec=Math.floor(s%60); return `${m}:${String(sec).padStart(2,'0')}`; }
async function loadPreview() {
 const f=$('audioFiles').files[0]; if(!f)return;
 if(previewUrl) URL.revokeObjectURL(previewUrl); previewUrl=URL.createObjectURL(f);
 const isVideo=/^video\//i.test(f.type)||/\.(mp4|m4v|mov|mkv|avi|webm|wmv|flv|ts|mts|m2ts)$/i.test(f.name);
 $('audioPreview').hidden=false; $('audioPreviewName').textContent=f.name+($('audioFiles').files.length>1?` · +${$('audioFiles').files.length-1} dosya`: '');
 const audioPlayer=$('audioPlayer'), videoPlayer=$('audioVideoPlayer');
 audioPlayer.pause(); videoPlayer.pause();
 if(isVideo){audioPlayer.removeAttribute('src');audioPlayer.load();audioPlayer.hidden=true;videoPlayer.src=previewUrl;videoPlayer.hidden=false;$('audioWaveform').hidden=true;$('audioMarkers').hidden=true;}
 else{videoPlayer.removeAttribute('src');videoPlayer.load();videoPlayer.hidden=true;audioPlayer.src=previewUrl;audioPlayer.hidden=false;$('audioWaveform').hidden=false;$('audioMarkers').hidden=false;}
 $('audioDuration').textContent='Süre yükleniyor…'; peaks=[]; drawWave();
 if(isVideo){return;}
 try {
   if(f.size>120*1024*1024) throw new Error('Büyük dosyada dalga biçimi çizilmedi; oynatma yine kullanılabilir.');
   const Ctx=window.AudioContext||window.webkitAudioContext; if(!Ctx) throw new Error('Tarayıcınız dalga biçimi analizini desteklemiyor.');
   const ctx=new Ctx(), data=await f.arrayBuffer(), buffer=await ctx.decodeAudioData(data); previewDuration=buffer.duration;
   const channel=buffer.getChannelData(0), count=900, step=Math.max(1,Math.floor(channel.length/count)); peaks=Array.from({length:count},(_,i)=>{let max=0;for(let j=i*step;j<Math.min(channel.length,(i+1)*step);j++)max=Math.max(max,Math.abs(channel[j]));return max;});
   await ctx.close();
   $('audioDuration').textContent=clock(previewDuration); $('visualStart').max=String(previewDuration); $('visualEnd').max=String(previewDuration); $('visualStart').value='0'; $('visualEnd').value=String(previewDuration); $('audioStart').value='0'; $('audioEnd').value=previewDuration.toFixed(2); $('visualStartLabel').value='0:00'; $('visualEndLabel').value=clock(previewDuration); drawWave();
 } catch(e) { $('audioDuration').textContent=e.message.includes('Büyük')||e.message.includes('desteklemiyor')?e.message:'Dalga biçimi bu formatta görüntülenemedi; oynatıcıyı kullanabilirsiniz.'; }
}
function drawWave() {
 const c=$('audioWaveform'); if(!c||$('audioPreview').hidden)return; const r=c.getBoundingClientRect(); if(!r.width)return;
 const dpr=window.devicePixelRatio||1; c.width=Math.round(r.width*dpr); c.height=Math.round(110*dpr); const x=c.getContext('2d'); x.scale(dpr,dpr); const w=r.width,h=110, mid=h/2;
 x.clearRect(0,0,w,h); x.fillStyle=getComputedStyle(document.documentElement).getPropertyValue('--card-2'); x.fillRect(0,0,w,h);
 if(peaks.length) { const start=Number($('audioStart').value)||0, end=Number($('audioEnd').value)||previewDuration, cur=$('audioPlayer').currentTime||0;
  for(let i=0;i<peaks.length;i++){const px=i/peaks.length*w, t=i/peaks.length*previewDuration, active=t>=start&&t<=end; x.fillStyle=t<=cur?'#8b5cf6':active?'#6668ee':'#aaa8bc'; const bh=Math.max(2,peaks[i]*(h*.84)); x.fillRect(px,mid-bh/2,Math.max(1,w/peaks.length*.72),bh);}
  x.strokeStyle='#f05a67';x.lineWidth=2;for(const t of [Number($('audioStart').value)||0,Number($('audioEnd').value)||previewDuration]){const px=t/previewDuration*w;x.beginPath();x.moveTo(px,0);x.lineTo(px,h);x.stroke();}
 }
}
function addAudioCodec(args, ext) { if(ext==='mp3')args.push('-c:a','libmp3lame','-b:a','192k'); else if(ext==='wav')args.push('-c:a','pcm_s16le'); else if(ext==='flac')args.push('-c:a','flac'); else if(ext==='ogg')args.push('-c:a','libvorbis','-q:a','5'); else if(ext==='aac'||ext==='m4a')args.push('-c:a','aac','-b:a','192k'); else throw new Error(`Bu çıktı formatı desteklenmiyor: ${ext}`); }
function stageOutput(entries) { outputBlobs=entries; const host=$('audioResultPreviews'); host.replaceChildren(); entries.forEach(e=>{const card=document.createElement('div');card.className='audio-result-preview';const title=document.createElement('strong');title.textContent=e.name;const player=document.createElement('audio');player.controls=true;player.preload='metadata';player.src=URL.createObjectURL(e.data);resultUrls.push(player.src);card.append(title,player);host.append(card);}); $('audioResultStage').hidden=entries.length===0; $('audioDownloads').hidden=true; $('audioZip').hidden=true; $('audioApply').hidden=entries.length===0; setStatus('Önizleme hazır. Dinleyip kontrol edin; sonucu kaydetmek için “Uygula”ya basın.'); }
function applyOutput() { if(!outputBlobs.length)return; const host=$('audioDownloads'); host.replaceChildren(); outputBlobs.forEach(e=>{const a=document.createElement('a');a.className='btn small';a.href=URL.createObjectURL(e.data);resultUrls.push(a.href);a.download=e.name;a.textContent=`İndir: ${e.name}`;host.append(a);}); host.hidden=false; $('audioZip').hidden=false; $('audioApply').hidden=true; setStatus('Uygulandı. Çıktıyı tek tek veya ZIP olarak indirebilirsiniz. Kaynak dosyanız değişmeden korunur.'); }
function discardOutput() { outputBlobs=[]; $('audioResultPreviews').replaceChildren(); $('audioResultStage').hidden=true; $('audioDownloads').replaceChildren(); $('audioDownloads').hidden=true; $('audioZip').hidden=true; $('audioApply').hidden=false; setStatus('Önizleme iptal edildi. Kaynak dosya değişmedi; ayarları düzenleyip yeniden önizleyebilirsiniz.'); }
function clearAudioStudio() {
 if(busy)return;
 if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl=null;}
 for(const u of resultUrls)URL.revokeObjectURL(u);resultUrls=[];
 if(lastUrl){URL.revokeObjectURL(lastUrl);lastUrl=null;}
 const player=$('audioPlayer'),video=$('audioVideoPlayer');player.pause();player.removeAttribute('src');player.load();video.pause();video.removeAttribute('src');video.load();player.hidden=false;video.hidden=true;$('audioWaveform').hidden=false;$('audioMarkers').hidden=false;$('audioFiles').value='';$('audioPreview').hidden=true;$('audioPreviewName').textContent='Ses önizlemesi';$('audioDuration').textContent='—';previewDuration=0;peaks=[];
 $('audioStart').value='0';$('audioEnd').value='';$('visualStart').value='0';$('visualEnd').value='100';$('visualStartLabel').value='0:00';$('visualEndLabel').value='—';
 $('audioInfo').replaceChildren();$('audioInfo').hidden=true;$('audioResultPreviews').replaceChildren();$('audioResultStage').hidden=true;$('audioDownloads').replaceChildren();$('audioDownloads').hidden=true;$('audioZip').hidden=true;$('audioDownload').hidden=true;outputBlobs=[];
 $('audioFormat').value='mp3';$('audioGain').value='0';$('audioSpeed').value='1';$('audioChannels').value='1';$('audioStart').value='0';$('audioEnd').value='';$('audioFadeIn').value='1';$('audioFadeOut').value='1';$('audioTitle').value='';$('audioArtist').value='';$('audioAlbum').value='';
 window.clearAudioRecording?.();selectCategory('convert');document.querySelector('[data-audio-tools="convert"] [data-audio-action="convert"]')?.click();setStatus('Temizlendi. Yeni bir işlem için ses dosyası seçin.');
}
async function downloadZip() { try { if(!outputBlobs.length)return; setStatus('ZIP arşivi hazırlanıyor…'); const zip=await makeZip(outputBlobs); const a=document.createElement('a');a.href=URL.createObjectURL(zip);a.download='ses-ciktilari.zip';a.click();setStatus('ZIP arşivi indirildi.'); } catch(e) { setStatus(`ZIP oluşturulamadı: ${e.message}`,true); } }
async function batchConvert(files) { const ext=$('audioFormat').value, entries=[]; for(let i=0;i<files.length;i++) { const f=files[i]; if(!/^audio\//i.test(f.type)&&! /\.(mp3|wav|flac|ogg|aac|m4a|opus|wma)$/i.test(f.name)) throw new Error(`${f.name}: ses dosyası olarak tanınmadı.`); setStatus(`Toplu dönüştürme: ${i+1}/${files.length} · ${f.name}`); const path=await engine.mountInput('batch'+i,f), out=`/out/batch_${i}.${ext}`; try { const args=['-hide_banner','-y','-i',path,'-map','0:a:0']; addAudioCodec(args,ext); args.push(out); const res=await engine.run(args); if(res.code!==0) throw new Error(`${f.name}: ${res.log.split('\n').slice(-3).join(' ')}`); const bytes=await engine.readOut(out); entries.push({name:`${safe(f.name.replace(/\.[^.]+$/,''))}.${ext}`,data:new Blob([bytes],{type:({mp3:'audio/mpeg',wav:'audio/wav',flac:'audio/flac',ogg:'audio/ogg',aac:'audio/aac'})[ext]||'audio/mp4'})}); await engine.rm(out); } finally { await engine.unmountInput('batch'+i); } } stageOutput(entries); setStatus(`${entries.length} dosyanın önizlemesi hazır. Dinleyip onaylayın.`); }
async function run() {
 if (busy) return;
 const files=[...$('audioFiles').files], action=$('audioAction').value;
 if (!files.length) { setStatus('Önce en az bir dosya seçin.',true); return; }
 if (action==='merge' && files.length<2) { setStatus('Birleştirmek için en az iki ses dosyası seçin.',true); return; }
 if (!['merge','batchConvert'].includes(action) && files.length>1) { setStatus('Bu işlem için tek dosya seçin. Birleştirme işleminde birden fazla dosya kullanın.',true); return; }
 if (action!=='extract' && files.some(f=>!/^audio\//i.test(f.type) && !/\.(mp3|wav|flac|ogg|aac|m4a|opus|wma)$/i.test(f.name))) { setStatus('Seçilen dosya ses formatı olarak tanınmıyor. Video ses çıkarma işlemini seçin.',true); return; }
 busy=true; $('audioRun').disabled=true; $('audioRun').textContent='Önizleme hazırlanıyor…'; $('audioDownload').hidden=true; $('audioZip').hidden=true; $('audioDownloads').replaceChildren(); $('audioDownloads').hidden=true; $('audioResultStage').hidden=true; $('audioResultPreviews').replaceChildren(); $('audioInfo').hidden=true; outputBlobs=[];
 try {
   setStatus('Ses motoru hazırlanıyor…'); if (!ready) { await engine.load(); ready=true; }
   if(action==='batchConvert') { await batchConvert(files); return; }
   const paths=[]; for(let i=0;i<files.length;i++) paths.push(await engine.mountInput('studio'+i,files[i]));
   const actionExt=action==='convert' ? $('audioFormat').value : (action==='extract' ? 'mp3' : (action==='metadata' ? (extOf(files[0])==='aac'?'m4a':extOf(files[0])) : (extOf(files[0])==='aac'?'m4a':extOf(files[0]))));
   const out='/out/audio_result.'+actionExt; let args=['-hide_banner','-y'];
   if (action==='merge') { for(const p of paths) args.push('-i',p); args.push('-filter_complex',`[${paths.map((_,i)=>`${i}:a`).join('][')}]concat=n=${paths.length}:v=0:a=1[aout]`,'-map','[aout]'); }
   else { args.push('-i',paths[0]); if (action==='extract') args.push('-vn','-map','0:a:0'); else args.push('-map','0:a:0?'); }
   if(action==='info') {
     const info=await engine.probe(paths[0],files[0]); const a=info.streams.find(x=>x.type==='audio');
     const rows=[['Dosya',files[0].name],['Boyut',`${(files[0].size/1024/1024).toFixed(2)} MB`],['Kapsayıcı',info.formatLong||info.format||'Bilinmiyor'],['Süre',`${info.duration.toFixed(2)} saniye`],['Ses codec’i',a?.codec||'Bilinmiyor'],['Bitrate',(a?.bitrate||info.bitrate)?`${Math.round((a?.bitrate||info.bitrate)/1000)} kbps`:'Dosyada bildirilmemiş'],['Örnekleme',a?.rate?`${a.rate} Hz`:'—'],['Kanallar',a?.channels||'—'],['Metadata',Object.entries(info.tags||{}).map(([k,v])=>`${k}: ${v}`).join(' · ')||'Yok']];
     $('audioInfo').replaceChildren(...rows.map(([k,v])=>{const d=document.createElement('p');const b=document.createElement('strong');b.textContent=`${k}: `;d.append(b,document.createTextNode(v));return d;})); $('audioInfo').hidden=false; setStatus('Dosya bilgileri hazır.'); return;
   }
   if(action==='trim'||action==='exportSection') { const start=Math.max(0,Number($('audioStart').value)||0), end=Number($('audioEnd').value); if(!Number.isFinite(end)||end<=start) throw new Error('Bitiş süresi başlangıçtan büyük olmalı.'); args.push('-ss',String(start),'-t',String(end-start)); }
   if(action==='volume') { const db=Math.max(-30,Math.min(30,Number($('audioGain').value)||0)); args.push('-af',`volume=${db}dB`); }
   if(action==='silence') args.push('-af','silenceremove=start_periods=1:start_duration=0.05:start_threshold=-45dB:stop_periods=1:stop_duration=0.05:stop_threshold=-45dB');
   if(action==='fade') { const fi=Math.max(0,Number($('audioFadeIn').value)||0), fo=Math.max(0,Number($('audioFadeOut').value)||0), duration=previewDuration||Number((await engine.probe(paths[0],files[0])).duration)||0; const filters=[]; if(fi)filters.push(`afade=t=in:st=0:d=${fi}`); if(fo&&duration>0)filters.push(`afade=t=out:st=${Math.max(0,duration-fo)}:d=${Math.min(fo,duration)}`); if(filters.length)args.push('-af',filters.join(',')); }
   if(action==='reverse') args.push('-af','areverse');
   if(action==='speed') { const speed=Math.max(.5,Math.min(2,Number($('audioSpeed').value)||1)); args.push('-af',`atempo=${speed}`); }
   if(action==='channels') args.push('-ac',$('audioChannels').value);
   if(action==='metadata') { const vals=[['title',$('audioTitle').value],['artist',$('audioArtist').value],['album',$('audioAlbum').value]]; for(const [k,v] of vals) if(v.trim()) args.push('-metadata',`${k}=${v.trim()}`); }
   if(action==='metadata') args.push('-c:a','copy'); else addAudioCodec(args,actionExt);
   args.push(out); setStatus('İşleniyor…'); const result=await engine.run(args); if(result.code!==0) throw new Error(result.log.split('\n').slice(-4).join(' ')||'FFmpeg işlemi başarısız oldu.');
   const bytes=await engine.readOut(out), blob=new Blob([bytes],{type:({mp3:'audio/mpeg',wav:'audio/wav',flac:'audio/flac',ogg:'audio/ogg',aac:'audio/aac',m4a:'audio/mp4'})[actionExt]||'application/octet-stream'});
   const fileName=`${safe(files[0].name.replace(/\.[^.]+$/,''))}_islenmis.${actionExt}`; stageOutput([{name:fileName,data:blob}]); await engine.rm(out);
 } catch(e) { setStatus(e.message||'İşlem sırasında hata oluştu.',true); }
 finally { for(let i=0;i<files.length;i++) await engine.unmountInput('studio'+i); busy=false; $('audioRun').disabled=false; $('audioRun').textContent='Önizleme oluştur'; }
}

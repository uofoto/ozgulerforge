import { Engine } from './engine.js';

const $ = id => document.getElementById(id);
const engine = new Engine();
let ready = false, busy = false, lastUrl = null;
const audioEls = ['mp3','wav','flac','ogg','aac','m4a','mp4','webm','mov','mkv','avi','mpeg','mpg','ts','m4v','mp3'];
const extOf = f => (f.name.match(/\.([a-z0-9]+)$/i)?.[1] || 'dat').toLowerCase();
const safe = s => (s || 'ses').replace(/[^\p{L}\p{N}._-]+/gu,'_').slice(0,80);
function setStatus(t, error=false) { const n=$('audioStatus'); n.textContent=t; n.classList.toggle('audio-error',error); }
function showAction() { const a=$('audioAction').value; document.querySelectorAll('#studio-audio [data-show]').forEach(x=>x.hidden=!x.dataset.show.split(' ').includes(a)); }
$('audioAction').addEventListener('change',showAction); showAction();
$('audioRun').addEventListener('click', run);
async function run() {
 if (busy) return;
 const files=[...$('audioFiles').files], action=$('audioAction').value;
 if (!files.length) { setStatus('Önce en az bir dosya seçin.',true); return; }
 if (action==='merge' && files.length<2) { setStatus('Birleştirmek için en az iki ses dosyası seçin.',true); return; }
 if (action!=='merge' && files.length>1) { setStatus('Bu işlem için tek dosya seçin. Birleştirme işleminde birden fazla dosya kullanın.',true); return; }
 if (action!=='extract' && files.some(f=>!/^audio\//i.test(f.type) && !/\.(mp3|wav|flac|ogg|aac|m4a|opus|wma)$/i.test(f.name))) { setStatus('Seçilen dosya ses formatı olarak tanınmıyor. Video ses çıkarma işlemini seçin.',true); return; }
 busy=true; $('audioRun').disabled=true; $('audioDownload').hidden=true; $('audioInfo').hidden=true;
 try {
   setStatus('Ses motoru hazırlanıyor…');
   if (!ready) { await engine.load(); ready=true; }
   const paths=[]; for(let i=0;i<files.length;i++) paths.push(await engine.mountInput('studio'+i,files[i]));
   const actionExt=action==='convert' ? $('audioFormat').value : (action==='extract' ? 'mp3' : (action==='metadata' ? (extOf(files[0])==='aac'?'m4a':extOf(files[0])) : (extOf(files[0])==='aac'?'m4a':extOf(files[0]))));
   const out='/out/audio_result.'+actionExt;
   let args=['-hide_banner','-y'];
   if (action==='merge') {
     for(const p of paths) args.push('-i',p);
     args.push('-filter_complex',`[${paths.map((_,i)=>`${i}:a`).join('][')}]concat=n=${paths.length}:v=0:a=1[aout]`,'-map','[aout]');
   } else {
     args.push('-i',paths[0]);
     if (action==='extract') args.push('-vn','-map','0:a:0');
     else args.push('-map','0:a:0?');
   }
   if(action==='info') {
     const info=await engine.probe(paths[0],files[0]); const a=info.streams.find(x=>x.type==='audio');
     const rows=[['Dosya',files[0].name],['Boyut',`${(files[0].size/1024/1024).toFixed(2)} MB`],['Kapsayıcı',info.formatLong||info.format||'Bilinmiyor'],['Süre',`${info.duration.toFixed(2)} saniye`],['Ses codec’i',a?.codec||'Bilinmiyor'],['Bitrate',(a?.bitrate||info.bitrate)?`${Math.round((a?.bitrate||info.bitrate)/1000)} kbps`:'Dosyada bildirilmemiş'],['Örnekleme',a?.rate?`${a.rate} Hz`:'—'],['Kanallar',a?.channels||'—'],['Metadata',Object.entries(info.tags||{}).map(([k,v])=>`${k}: ${v}`).join(' · ')||'Yok']];
     $('audioInfo').replaceChildren(...rows.map(([k,v])=>{const d=document.createElement('p');d.innerHTML=`<strong>${k}:</strong> `;d.append(document.createTextNode(v));return d;})); $('audioInfo').hidden=false; setStatus('Dosya bilgileri hazır.'); return;
   }
   if(action==='trim') { const start=Math.max(0,Number($('audioStart').value)||0), end=Number($('audioEnd').value); if(Number.isFinite(end)&&end>start) args.push('-ss',String(start),'-t',String(end-start)); else args.push('-ss',String(start)); }
   if(action==='volume') { const db=Math.max(-30,Math.min(30,Number($('audioGain').value)||0)); args.push('-af',`volume=${db}dB`); }
   if(action==='silence') args.push('-af','silenceremove=start_periods=1:start_duration=0.05:start_threshold=-45dB:stop_periods=-1:stop_duration=0.05:stop_threshold=-45dB');
   if(action==='speed') { const speed=Math.max(.5,Math.min(2,Number($('audioSpeed').value)||1)); args.push('-af',`atempo=${speed}`); }
   if(action==='channels') args.push('-ac',$('audioChannels').value);
   if(action==='metadata') { const vals=[['title',$('audioTitle').value],['artist',$('audioArtist').value],['album',$('audioAlbum').value]]; for(const [k,v] of vals) if(v.trim()) args.push('-metadata',`${k}=${v.trim()}`); }
   if(action==='convert' || action==='extract' || action==='merge') {
     const fmt=actionExt;
     if(fmt==='mp3') args.push('-c:a','libmp3lame','-b:a','128k');
     else if(fmt==='wav') args.push('-c:a','pcm_s16le');
     else if(fmt==='flac') args.push('-c:a','flac');
     else if(fmt==='ogg') args.push('-c:a','libvorbis','-q:a','4');
     else if(fmt==='aac'||fmt==='m4a') args.push('-c:a','aac','-b:a','128k');
     else args.push('-c:a','aac','-b:a','160k');
   }
   args.push(out); setStatus('İşleniyor…');
   const result=await engine.run(args); if(result.code!==0) throw new Error(result.log.split('\n').slice(-4).join(' ')||'FFmpeg işlemi başarısız oldu.');
   const bytes=await engine.readOut(out), blob=new Blob([bytes],{type:({mp3:'audio/mpeg',wav:'audio/wav',flac:'audio/flac',ogg:'audio/ogg',aac:'audio/aac',m4a:'audio/mp4'})[actionExt]||'application/octet-stream'});
   if(lastUrl) URL.revokeObjectURL(lastUrl); lastUrl=URL.createObjectURL(blob);
   const link=$('audioDownload'); link.href=lastUrl; link.download=`${safe(files[0].name.replace(/\.[^.]+$/,''))}_islenmis.${actionExt}`; link.textContent=`Çıktıyı indir (${(bytes.length/1024/1024).toFixed(2)} MB)`; link.hidden=false; setStatus('İşlem tamamlandı. Çıktı cihazında hazır.');
   await engine.rm(out);
 } catch(e) { setStatus(e.message||'İşlem sırasında hata oluştu.',true); }
 finally { for(let i=0;i<files.length;i++) await engine.unmountInput('studio'+i); busy=false; $('audioRun').disabled=false; }
}

const $ = id => document.getElementById(id);
let stream=null, recorder=null, recognition=null, chunks=[], transcript='', recordingUrl=null, discardRecording=false;
const status = (text, error=false) => { const s=$('recordStatus'); s.textContent=text; s.classList.toggle('audio-error',error); };
$('recordStart').addEventListener('click', startRecording);
$('recordStop').addEventListener('click', stopRecording);
$('transcriptDownload').addEventListener('click', () => {
 const text=$('recordTranscript').value.trim(); if(!text)return;
 const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'})); const a=document.createElement('a');a.href=url;a.download='konusma-metni.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
async function startRecognition() {
 const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!SR) { status('Kayıt başladı. Bu tarayıcı cihaz içi konuşma tanımayı desteklemiyor; kayıt yine alınır.',true); return; }
 let r;
 try {
   if(typeof SR.available==='function') {
     const lang=$('recordLanguage').value;
     const availability=await SR.available({langs:[lang],processLocally:true});
     if(availability==='unavailable') { status('Kayıt başladı. Seçilen dil için cihaz içi tanıma mevcut değil; uzak tanıma kullanılmadı.',true); return; }
     if(availability==='downloadable' && typeof SR.install==='function') { status('Kayıt başladı. Cihaz içi dil paketi hazırlanıyor…'); const installed=await SR.install({langs:[lang]}); if(!installed) { status('Kayıt başladı fakat cihaz içi dil paketi kurulamadı. Kayıt korunuyor.',true); return; } }
   }
   r=new SR();
   if(!('processLocally' in r)) { status('Kayıt başladı. Tarayıcı bu özelliği cihaz içi modda garanti etmiyor; gizlilik için metne çeviri kapatıldı.',true); return; }
   r.processLocally=true; r.lang=$('recordLanguage').value; r.continuous=true; r.interimResults=true; r.maxAlternatives=1;
   r.onresult=e=>{let interim='';for(let i=e.resultIndex;i<e.results.length;i++){const text=e.results[i][0].transcript;if(e.results[i].isFinal)transcript+=text.trim()+'\n';else interim+=text;} $('recordTranscript').value=transcript+interim; $('transcriptDownload').disabled=!$('recordTranscript').value.trim();};
   r.onerror=e=>{status(`Kayıt sürüyor; konuşma tanıma durumu: ${e.error}. Ses kaydı etkilenmedi.`,true);};
   r.onend=()=>{if(recorder?.state==='recording') status('Ses kaydı devam ediyor. Cihaz içi konuşma tanıma sona erdi; kaydı durdurabilirsiniz.');};
   recognition=r; r.start();
 } catch(e) { status(`Kayıt başladı ancak cihaz içi metne çeviri başlatılamadı: ${e.message||e}. Ses kaydı sürüyor.`,true); }
}
async function startRecording() {
 if(recorder?.state==='recording')return; discardRecording=false;
 if(!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { status('Bu tarayıcı mikrofon kaydını desteklemiyor. HTTPS veya localhost üzerinden deneyin.',true); return; }
 try {
   $('recordStart').disabled=true; $('recordTranscript').value=''; transcript=''; $('transcriptDownload').disabled=true; $('recordDownload').hidden=true; $('recordPlayback').hidden=true;
   stream=await navigator.mediaDevices.getUserMedia({audio:true});
   const types=['audio/webm;codecs=opus','audio/ogg;codecs=opus','audio/mp4']; const mime=types.find(t=>MediaRecorder.isTypeSupported?.(t));
   recorder=mime?new MediaRecorder(stream,{mimeType:mime}):new MediaRecorder(stream); chunks=[];
   recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
   recorder.onerror=e=>status(`Kayıt hatası: ${e.error?.message||'bilinmeyen hata'}`,true);
   recorder.onstop=()=>{
     if(discardRecording){discardRecording=false;stream?.getTracks().forEach(t=>t.stop());stream=null;chunks=[];$('recordStart').disabled=false;$('recordStop').disabled=true;return;}
     const blob=new Blob(chunks,{type:recorder.mimeType||'audio/webm'}); if(recordingUrl)URL.revokeObjectURL(recordingUrl); recordingUrl=URL.createObjectURL(blob);
     const player=$('recordPlayback');player.src=recordingUrl;player.hidden=false;
     const a=$('recordDownload');a.href=recordingUrl;a.download=`ses-kaydi.${(recorder.mimeType||'audio/webm').includes('ogg')?'ogg':(recorder.mimeType||'').includes('mp4')?'m4a':'webm'}`;a.textContent=`Kaydı indir (${(blob.size/1048576).toFixed(2)} MB)`;a.hidden=false;
     stream?.getTracks().forEach(t=>t.stop());stream=null;$('recordStart').disabled=false;$('recordStop').disabled=true;
     status(`Kayıt tamamlandı (${(blob.size/1048576).toFixed(2)} MB). Dinleyebilir ve kaydı indirebilirsiniz.`);
     $('transcriptDownload').disabled=!$('recordTranscript').value.trim();
   };
   recorder.start(250); $('recordStop').disabled=false; status('Kayıt sürüyor…');
   if($('recordTranscribe').checked) await startRecognition();
 } catch(e) { stream?.getTracks().forEach(t=>t.stop());stream=null;$('recordStart').disabled=false;$('recordStop').disabled=true;status(`Mikrofon açılamadı: ${e.message||e}. Tarayıcı mikrofon iznini kontrol edin.`,true); }
}
window.clearAudioRecording = function() {
 if(recognition){try{recognition.abort();}catch{}recognition=null;}
 if(recorder?.state==='recording'){discardRecording=true;try{recorder.stop();}catch{discardRecording=false;}}
 else {discardRecording=false;stream?.getTracks().forEach(t=>t.stop());stream=null;$('recordStart').disabled=false;$('recordStop').disabled=true;}
 transcript='';chunks=[];$('recordTranscript').value='';$('transcriptDownload').disabled=true;
 const p=$('recordPlayback');p.pause();p.removeAttribute('src');p.load();p.hidden=true;
 if(recordingUrl){URL.revokeObjectURL(recordingUrl);recordingUrl=null;}
 const a=$('recordDownload');a.removeAttribute('href');a.hidden=true;status('Kayıt ve konuşma metni temizlendi.');
};
function stopRecording() {
 if(recognition) { try{recognition.stop();}catch{} recognition=null; }
 if(recorder?.state==='recording')recorder.stop(); else { stream?.getTracks().forEach(t=>t.stop());stream=null;$('recordStart').disabled=false;$('recordStop').disabled=true; }
}
window.addEventListener('pagehide',()=>{if(recognition)try{recognition.abort();}catch{};if(recorder?.state==='recording')try{recorder.stop();}catch{};stream?.getTracks().forEach(t=>t.stop());});

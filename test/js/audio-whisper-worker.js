import { pipeline, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2';
// Modeller cihazda önbelleğe alınır; kullanıcı ses örneği hiçbir isteğe eklenmez.
env.allowLocalModels=false;
env.useBrowserCache=true;
let transcriber=null;
self.onmessage=async e=>{if(e.data?.type!=='transcribe')return;const jobId=e.data.jobId;try{if(!transcriber){postMessage({type:'progress',jobId,message:'Whisper çalışma ortamı yükleniyor…'});transcriber=await pipeline('automatic-speech-recognition','Xenova/whisper-tiny',{dtype:'q8',device:'wasm',progress_callback:p=>{const pct=Number.isFinite(p.progress)?` %${Math.round(p.progress)}`:'';postMessage({type:'progress',jobId,message:`Model hazırlanıyor: ${p.file||p.status||'dosyalar'}${pct}`});}});}postMessage({type:'progress',jobId,message:'Ses cihaz içinde çözümleniyor…'});const result=await transcriber(e.data.audio,{sampling_rate:16000,language:e.data.language||'turkish',task:'transcribe',chunk_length_s:30,stride_length_s:5});postMessage({type:'result',jobId,text:result.text||''});}catch(err){postMessage({type:'error',jobId,message:err?.message||String(err)});}};

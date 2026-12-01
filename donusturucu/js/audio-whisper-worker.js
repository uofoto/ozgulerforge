import { pipeline, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2';
// Modeller cihazda önbelleğe alınır; kullanıcı ses örneği hiçbir isteğe eklenmez.
env.allowLocalModels=false;
env.useBrowserCache=true;
let transcriber=null;
self.onmessage=async e=>{
  if(e.data?.type!=='transcribe')return;
  const jobId=e.data.jobId;
  try{
    if(!transcriber){
      postMessage({type:'progress',jobId,message:'Whisper çalışma ortamı yükleniyor…'});
      transcriber=await pipeline('automatic-speech-recognition','Xenova/whisper-base',{dtype:'q8',device:'wasm',progress_callback:p=>{
        const pct=Number.isFinite(p.progress)?` %${Math.round(p.progress)}`:'';
        postMessage({type:'progress',jobId,message:`Model hazırlanıyor: ${p.file||p.status||'dosyalar'}${pct}`});
      }});
    }
    postMessage({type:'progress',jobId,message:'Ses cihaz içinde çözümleniyor…'});
    const audio=e.data.audio;
    const duration=audio.length/16000;
    const result=await transcriber(audio,{
      sampling_rate:16000,language:e.data.language||'turkish',task:'transcribe',
      chunk_length_s:30,stride_length_s:5,
      max_new_tokens:Math.min(192,Math.max(48,Math.ceil(duration/5)*24)),
      no_repeat_ngram_size:3,repetition_penalty:1.12,num_beams:2
    });
    const text=(result.text||'').trim();
    const digits=(text.match(/\d/g)||[]).length;
    const compact=text.replace(/[\s.,:;!?…'"“”‘’()\-–—]/g,'');
    const digitRun=(text.match(/(?:\d[\s.,]*){32,}/g)||[]).some(x=>(x.match(/\d/g)||[]).length/Math.max(1,x.length)>0.45);
    const repeated=compact.length>48&&new Set(compact.toLocaleLowerCase()).size/compact.length<0.18;
    if(digitRun||repeated||(text.length>1200&&digits/Math.max(1,text.length)>0.55)){
      postMessage({type:'error',jobId,message:'Model güvenilir bir konuşma metni üretemedi. Mikrofon sesini ve konuşma dilini kontrol edip daha net, kısa bir kayıtla tekrar deneyin.'});
      return;
    }
    postMessage({type:'result',jobId,text});
  }catch(err){postMessage({type:'error',jobId,message:err?.message||String(err)});}
};

/* IndexedDB: tüm veri tek yerde, bellek önbelleği + gecikmeli (debounce) yazım → hızlı ve çökmeye dayanıklı */
const Store=(()=>{
  let db,cache={},timers={};
  const tx=(m)=>db.transaction('kv',m).objectStore('kv');
  const clone=o=>JSON.parse(JSON.stringify(o));
  const say=t=>{const e=document.getElementById('sync');if(e)e.textContent=t};
  return{
    cache:()=>cache,
    init:()=>new Promise((res,rej)=>{
      const r=indexedDB.open('mni-okul',1);
      r.onupgradeneeded=()=>r.result.createObjectStore('kv');
      r.onerror=()=>rej(r.error);
      r.onsuccess=()=>{db=r.result;const c=tx('readonly').openCursor();
        c.onsuccess=e=>{const x=e.target.result;if(x){cache[x.key]=x.value;x.continue()}else res()}};
      navigator.storage&&navigator.storage.persist&&navigator.storage.persist();
    }),
    get:(k,seed)=>cache[k]??(cache[k]=clone(seed??[])),
    save(k,opts={}){clearTimeout(timers[k]);say('kaydediliyor…');
      timers[k]=setTimeout(()=>{const t=tx('readwrite').put(cache[k],k).transaction;t.oncomplete=()=>{say('kaydedildi ✓');if(opts.audit!==false&&!['mni_audit_log','mni_backup_history'].includes(k)&&typeof App!=='undefined'&&App.audit)App.audit('Kayıt güncellendi',k)}},400)},
    async restore(obj){for(const k in obj){cache[k]=obj[k];await new Promise(r=>{tx('readwrite').put(obj[k],k).transaction.oncomplete=r})}}
  }})();

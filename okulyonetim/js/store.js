/* IndexedDB: tek veri deposu. Gecikmeli yazımlar flush() ile güvenle tamamlanabilir. */
const Store=(()=>{
  let db,cache={},timers={};
  const tx=m=>db.transaction('kv',m).objectStore('kv');
  const clone=o=>JSON.parse(JSON.stringify(o));
  const say=t=>{const e=document.getElementById('sync');if(e)e.textContent=t};
  const noteDataChange=k=>{
    if(typeof App==='undefined'||['mni_audit_log','mni_backup_history'].includes(k))return;
    App.dataRevision=(App.dataRevision||0)+1;
    App.backupFresh=false;
  };
  const writeAllCache=()=>new Promise((resolve,reject)=>{
    if(!db){reject(new Error('Veritabanı hazır değil'));return}
    const transaction=db.transaction('kv','readwrite'),store=transaction.objectStore('kv');
    Object.keys(cache).forEach(k=>store.put(cache[k],k));
    transaction.oncomplete=resolve;
    transaction.onerror=()=>reject(transaction.error||new Error('Veriler diske yazılamadı'));
    transaction.onabort=()=>reject(transaction.error||new Error('Veri yazma işlemi iptal edildi'));
  });
  return{
    cache:()=>cache,
    init:()=>new Promise((res,rej)=>{
      const r=indexedDB.open('mni-okul',1);
      r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains('kv'))r.result.createObjectStore('kv')};
      r.onerror=()=>rej(r.error);
      r.onsuccess=()=>{db=r.result;db.onversionchange=()=>db.close();const c=tx('readonly').openCursor();
        c.onerror=()=>rej(c.error||new Error('Veriler okunamadı'));
        c.onsuccess=e=>{const x=e.target.result;if(x){cache[x.key]=x.value;x.continue()}else res()};
      };
      if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
    }),
    get:(k,seed)=>cache[k]??(cache[k]=clone(seed??[])),
    save(k,opts={}){
      noteDataChange(k);
      clearTimeout(timers[k]);say('kaydediliyor…');
      timers[k]=setTimeout(()=>{
        delete timers[k];
        let transaction;
        try{transaction=db.transaction('kv','readwrite');transaction.objectStore('kv').put(cache[k],k)}catch(error){say('kayıt hatası');console.error('IndexedDB kayıt hatası:',error);return}
        transaction.oncomplete=()=>{say('kaydedildi ✓');if(opts.audit!==false&&!['mni_audit_log','mni_backup_history'].includes(k)&&typeof App!=='undefined'&&App.audit)App.audit('Kayıt güncellendi',k)};
        transaction.onerror=()=>{say('kayıt hatası');console.error('IndexedDB kayıt hatası:',transaction.error)};
      },400);
    },
    async flush(){
      Object.keys(timers).forEach(k=>{clearTimeout(timers[k]);delete timers[k]});
      await writeAllCache();
      return true;
    },
    async remove(k){
      delete cache[k];clearTimeout(timers[k]);delete timers[k];
      if(typeof App!=='undefined'){App.dataRevision=(App.dataRevision||0)+1;App.backupFresh=false}
      await new Promise((resolve,reject)=>{const t=db.transaction('kv','readwrite');t.objectStore('kv').delete(k);t.oncomplete=resolve;t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error)});
    },
    async restore(obj){
      if(!obj||typeof obj!=='object'||Array.isArray(obj))throw new Error('Geri yüklenecek veri geçersiz');
      const LOCAL_KEY='__mni_local_storage__',hasLocalSnapshot=Object.prototype.hasOwnProperty.call(obj,LOCAL_KEY),localData=hasLocalSnapshot&&obj[LOCAL_KEY]&&typeof obj[LOCAL_KEY]==='object'&&!Array.isArray(obj[LOCAL_KEY])?obj[LOCAL_KEY]:{};
      if(hasLocalSnapshot&&(!obj[LOCAL_KEY]||typeof obj[LOCAL_KEY]!=='object'||Array.isArray(obj[LOCAL_KEY])))throw new Error('Yerel modül yedeği geçersiz');
      const next={};Object.keys(obj).forEach(k=>{if(k!==LOCAL_KEY)next[k]=obj[k]});
      const isOwnedLocalKey=k=>k.startsWith('mni:')||k==='dersplan-data-v1'||k==='mni_committee_table_2024_25';
      const before={};try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&isOwnedLocalKey(k))before[k]=localStorage.getItem(k)}}catch(error){throw new Error('Yerel veriler okunamadığı için geri yükleme güvenli biçimde başlatılamadı')}
      /* Önce yerel depolamayı hazırla; hata olursa eski değerleri geri koy. */
      try{
        if(hasLocalSnapshot){
          Object.keys(before).forEach(k=>localStorage.removeItem(k));
          Object.keys(localData).forEach(k=>{if(isOwnedLocalKey(k)&&typeof localData[k]==='string')localStorage.setItem(k,localData[k])});
        }
      }catch(error){
        try{Object.keys(before).forEach(k=>localStorage.removeItem(k));Object.keys(before).forEach(k=>localStorage.setItem(k,before[k]))}catch(rollbackError){console.error('Yerel depolama geri alma hatası:',rollbackError)}
        throw new Error('Yerel depolama geri yüklenemedi; mevcut yerel kayıtlar korunmaya çalışıldı. '+(error.message||''));
      }
      try{
        await new Promise((resolve,reject)=>{
          const t=db.transaction('kv','readwrite'),s=t.objectStore('kv');
          s.clear();Object.keys(next).forEach(k=>s.put(next[k],k));
          t.oncomplete=resolve;t.onerror=()=>reject(t.error||new Error('Veritabanı geri yüklenemedi'));t.onabort=()=>reject(t.error||new Error('Veritabanı geri yüklemesi iptal edildi'));
        });
      }catch(error){
        try{if(hasLocalSnapshot){Object.keys(localData).forEach(k=>{if(isOwnedLocalKey(k))localStorage.removeItem(k)});Object.keys(before).forEach(k=>localStorage.setItem(k,before[k]))}}catch(rollbackError){console.error('Yerel depolama geri alma hatası:',rollbackError)}
        throw error;
      }
      Object.keys(timers).forEach(k=>clearTimeout(timers[k]));timers={};cache=next;
      if(typeof App!=='undefined'){App.dataRevision=(App.dataRevision||0)+1;App.backupFresh=false}
      return true;
    }
  };
})();

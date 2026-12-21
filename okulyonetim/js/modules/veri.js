/* Veri Yönetimi: sürümlü yedek, doğrulama, geri yükleme ve yerel işlem günlüğü.
   Not: günlük ve yedekler bu tarayıcı/cihaz kapsamındadır; sunucu güvenliği sağlamaz. */
(()=>{
 const A=App, KEY='mni_audit_log', HIST='mni_backup_history';
 const esc=A.esc, now=()=>new Date().toISOString();
 const fmt=x=>{try{return new Date(x).toLocaleString('tr-TR')}catch{return x||'—'}};
 const logs=()=>Store.get(KEY,[]), history=()=>Store.get(HIST,[]);
 const bytes=s=>new Blob([s]).size;
 const digest=async s=>{
   if(!window.crypto?.subtle)return null;
   try{const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}
   catch{return null}
 };
 const LOCAL_KEY='__mni_local_storage__';
 const OWNED_LOCAL=k=>k.startsWith('mni:')||k==='dersplan-data-v1'||k==='mni_committee_table_2024_25';
 const snapshot=()=>{
   const data=JSON.parse(JSON.stringify(Store.cache())),local={};
   /* IndexedDB dışında kalan modül verileri de tek yedeğe girer. */
   for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k!==null&&OWNED_LOCAL(k))local[k]=localStorage.getItem(k)}
   data[LOCAL_KEY]=local;
   return data;
 };
 const filename=()=>`mni-okul-yedek-${new Date().toISOString().slice(0,10)}-${new Date().toTimeString().slice(0,8).replace(/:/g,'')}.json`;
 const download=(content,name,type='application/json')=>{
   const u=URL.createObjectURL(new Blob([content],{type}));
   const a=document.createElement('a');a.href=u;a.download=name;a.click();
   setTimeout(()=>URL.revokeObjectURL(u),1500);
 };
 const log=(action,detail='')=>{
   const a=logs();a.unshift({id:`${Date.now()}-${Math.random().toString(36).slice(2,8)}`,at:now(),action,detail});
   a.splice(200);Store.cache()[KEY]=a;Store.save(KEY,{audit:false});
 };
 A.audit=log;
 A.createBackup=async()=>{
   /* Önce tüm bekleyen IndexedDB yazımlarını tamamla; sonra tek bir tutarlı anlık görüntü al. */
   await Store.flush();
   const revision=A.dataRevision||0,data=snapshot(),raw=JSON.stringify(data),sha=await digest(raw);
   const pack={app:'Okul Yönetim Bilgi Sistemi',format:'mni-backup',formatVersion:3,createdAt:now(),school:(A.schoolName?A.schoolName():''),checksum:{algorithm:sha?'SHA-256':'none',value:sha},data};
   const out=JSON.stringify(pack,null,2),name=filename();
   const groupCount=Object.keys(data).filter(k=>k!==LOCAL_KEY).length;
   const h=history();h.unshift({at:pack.createdAt,name,bytes:bytes(out),keys:groupCount,checksum:sha?'Doğrulama kodlu':'Kontrol kodu yok'});
   h.splice(0,30);Store.cache()[HIST]=h;Store.save(HIST,{audit:false});
   download(out,name);log('Yedek oluşturuldu',`${name} · ${groupCount} veri grubu + yerel modül verileri`);
   A.backupFresh=(A.dataRevision||0)===revision;
   A.toast('Yedek dosyası oluşturuldu');if(A.cur==='veri')A.render();
 };
 A.inspectBackup=async file=>{
   if(!file)throw Error('Dosya seçilmedi');
   if(file.size>50*1024*1024)throw Error('Yedek dosyası 50 MB sınırını aşıyor');
   const parsed=JSON.parse(await file.text()),wrapped=parsed&&parsed.format==='mni-backup',data=wrapped?parsed.data:parsed;
   if(!data||typeof data!=='object'||Array.isArray(data))throw Error('Yedek veri yapısı geçersiz');
   /* Başka uygulamanın JSON'u geri yüklenirse tüm okul verisi silinir; burada reddet. */
   if(!wrapped&&(parsed.app||parsed.format))throw Error('Bu dosya okul uygulamasının yedeği değil');
   const keys=Object.keys(data);if(!keys.length)throw Error('Yedek dosyasında veri bulunamadı');
   if(keys.length>500)throw Error('Beklenmeyen sayıda veri alanı');
   for(const k of keys){
     if(['__proto__','prototype','constructor'].includes(k))throw Error('Güvenli olmayan alan adı');
     const v=data[k],t=typeof v;if(v===undefined||t==='function'||(v!==null&&!['object','string','number','boolean'].includes(t)))throw Error('Desteklenmeyen veri tipi');
   }
   if(Object.prototype.hasOwnProperty.call(data,LOCAL_KEY)){
     const local=data[LOCAL_KEY];if(!local||typeof local!=='object'||Array.isArray(local))throw Error('Yerel modül yedeği geçersiz');
     for(const [k,v] of Object.entries(local)){if(['__proto__','prototype','constructor'].includes(k)||typeof v!=='string')throw Error('Yerel modül yedeğinde geçersiz kayıt bulundu')}
   }
   if(wrapped&&parsed.checksum?.value){const actual=await digest(JSON.stringify(data));if(actual&&actual!==parsed.checksum.value)throw Error('Yedek doğrulama kodu uyuşmuyor; dosya değişmiş veya bozulmuş olabilir')}
   if(!wrapped&&!keys.some(k=>k!==LOCAL_KEY&&(k.startsWith('mni_')||k in A.cfg||k in Store.cache())))throw Error('Bu dosya okul uygulamasının yedeği değil');
   /* Eski yedeklere karışmış yabancı yerel kayıtları ayıkla (doğrulama kodu kontrolünden sonra). */
   if(data[LOCAL_KEY])data[LOCAL_KEY]=Object.fromEntries(Object.entries(data[LOCAL_KEY]).filter(([k])=>OWNED_LOCAL(k)));
   return {data,wrapped,keys:Object.keys(data).length,createdAt:wrapped?parsed.createdAt:null,school:wrapped?parsed.school:null};
 };
 A.restoreBackup=async file=>{
   const info=await A.inspectBackup(file);
   const count=Object.keys(info.data).filter(k=>k!==LOCAL_KEY).length;
   const msg=`${count} veri grubu yüklenecek.${info.createdAt?'\nYedek tarihi: '+fmt(info.createdAt):'\nBu eski biçimli bir JSON yedeğidir.'}\n\nMevcut kayıtlarınızın üzerine yazılabilir. İşlemden önce mevcut verinin yedeği otomatik indirilecek. Devam edilsin mi?`;
   if(!confirm(msg))return;
   await A.createBackup();await Store.restore(info.data);
   log('Yedek geri yüklendi',`${file.name} · ${count} veri grubu`);A.toast('Yedek geri yüklendi');A.render();
 };
 /* Eksik verileri tamamla: yedekteki veriyi, uygulamada henüz dolu olmayan alanlara ekler; dolu kayıtların üzerine yazmaz. */
 A.mergeDefaults=A.mergeDefaults||{};
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const isBlank=v=>v==null||v===''||(Array.isArray(v)?v.every(isBlank):typeof v==='object'?Object.values(v).every(isBlank):false);
 const isDefault=(k,v)=>{
   if(v===undefined||v===null||v===false)return true;
   const d=A.mergeDefaults[k];if(d){try{if(same(v,d()))return true}catch(_){}}
   if(A.seed&&Object.prototype.hasOwnProperty.call(A.seed,k)&&same(v,A.seed[k]))return true;
   return isBlank(v);
 };
 A.mergeBackup=async file=>{
   const info=await A.inspectBackup(file),cache=Store.cache(),skip=['mni_audit_log','mni_backup_history'];
   const addDb=Object.keys(info.data).filter(k=>k!==LOCAL_KEY&&!skip.includes(k)&&(!(k in cache)||isDefault(k,cache[k])));
   const local=info.data[LOCAL_KEY]||{};
   const addLocal=Object.keys(local).filter(k=>{
     if(!OWNED_LOCAL(k))return false;
     const cur=localStorage.getItem(k);if(cur===null)return true;
     let v;try{v=JSON.parse(cur)}catch(_){v=cur}
     return isDefault(k,v);
   });
   if(!addDb.length&&!addLocal.length){A.toast('Eklenecek eksik veri yok; mevcut kayıtlar zaten dolu.');return}
   if(!confirm(`${addDb.length} veri grubu ve ${addLocal.length} yerel modül kaydı eksik/boş olduğu için dosyadan eklenecek.\nDolu olan kayıtlara dokunulmaz.\n\nİşlemden önce mevcut verinin yedeği indirilecek. Devam edilsin mi?`))return;
   await A.createBackup();
   addDb.forEach(k=>{cache[k]=info.data[k];Store.save(k,{audit:false})});
   addLocal.forEach(k=>{if(typeof local[k]==='string')localStorage.setItem(k,local[k])});
   await Store.flush();
   log('Eksik veriler tamamlandı',`${file.name} · ${addDb.length} veri grubu + ${addLocal.length} yerel kayıt`);
   A.toast(`Eksik veriler eklendi (${addDb.length+addLocal.length} kayıt)`);A.render();
 };
 A.mods.veri=()=>{
   const h=history(),a=logs(),cache=Store.cache(),groups=Object.keys(cache).filter(k=>!['mni_audit_log','mni_backup_history'].includes(k)).length,last=h[0];
   return A.head('Veri Yönetimi ve Yedekleme','veri')+
   `<div class="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5"><div class="border rounded-xl bg-white p-4"><p class="text-xs text-gray-500">Veri grubu</p><b class="text-2xl text-sky-700">${groups}</b></div><div class="border rounded-xl bg-white p-4"><p class="text-xs text-gray-500">İşlem günlüğü</p><b class="text-2xl text-indigo-700">${a.length}</b></div><div class="border rounded-xl bg-white p-4"><p class="text-xs text-gray-500">Yedek geçmişi</p><b class="text-2xl text-emerald-700">${h.length}</b></div></div>
   <section class="bg-amber-50 border border-amber-200 rounded-2xl p-4 mb-5 text-xs text-amber-900"><b><i class="fas fa-shield-alt mr-1"></i>Önemli güvenlik açıklaması</b><p class="mt-1">Bu uygulama hâlen tarayıcıdaki IndexedDB alanında çalışır. Bu ekrandaki işlem günlüğü ve yedek geçmişi aynı cihazda tutulur; değiştirilemez denetim kaydı, kullanıcı kimliği doğrulaması veya sunucu taraflı yetkilendirme değildir. Hassas öğrenci/veli verilerini burada saklamayın.</p></section>
   <section class="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 mb-5"><h4 class="font-bold text-gray-800 text-sm mb-2">Yedek oluştur</h4><p class="text-xs text-gray-500 mb-3">IndexedDB kayıtlarının yanı sıra ders programı, kurul/komisyon tablosu ve sınıf ziyaretleri dâhil tarayıcıdaki yerel modül verilerini de tarih, sürüm ve doğrulama bilgisiyle JSON dosyasına aktarır. Eski JSON yedekleriyle geriye dönük uyumludur.</p><button id="mni-backup-now" class="tb tb-x"><i class="fas fa-download"></i> Şimdi yedek al</button><div class="mt-4 border-t pt-4"><h5 class="font-semibold text-gray-700 text-xs mb-2">Yedekten geri yükle</h5><p class="text-xs text-gray-500 mb-2">Dosya yüklenmeden önce yapısı ve varsa SHA-256 doğrulama kodu kontrol edilir. Geri yükleme öncesi mevcut verinin yedeği indirilir. Geri yükleme, yedekte bulunmayan eski IndexedDB kayıtlarını da kaldırarak yedek anındaki durumu uygular.</p><label class="inline-flex items-center gap-2 tb tb-p cursor-pointer"><i class="fas fa-upload"></i> JSON yedeği seç<input id="mni-restore-file" type="file" accept=".json,application/json" class="hidden"></label></div><div class="mt-4 border-t pt-4"><h5 class="font-semibold text-gray-700 text-xs mb-2">Eksik verileri tamamla (birleştir)</h5><p class="text-xs text-gray-500 mb-2">Seçilen JSON dosyasındaki verileri yalnızca uygulamada henüz boş olan alanlara ekler; dolu kayıtların üzerine yazmaz ve diğer kayıtları silmez. Örneğin ayrı tutulan “gömülü veriler” dosyasını, kendi yedeğinizi yükledikten sonra bu yolla ekleyebilirsiniz.</p><label class="inline-flex items-center gap-2 tb tb-m cursor-pointer"><i class="fas fa-layer-group"></i> JSON dosyası seç ve birleştir<input id="mni-merge-file" type="file" accept=".json,application/json" class="hidden"></label></div><p class="text-[11px] text-gray-400 mt-3">Son yedek: ${last?esc(fmt(last.at))+' · '+esc(last.name):'Henüz yedek oluşturulmadı'}</p></section>
   <section class="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 mb-5"><h4 class="font-bold text-gray-800 text-sm mb-3">Yedek geçmişi (${h.length})</h4>${h.length?`<div class="overflow-x-auto"><table class="w-full text-xs border-collapse"><thead><tr class="bg-sky-50"><th class="border p-2 text-left">Tarih</th><th class="border p-2 text-left">Dosya</th><th class="border p-2 text-right">Boyut</th><th class="border p-2 text-right">Veri grubu</th><th class="border p-2">Kontrol</th></tr></thead><tbody>${h.map(x=>`<tr><td class="border p-2">${esc(fmt(x.at))}</td><td class="border p-2 break-all">${esc(x.name)}</td><td class="border p-2 text-right">${Math.max(1,Math.round((x.bytes||0)/1024))} KB</td><td class="border p-2 text-right">${Number(x.keys)||0}</td><td class="border p-2">${esc(x.checksum||'—')}</td></tr>`).join('')}</tbody></table></div>`:'<p class="text-xs text-gray-400">Henüz yedek geçmişi yok.</p>'}</section>
   <section class="bg-white rounded-2xl border border-gray-100 shadow-sm p-5"><div class="flex items-center justify-between gap-2 mb-3"><h4 class="font-bold text-gray-800 text-sm">Son işlemler (${a.length})</h4><button id="mni-audit-export" class="tb tb-m"><i class="fas fa-file-export"></i> Günlüğü indir</button></div>${a.length?`<div class="space-y-2 max-h-96 overflow-y-auto">${a.slice(0,100).map(x=>`<div class="border-b border-gray-100 pb-2"><div class="flex justify-between gap-2"><b class="text-xs text-gray-700">${esc(x.action)}</b><time class="text-[10px] text-gray-400">${esc(fmt(x.at))}</time></div><p class="text-xs text-gray-500 mt-1">${esc(x.detail||'')}</p></div>`).join('')}</div>`:'<p class="text-xs text-gray-400">Henüz kaydedilmiş işlem yok.</p>'}</section>`;
 };
 document.addEventListener('click',e=>{if(e.target.closest('#mni-backup-now'))A.createBackup();if(e.target.closest('#mni-audit-export'))download(JSON.stringify({createdAt:now(),entries:logs()},null,2),'mni-islem-gunlugu.json')});
 document.addEventListener('change',async e=>{if(e.target.id!=='mni-merge-file')return;const f=e.target.files?.[0];e.target.value='';try{await A.mergeBackup(f)}catch(err){A.toast(err?.message||'Dosya okunamadı')}});
 document.addEventListener('change',async e=>{if(e.target.id!=='mni-restore-file')return;const f=e.target.files?.[0];e.target.value='';try{await A.restoreBackup(f)}catch(err){A.toast(err?.message||'Yedek okunamadı')}});
})();

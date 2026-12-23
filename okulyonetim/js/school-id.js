/* Okul adı: Temel Veriler'de elle girilir veya okul verisi JSON dosyasından yüklenir; kodda okul adı yoktur. */
(()=>{
const KEY='mni_school_id',BOS='[Okul Adı]';
const cfg=()=>{try{return Store.get(KEY,{})}catch(e){return {}}};
const own=()=>String(cfg().name||'').trim()||OKUL.ad;
App.schoolName=()=>own()||BOS;
App.schoolId={DEF:'Okulunuzun adını yazın',get:()=>({name:own()}),
  save:n=>{Store.cache()[KEY]={name:String(n||'').trim().slice(0,120)};Store.save(KEY);App.render()}};
})();

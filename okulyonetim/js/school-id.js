/* Okul adı: tek kişiselleştirilebilir alandır; Store'a kaydedilir (yedeğe dahil), sayfada ve çıktılarda kullanılır.
   Uygulamanın adı, logosu, menüsü ve başlıkları sabittir; kullanıcı tarafından değiştirilemez. */
(()=>{
const KEY='mni_school_id',DEF='Mustafa Necati İlkokulu';
const cfg=()=>{try{return Store.get(KEY,{})}catch(e){return {}}};
const name=()=>(cfg().name||'').trim()||DEF;
App.schoolName=name;
const RE=/(Mustafa Necati|MUSTAFA NECATİ) ?(İlkokulu|İLKOKULU)/g;
const swap=root=>{const n=name();if(n===DEF&&!root.__sw)return;
  const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let t;
  while(t=w.nextNode()){if(t.parentNode.closest&&t.parentNode.closest('script,style,textarea'))continue;
    const v=t.nodeValue.replace(RE,m=>m.startsWith('MUSTAFA')?n.toLocaleUpperCase('tr'):n);if(v!==t.nodeValue)t.nodeValue=v}};
const apply=()=>{swap(document.getElementById('view'))};
const r0=App.render;App.render=function(){const x=r0.apply(this,arguments);apply();return x};
App.schoolId={DEF,get:()=>({name:(cfg().name||'').trim()}),
  save:n=>{Store.cache()[KEY]={name:String(n||'').trim().slice(0,120)};Store.save(KEY);App.render()}};
})();

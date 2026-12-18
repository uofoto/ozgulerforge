/* Okul adı ve logosu: Store'a kaydedilir (yedeğe dahil), sayfada ve çıktılarda kullanılır. */
(()=>{
const KEY='mni_school_id',DEF='Mustafa Necati İlkokulu',DEFLOGO='icons/icon-192.png';
const cfg=()=>{try{return Store.get(KEY,{})}catch(e){return {}}};
const name=()=>(cfg().name||'').trim()||DEF;
App.schoolName=name;
const RE=/(Mustafa Necati|MUSTAFA NECATİ) ?(İlkokulu|İLKOKULU)/g;
const swap=root=>{const n=name();if(n===DEF&&!root.__sw)return;
  const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let t;
  while(t=w.nextNode()){if(t.parentNode.closest&&t.parentNode.closest('script,style,textarea'))continue;
    const v=t.nodeValue.replace(RE,m=>m.startsWith('MUSTAFA')?n.toLocaleUpperCase('tr'):n);if(v!==t.nodeValue)t.nodeValue=v}};
const apply=()=>{const c=cfg(),n=name(),h=document.querySelector('#logo-home h1'),img=document.querySelector('#logo-home img');
  if(h&&h.dataset.sid!==n){h.textContent=n;h.dataset.sid=n}
  if(img){const s=c.logo||DEFLOGO;if(img.getAttribute('src')!==s)img.setAttribute('src',s);img.alt=n}
  document.title=n+' - Yönetim Sistemi';swap(document.getElementById('view'))};
const r0=App.render;App.render=function(){const x=r0.apply(this,arguments);apply();return x};
const shrink=(file,cb)=>{const f=new FileReader();f.onload=()=>{const i=new Image();i.onload=()=>{const k=Math.min(1,256/Math.max(i.width,i.height)),c=document.createElement('canvas');c.width=Math.round(i.width*k);c.height=Math.round(i.height*k);c.getContext('2d').drawImage(i,0,0,c.width,c.height);cb(c.toDataURL('image/png'))};i.onerror=()=>App.toast('Görsel okunamadı.');i.src=f.result};f.readAsDataURL(file)};
App.schoolId={DEF,DEFLOGO,get:()=>({name:(cfg().name||'').trim(),logo:cfg().logo||''}),shrink,
  save:(n,logo)=>{const o=cfg();o.name=String(n||'').trim();o.logo=logo||'';Store.cache()[KEY]=o;Store.save(KEY);App.render()}};
})();

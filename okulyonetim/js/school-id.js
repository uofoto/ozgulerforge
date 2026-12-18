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
const open=()=>{const c=cfg();let logo=c.logo||'';
  const d=document.createElement('div');d.id='sid-modal';d.style.cssText='position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:80;display:flex;align-items:center;justify-content:center;padding:1rem';
  d.innerHTML=`<div role="dialog" aria-label="Okul bilgileri" style="background:#fff;border-radius:1rem;padding:1.25rem;width:100%;max-width:26rem"><h3 style="font-weight:700;margin-bottom:.75rem">Okul bilgileri</h3>
   <label style="font-size:.75rem;font-weight:600">Okulun adı</label><input id="sid-name" type="text" value="${(c.name||'').replace(/"/g,'&quot;')}" placeholder="${DEF}" style="width:100%;border:1px solid #cbd5e1;border-radius:.6rem;padding:.5rem .75rem;margin:.25rem 0 .9rem">
   <label style="font-size:.75rem;font-weight:600">Logo (PNG, JPG veya SVG)</label>
   <div style="display:flex;align-items:center;gap:.75rem;margin:.25rem 0 1rem"><img id="sid-prev" src="${logo||DEFLOGO}" alt="" style="width:64px;height:64px;object-fit:contain;border:1px solid #e2e8f0;border-radius:.75rem"><input id="sid-file" type="file" accept="image/*" style="font-size:.75rem"></div>
   <div style="display:flex;gap:.5rem;justify-content:flex-end;flex-wrap:wrap"><button type="button" id="sid-reset" class="ui-btn ui-btn-ghost">Varsayılana dön</button><button type="button" id="sid-cancel" class="ui-btn ui-btn-ghost">Vazgeç</button><button type="button" id="sid-save" class="ui-btn ui-btn-primary">Kaydet</button></div></div>`;
  document.body.appendChild(d);const q=s=>d.querySelector(s),close=()=>d.remove();
  q('#sid-file').onchange=e=>{const f=e.target.files[0];if(f)shrink(f,u=>{logo=u;q('#sid-prev').src=u})};
  q('#sid-reset').onclick=()=>{q('#sid-name').value='';logo='';q('#sid-prev').src=DEFLOGO};
  q('#sid-cancel').onclick=close;d.onclick=e=>{if(e.target===d)close()};
  q('#sid-save').onclick=()=>{const o=cfg();o.name=q('#sid-name').value.trim();o.logo=logo;Store.save(KEY);close();App.render();App.toast('Okul bilgileri kaydedildi.')}};
document.addEventListener('DOMContentLoaded',()=>{const a=document.getElementById('logo-home');if(!a)return;
  a.parentNode.style.position='relative';const b=document.createElement('button');b.type='button';b.id='sid-open';b.title='Okul adını ve logoyu değiştir';b.setAttribute('aria-label','Okul adını ve logoyu değiştir');
  b.innerHTML='<i class="fas fa-pen"></i>';b.style.cssText='position:absolute;top:.5rem;right:.5rem;width:2rem;height:2rem;border-radius:.6rem;color:#64748b;background:#fff;border:1px solid #e2e8f0';b.onclick=open;a.parentNode.appendChild(b)});
})();

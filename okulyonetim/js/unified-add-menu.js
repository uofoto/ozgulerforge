/* Sayfa bazlı dosya/tablo ekleme işlemlerini tek bir menüde birleştirir. */
(()=>{
 const A=window.App;
 if(!A)return;
 const SELECTOR='[data-pta-import],[data-page-import],[data-table-import],[data-dist-import],[data-dist-import-more]';
 const esc=A.esc||((s)=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])));
 let actions=[];
 const labelFor=b=>{
  if(b.hasAttribute('data-pta-import'))return 'Word / Excel tablosunu bu sayfaya ekle';
  if(b.hasAttribute('data-table-import'))return 'Mevcut kayıtları Excel / Word dosyasından aktar';
  if(b.hasAttribute('data-dist-import-more'))return 'Açık dağıtım tablosuna dosyadan satır ekle';
  if(b.hasAttribute('data-dist-import'))return 'Öğrenci dağıtım tablosu ekle';
  if(b.hasAttribute('data-page-import')){
   const v=b.getAttribute('data-page-import');
   if(v==='maintenance')return 'Bakım kayıtlarını dosyadan aktar';
   if(v==='demirbas')return 'Demirbaş kayıtlarını dosyadan aktar';
   return 'Kayıtları Word / Excel dosyasından aktar';
  }
  return (b.textContent||'Dosyadan aktar').trim();
 };
 function closeMenu(){
  const m=document.getElementById('unified-add-menu');
  if(m){m.classList.add('hidden');m.setAttribute('aria-hidden','true')}
 }
 function render(){
  const view=document.getElementById('view');
  if(!view)return;
  document.getElementById('unified-add-bar')?.remove();
  actions=[];
  if(A.cur==='home')return;
  const found=[...view.querySelectorAll(SELECTOR)];
  if(!found.length)return;
  found.forEach((b,i)=>{
   actions.push({button:b,label:labelFor(b)});
   b.style.setProperty('display','none','important');
   b.setAttribute('aria-hidden','true');
   const p=b.parentElement;
   if(p && [...p.children].length && [...p.children].every(ch=>ch.matches(SELECTOR)||ch.style.display==='none')){
    p.style.setProperty('display','none','important');
   }
  });
  const bar=document.createElement('div');
  bar.id='unified-add-bar';
  bar.className='flex justify-end mb-3 relative';
  bar.innerHTML=`<div class="relative"><button type="button" id="unified-add-trigger" class="tb tb-p" aria-haspopup="menu" aria-expanded="false"><i class="fas fa-plus-circle mr-1"></i> Veri / Tablo Ekle${actions.length>1?' <i class="fas fa-chevron-down ml-1 text-xs"></i>':''}</button>${actions.length>1?`<div id="unified-add-menu" class="uam hidden" role="menu" aria-hidden="true">${actions.map((a,i)=>`<button type="button" class="uam-item" role="menuitem" data-unified-action="${i}"><i class="fas fa-file-import"></i><span>${esc(a.label)}</span></button>`).join('')}</div>`:''}</div>`;
  view.prepend(bar);
  const trigger=bar.querySelector('#unified-add-trigger');
  trigger.addEventListener('click',()=>{
   if(actions.length===1){actions[0].button.click();return}
   const m=bar.querySelector('#unified-add-menu'),open=m.classList.contains('hidden');
   m.classList.toggle('hidden',!open);m.setAttribute('aria-hidden',String(!open));trigger.setAttribute('aria-expanded',String(open));
  });
  bar.addEventListener('click',e=>{
   const item=e.target.closest('[data-unified-action]');
   if(!item)return;
   const a=actions[Number(item.dataset.unifiedAction)];
   closeMenu();
   if(a?.button)a.button.click();
  });
 }
 const previous=A.render;
 A.render=()=>{
  previous();
  render();
 };
 document.addEventListener('click',e=>{
  const m=document.getElementById('unified-add-menu');
  if(m&&!e.target.closest('#unified-add-bar'))closeMenu();
 });
 document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu()});
})();

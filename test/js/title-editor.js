/* Uygulama başlıkları ve tablo kolon adları: tıklayarak düzenlenir, tarayıcı verisi/yedeğiyle saklanır. */
(()=>{
 const A=App,KEY='mni_title_overrides';
 let active=false,scheduled=false;
 const observers=new WeakSet(),observedDocs=new WeakSet(),wiredDocs=new WeakSet();
 const selector='h1,h2,h3,h4,h5,h6,th,#nav a span,#nav button,#logo-home h1,#logo-home p,.home-module-copy strong,.home-jump span:not(.home-jump-icon)';
 const prefs=()=>Store.get(KEY,{});
 const textOf=e=>(e.innerText||e.textContent||'').replace(/\s+/g,' ').trim();
 const safeText=(e,value)=>{e.textContent=String(value??'')};
 const scopeOf=(e,frame)=>frame?'page:ziyaret':e.closest('#side')?'app-nav':e.closest('#view')?`page:${location.hash.replace(/^#\/?/,'')||'home'}`:'app-shell';
 function applyDoc(doc,frame=false){
  if(!doc?.body)return;
  if(frame){doc.body.classList.toggle('title-editing',active);if(!doc.getElementById('title-editor-frame-style')){const style=doc.createElement('style');style.id='title-editor-frame-style';style.textContent='.title-editing [data-title-editable="1"]{outline:1px dashed #0284c7;outline-offset:2px;border-radius:3px;cursor:text}.title-editing [data-title-editable="1"]:hover{background:rgba(14,165,233,.08)}';doc.head?.appendChild(style)}}
  const counts=new Map(),saved=prefs();
  doc.querySelectorAll(selector).forEach(e=>{
   if(e.closest('#title-edit-toggle')||e.closest('[data-title-editor-ui]'))return;
   if(!e.dataset.titleEditorKey){
    const original=textOf(e),scope=scopeOf(e,frame),base=`${scope}|${e.tagName}|${original}`;
    const n=counts.get(base)||0;counts.set(base,n+1);
    e.dataset.titleEditorSource=original;e.dataset.titleEditorKey=`${base}|${n}`;e.dataset.titleEditable='1';
    if(Object.prototype.hasOwnProperty.call(saved,e.dataset.titleEditorKey))safeText(e,saved[e.dataset.titleEditorKey]);
   }
   if(active){e.setAttribute('contenteditable','plaintext-only');e.setAttribute('spellcheck','false')}
   else{e.removeAttribute('contenteditable');e.removeAttribute('spellcheck')}
  });
 }
 function wire(doc){
  if(!doc||wiredDocs.has(doc))return;wiredDocs.add(doc);
  doc.addEventListener('input',e=>{const t=e.target.closest?.('[data-title-editor-key]');if(t)store(t)});
  doc.addEventListener('focusin',e=>{const t=e.target.closest?.('[data-title-editor-key]');if(t)t.dataset.titleEditorDraft=textOf(t)});
  doc.addEventListener('focusout',e=>{const t=e.target.closest?.('[data-title-editor-key]');if(t)store(t)});
  doc.addEventListener('keydown',e=>{const t=e.target.closest?.('[data-title-editor-key]');if(!t||!active)return;if(e.key==='Enter'){e.preventDefault();t.blur()}else if(e.key==='Escape'){e.preventDefault();safeText(t,t.dataset.titleEditorDraft??t.dataset.titleEditorSource);t.blur()}});
  doc.addEventListener('click',e=>{if(!active)return;const t=e.target.closest?.('[data-title-editor-key]');if(t&&(t.closest('a')||t.matches('#nav button'))){e.preventDefault();e.stopPropagation()}},true);
  const mo=new MutationObserver(queue);mo.observe(doc.body,{subtree:true,childList:true,characterData:true});observedDocs.add(doc);
 }
 function bindFrame(){
  const f=document.getElementById('ziyaretFrame');if(!f)return;
  const connect=()=>{try{const d=f.contentDocument;if(!d?.body)return;applyDoc(d,true);wire(d)}catch(e){}}
  if(!f.dataset.titleEditorLoadBound){f.addEventListener('load',connect);f.dataset.titleEditorLoadBound='1'}
  connect();
 }
 function scan(){scheduled=false;applyDoc(document);bindFrame()}
 function queue(){if(scheduled)return;scheduled=true;requestAnimationFrame(scan)}
 function store(e){const k=e?.dataset?.titleEditorKey;if(!k)return;const value=(e.innerText||e.textContent||'').replace(/\u00a0/g,' ').trim();const p=prefs();p[k]=value;Store.cache()[KEY]=p;Store.save(KEY,{audit:false})}
 function setButton(){const b=document.getElementById('title-edit-toggle');if(!b)return;b.setAttribute('aria-pressed',String(active));b.innerHTML=active?'<i class="fas fa-check"></i><span>Düzenlemeyi bitir</span>':'<i class="fas fa-pen"></i><span>Başlıkları düzenle</span>';b.title=active?'Başlık düzenleme açık. Başlığa tıklayıp yazın; değişiklikler otomatik kaydedilir.':'Uygulamadaki sayfa başlıklarını, menü adlarını ve tablo sütun adlarını düzenleyin.';document.body.classList.toggle('title-editing',active)}
 A.initTitleEditor=()=>{
  const b=document.getElementById('title-edit-toggle');if(!b||observers.has(document))return;
  observers.add(document);b.addEventListener('click',()=>{active=!active;scan();setButton();if(active)A.toast('Düzenlemek istediğiniz başlığa tıklayıp yazın. Değişiklikler otomatik kaydedilir.')});
  wire(document);scan();setButton();
 };
})();

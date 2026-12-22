/* Her yere yapıştır: Excel / Word tablosu panoya kopyalanıp sayfada Ctrl+V yapılınca, o sayfanın mevcut
   "dosyadan aktar" akışına dosya gibi beslenir (önizleme, eşleme ve onay adımları aynen çalışır). */
(()=>{
 const A=typeof App!=='undefined'?App:window.App;if(!A)return;
 const TRIGGERS=['#project-import-open','#aid-import-open','[data-dist-import]','[data-rh-import]','[data-pta-import]','#kyb-file','#calimp'];
 /* Yapıştırılan satırlar dosya okuyucuya doğrudan verilir */
 const wrap=()=>{
  const prev=A.readImportFile;if(prev&&!prev.__pasteAware){const f=async file=>file&&file.__pasted?file.__pasted:prev(file);f.__pasteAware=true;A.readImportFile=f}
  const si=A.smartImport;if(si&&si.readTables&&!si.readTables.__pasteAware){const p=si.readTables,f=async file=>file&&file.__pasted?[{name:'Yapıştırılan veri',rows:file.__pasted}]:p(file);f.__pasteAware=true;si.readTables=f;if(A.readImportTables)A.readImportTables=f}
 };
 wrap();
 let feed=null;
 const origClick=HTMLInputElement.prototype.click;
 const give=(input,file)=>{
  Object.defineProperty(input,'files',{configurable:true,get:()=>[file]});
  input.dispatchEvent(new Event('change',{bubbles:true}));
  setTimeout(()=>{try{delete input.files}catch(_){}},0);
 };
 HTMLInputElement.prototype.click=function(){
  if(this.type==='file'&&feed&&Date.now()<feed.exp){const f=feed.file;feed=null;give(this,f);return}
  return origClick.apply(this,arguments);
 };
 const visible=el=>!!el;
 document.addEventListener('paste',e=>{
  if(e.defaultPrevented)return;
  const el=e.target;if(el&&(/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)||el.isContentEditable))return;
  if(document.querySelector('.imp-ov,#page-import-dialog,#page-paste-dialog,#committee-paste-dlg,#paste-table-choose,#dp-paste-dlg,[role="dialog"]'))return;
  const view=document.getElementById('view');if(!view)return;
  const text=(e.clipboardData||window.clipboardData).getData('text');
  if(!/[\t\n\r]/.test(text.replace(/[\r\n]+$/,'')))return;
  /* Tablo sayfaları: Ctrl+V tablonun "Toplu yapıştır" penceresini yapıştırılan veriyle açar */
  const blocks=[...view.querySelectorAll('[data-table-block]')];
  if(blocks.length&&A.bulkPaste){
   e.preventDefault();
   if(blocks.length===1){A.bulkPaste(blocks[0].dataset.tableBlock,text);return}
   document.getElementById('paste-table-choose')?.remove();
   const d=document.createElement('div');d.id='paste-table-choose';d.style.cssText='position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:80;display:flex;align-items:center;justify-content:center;padding:1rem';
   const label=(b,i)=>String((((b.closest('section,.box')||b.parentElement||b).querySelector('h2,h3,h4,h5'))||{}).textContent||'').trim().replace(/\s+/g,' ').slice(0,60)||('Tablo '+(i+1));
   d.innerHTML='<div role="dialog" style="background:#fff;border-radius:1rem;padding:1.25rem;width:100%;max-width:30rem;max-height:85vh;overflow:auto"><h3 style="font-weight:700;margin-bottom:.25rem">Hangi tabloya yapıştırılsın?</h3><p class="text-xs text-gray-500 mb-3">Bu sayfada birden fazla tablo var. Panodaki veri seçtiğiniz tabloya eklenir.</p><div id="ptc-list" style="display:grid;gap:.4rem"></div><div style="text-align:right;margin-top:.8rem"><button type="button" class="ui-btn ui-btn-ghost" data-x>Vazgeç</button></div></div>';
   document.body.appendChild(d);const list=d.querySelector('#ptc-list');
   blocks.forEach((b,i)=>{const bt=document.createElement('button');bt.type='button';bt.className='ui-btn ui-btn-ghost';bt.style.cssText='text-align:left;justify-content:flex-start';bt.textContent=label(b,i);bt.onclick=()=>{d.remove();A.bulkPaste(b.dataset.tableBlock,text)};list.appendChild(bt)});
   d.querySelector('[data-x]').onclick=()=>d.remove();return;
  }
  /* Yardım dağıtım listesi: mevcut hücre-yapıştırma mantığı ilk boş satırdan başlatılır */
  const aid=view.querySelector('[data-aid-ready-field="name"]');
  if(aid){e.preventDefault();aid.focus();let ev2;
   try{const dt=new DataTransfer();dt.setData('text/plain',text);ev2=new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true})}
   catch(_){ev2=new Event('paste',{bubbles:true,cancelable:true});ev2.clipboardData={getData:()=>text}}
   aid.dispatchEvent(ev2);return}
  const target=TRIGGERS.map(s=>view.querySelector(s)).find(visible);if(!target)return;
  const rows=A.parseTSV?A.parseTSV(text.replace(/[\r\n]+$/,'')).filter(r=>r.some(x=>String(x??'').trim())):[];if(!rows.length)return;
  e.preventDefault();wrap();
  const file=new File([rows.map(r=>r.map(c=>'"'+String(c).replace(/"/g,'""')+'"').join(',')).join('\n')],'yapistirilan-veri.csv',{type:'text/csv'});
  file.__pasted=rows;
  if(target.type==='file'){give(target,file);return}
  feed={file,exp:Date.now()+1500};target.click();feed=null;
  A.toast&&A.toast(rows.length+' satır panodan alındı; önizlemeyi kontrol edin.');
 });
})();

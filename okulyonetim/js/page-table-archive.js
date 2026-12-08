/* Her sayfaya bağımsız Word/Excel tablo ekleme ve yönetme alanı. */
(()=>{
 const A=App, esc=A.esc, META='mni_page_table_archive';
 let activeRoute='';
 const uid=()=>crypto.randomUUID?crypto.randomUUID():('pt'+Date.now().toString(36)+Math.random().toString(36).slice(2,8));
 const clean=v=>String(v??'').trim();
 const key=route=>'mni_page_tables_'+route;
 const pageName=()=>{
  const h=document.querySelector('#view h3, #view h2, #view h1');
  return clean(h?.textContent)||({home:'Ana Sayfa',dagitim:'Öğrenci Dağıtım Listeleri'}[A.cur]||A.cur);
 };
 function picker(route){
  activeRoute=route;
  let input=document.getElementById('page-table-archive-file');
  if(!input){input=document.createElement('input');input.type='file';input.id='page-table-archive-file';input.accept='.docx,.xlsx,.xls,.csv,.pdf,.png,.jpg,.jpeg,.webp';input.hidden=true;document.body.appendChild(input);
   input.addEventListener('change',async()=>{const f=input.files?.[0],r=activeRoute;input.value='';if(!f)return;try{const tables=A.readImportTables?await A.readImportTables(f):[{name:'Tablo',rows:await A.readImportFile(f)}];let ix=0;if(tables.length>1){const choice=prompt('Dosyada '+tables.length+' tablo / sayfa algılandı. Aktarılacak tablo numarasını seçin:\n'+tables.map((t,i)=>(i+1)+'. '+t.name+' ('+t.rows.length+' satır)').join('\n'),'1');if(choice===null)return;ix=Math.max(0,Math.min(tables.length-1,(parseInt(choice,10)||1)-1))}const t=tables[ix];preview(r,f.name,t.rows,t.meta,tables.length)}catch(err){A.toast(err.message||'Dosya okunamadı.')}});
  }
  input.click();
 }
 function preview(route,file,rows,meta={},tableCount=1){
  rows=(rows||[]).filter(r=>Array.isArray(r)&&r.some(v=>clean(v)));
  if(rows.length<2){A.toast('Aktarılabilir bir tablo için başlık ve en az bir veri satırı gerekli.');return;}
  const headers=rows[0].map((v,i)=>clean(v)||('Sütun '+(i+1)));
  const data=rows.slice(1).map(r=>headers.map((_,i)=>clean(r[i]))).filter(r=>r.some(Boolean));
  if(!data.length){A.toast('Dosyada aktarılabilir veri satırı bulunamadı.');return;}
  const suggested=file.replace(/\.(docx|xlsx|xls|csv|pdf|png|jpg|jpeg|webp)$/i,'');
  const name=prompt('Bu sayfaya eklenecek tablonun adı:',suggested);
  if(name===null)return;
  const rec={id:uid(),route,name:clean(name)||suggested||'Yeni tablo',source:file,headers,created:new Date().toISOString()};
  document.getElementById('page-table-preview')?.remove();
  const d=document.createElement('div');d.id='page-table-preview';d.className='imp-ov';
  d.innerHTML=`<div class="imp-box"><div class="imp-hd"><b>${esc(rec.name)} · Tablo önizlemesi</b><span>${esc(file)}</span></div><div class="imp-bd"><p class="text-sm mb-3">${data.length} satır · ${headers.length} sütun. ${meta?.ocr?`OCR ile okundu · ortalama güven ${meta.confidence??'—'}% · düşük güvenli kelime ${meta.lowConfidence??0}`:meta?.page?`PDF sayfa ${meta.page} metin katmanından okundu`:'Dosya yapısı okundu'}. ${tableCount>1?`Dosyada ${tableCount} tablo/sayfa algılandı; ilk tablo önizleniyor.`:''} Tablo, mevcut sayfanın ekli tablolar alanına eklenecek.</p><div class="overflow-auto" style="max-height:55vh"><table class="w-full text-xs border-collapse"><thead><tr>${headers.map(h=>`<th class="border p-2">${esc(h)}</th>`).join('')}</tr></thead><tbody>${data.slice(0,500).map((r,ri)=>`<tr>${r.map((v,ci)=>`<td class="border p-0"><input class="w-full min-w-20 px-2 py-1.5 bg-transparent outline-none focus:bg-sky-50" data-pta-preview-cell="${ri}:${ci}" value="${esc(v)}"></td>`).join('')}</tr>`).join('')}</tbody></table></div>${data.length>500?`<p class="text-xs text-gray-500 mt-2">İlk 500 satır önizleniyor; tüm ${data.length} satır kaydedilecek.</p>`:''}${meta?.ocr?`<p class="text-xs text-amber-800 bg-amber-50 rounded-lg p-3 mt-3">OCR sonucu: ortalama güven ${meta.confidence??'—'}%. Özellikle isim, numara ve Türkçe karakterleri kaydetmeden önce hücrelerde kontrol edin. Okuma cihaz üzerinde yapılır.</p>`:''}<p class="text-xs text-amber-700 bg-amber-50 rounded-lg p-3 mt-3">Tablo öğrenci/personel adı veya başka kişisel bilgiler içerebilir. Bu kayıt cihazdaki yerel veritabanında saklanır ve JSON yedeğine dahil edilir. Cihazı ve yedekleri yetkisiz erişime karşı koruyun.</p></div><div class="imp-ft"><button type="button" class="tb" data-pta-preview-xlsx>Excel indir</button><button type="button" class="tb" data-pta-preview-docx>Word indir</button><button type="button" class="imp-no" data-pta-cancel>Vazgeç</button><button type="button" class="imp-ok" data-pta-save>Bu sayfaya ekle</button></div></div>`;
  d.dataset.record=JSON.stringify(rec);d.dataset.rows=JSON.stringify(data);document.body.appendChild(d);
 }
 function renderArchive(route){
  const all=Store.get(key(route),[]);if(!all.length)return '';
  return `<section class="bg-white border border-gray-200 rounded-xl p-4 mt-6"><div class="flex items-center justify-between gap-2 mb-3"><div><h4 class="font-bold text-gray-800">Bu sayfaya eklenen tablolar</h4><p class="text-xs text-gray-500">PDF, Word, Excel ve fotoğraflardan dönüştürülen bağımsız tablolar</p></div><span class="text-xs text-gray-500">${all.length} tablo</span></div><div class="grid grid-cols-1 md:grid-cols-2 gap-3">${all.map(t=>`<div class="border border-gray-100 rounded-lg p-3"><div class="font-semibold text-sm">${esc(t.name)}</div><div class="text-xs text-gray-500 mt-1">${t.count} satır · ${esc(t.source||'Dosyadan aktarıldı')}</div><div class="flex flex-wrap gap-2 mt-3"><button type="button" class="tb tb-p" data-pta-open="${esc(t.id)}">Tabloyu aç / düzenle</button><button type="button" class="tb" data-pta-export="${esc(t.id)}"><i class="fas fa-file-excel"></i> Excel</button><button type="button" class="tb tb-danger" data-pta-delete="${esc(t.id)}" title="Bu deneme tablosunu ve tüm satırlarını sil"><i class="fas fa-trash"></i> Tabloyu sil</button></div></div>`).join('')}</div></section>`;
 }
 function detail(route,id){
  const t=Store.get(key(route),[]).find(x=>x.id===id);if(!t)return '';
  const rows=Store.get('mni_page_table_rows_'+id,[]);
  return `<div class="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-3" id="pta-detail"><section class="bg-white rounded-xl shadow-xl w-full max-w-6xl max-h-[90vh] flex flex-col"><header class="p-4 border-b flex items-center justify-between gap-3"><div><h3 class="font-bold">${esc(t.name)}</h3><p class="text-xs text-gray-500">${rows.length} satır · ${t.headers.length} sütun</p></div><button type="button" class="tb" data-pta-close>Kapat</button></header><div class="p-4 overflow-auto"><div class="overflow-auto"><table class="w-full text-xs border-collapse"><thead><tr class="bg-sky-100"><th class="border p-2">S.NO</th>${t.headers.map(h=>`<th class="border p-2">${esc(h)}</th>`).join('')}<th class="border p-2"></th></tr></thead><tbody>${rows.map((r,ri)=>`<tr><td class="border p-1 text-center">${ri+1}</td>${t.headers.map((h,ci)=>`<td class="border p-0"><input class="w-full min-w-24 px-2 py-2 bg-transparent outline-none focus:bg-sky-50" data-pta-cell="${ri}:${ci}" value="${esc(r[ci]??'')}"></td>`).join('')}<td class="border p-1 text-center"><button type="button" class="text-rose-500 px-2" data-pta-row-delete="${ri}" title="Satırı sil"><i class="fas fa-times"></i></button></td></tr>`).join('')}</tbody></table></div><button type="button" class="tb tb-p mt-3" data-pta-row-add><i class="fas fa-plus"></i> Satır ekle</button><p class="text-xs text-gray-500 mt-3">Hücre değişiklikleri otomatik kaydedilir. Sütun başlıkları kaynak belgedeki gibi korunur.</p></div><footer class="p-3 border-t flex justify-end gap-2"><button type="button" class="tb" data-pta-print>Yazdır</button><button type="button" class="tb tb-danger" data-pta-delete-modal="${esc(t.id)}"><i class="fas fa-trash"></i> Tabloyu sil</button><button type="button" class="tb" data-pta-docx="${esc(t.id)}"><i class="fas fa-file-word"></i> Word indir</button><button type="button" class="tb tb-p" data-pta-export="${esc(t.id)}"><i class="fas fa-file-excel"></i> Excel indir</button></footer></section></div>`;
 }
 function exportTable(route,id){
  const t=Store.get(key(route),[]).find(x=>x.id===id);if(!t)return;
  const rows=Store.get('mni_page_table_rows_'+id,[]),ws=XLSX.utils.aoa_to_sheet([t.headers,...rows]),wb=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb,ws,'Tablo');XLSX.writeFile(wb,(t.name||'tablo').replace(/[\\/:*?"<>|]/g,'_')+'.xlsx');
 }
 const legacyImportSelectors=[
  '[data-dist-import]','[data-dist-import-more]','[data-table-import]',
  '[data-rh-import]','#aid-import-open','#project-import-open',
  '[data-pta-import]'
 ];
 const importLabel=el=>{
  if(el.matches('[data-dist-import], [data-dist-import-more]'))return 'Öğrenci isimli dağıtım listesi aktar';
  if(el.id==='aid-import-open')return 'Kimliksiz toplu destek kayıtlarını aktar';
  if(el.id==='project-import-open')return 'Proje kayıtlarını dosyadan aktar';
  if(el.matches('[data-rh-import]'))return 'Rehberlik listesine dosyadan aktar';
  if(el.matches('[data-table-import]'))return 'Modül kayıtlarını dosyadan aktar';
  return 'Dosyadan içe aktar';
 };
 const buildUnifiedBar=(route,view)=>{
  view.querySelector('#unified-data-entry')?.remove();
  const actions=[];
  legacyImportSelectors.forEach(sel=>view.querySelectorAll(sel).forEach(el=>{
   if(el.closest('#unified-data-entry'))return;
   el.dataset.unifiedLegacy='1';el.style.setProperty('display','none','important');
   actions.push({label:importLabel(el),selector:sel,element:el});
  }));
  const unique=[];const seen=new Set();
  actions.forEach(a=>{const key=a.label+'|'+a.selector;if(!seen.has(key)){seen.add(key);unique.push(a)}});
  const bar=document.createElement('div');bar.id='unified-data-entry';bar.className='flex justify-end mb-3 relative';
  bar.innerHTML=`<div class="relative"><button type="button" class="tb tb-p inline-flex items-center gap-2" data-unified-toggle aria-expanded="false"><i class="fas fa-plus-circle"></i> Veri / Tablo Ekle <i class="fas fa-chevron-down text-xs"></i></button><div data-unified-menu class="hidden absolute right-0 mt-2 w-72 max-w-[calc(100vw-2rem)] bg-white border border-gray-200 rounded-xl shadow-xl z-40 p-2"><button type="button" class="w-full text-left px-3 py-2.5 rounded-lg text-sm hover:bg-sky-50" data-unified-page-import><i class="fas fa-table text-sky-600 w-6"></i> Akıllı Belge Aktarıcı · PDF / Word / Excel / Fotoğraf</button>${unique.map((a,i)=>`<button type="button" class="w-full text-left px-3 py-2.5 rounded-lg text-sm hover:bg-sky-50" data-unified-legacy="${i}"><i class="fas fa-file-import text-sky-600 w-6"></i> ${esc(a.label)}</button>`).join('')}</div></div>`;
  bar._legacyActions=unique;view.prepend(bar);
 };
 const oldRender=A.render;
 A.render=()=>{
  oldRender();const route=A.cur;if(!route||route==='home')return;
  const view=document.getElementById('view');if(!view)return;
  buildUnifiedBar(route,view);view.insertAdjacentHTML('beforeend',renderArchive(route));
 };
 document.addEventListener('click',e=>{
  const toggle=e.target.closest('[data-unified-toggle]');
  if(toggle){const menu=toggle.parentElement.querySelector('[data-unified-menu]'),open=menu.classList.toggle('hidden')===false;toggle.setAttribute('aria-expanded',String(open));return;}
  const pageImport=e.target.closest('[data-unified-page-import]');
  if(pageImport){picker(A.cur);pageImport.closest('[data-unified-menu]')?.classList.add('hidden');return;}
  const legacy=e.target.closest('[data-unified-legacy]');
  if(legacy){const bar=legacy.closest('#unified-data-entry'),action=bar?._legacyActions?.[Number(legacy.dataset.unifiedLegacy)];bar?.querySelector('[data-unified-menu]')?.classList.add('hidden');if(action?.element?.isConnected){action.element.click()}else if(action){const target=document.querySelector(action.selector);target?.click()}return;}
  if(!e.target.closest('#unified-data-entry'))document.querySelectorAll('[data-unified-menu]').forEach(m=>{m.classList.add('hidden');m.parentElement.querySelector('[data-unified-toggle]')?.setAttribute('aria-expanded','false')});
  let b=e.target.closest('[data-pta-import]');if(b){picker(b.dataset.ptaImport);return;}
  if(e.target.closest('[data-pta-cancel]')){document.getElementById('page-table-preview')?.remove();return;}
  if(e.target.closest('[data-pta-preview-xlsx]')){const d=document.getElementById('page-table-preview');if(d){const r=JSON.parse(d.dataset.record),rows=JSON.parse(d.dataset.rows||'[]'),ws=XLSX.utils.aoa_to_sheet([r.headers,...rows]),wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'Tablo');XLSX.writeFile(wb,(r.name||'tablo')+'.xlsx')}return;}
  if(e.target.closest('[data-pta-preview-docx]')){const d=document.getElementById('page-table-preview');if(d&&A.exportDocxTable){const r=JSON.parse(d.dataset.record),rows=JSON.parse(d.dataset.rows||'[]');A.exportDocxTable(r.name,r.headers,rows)}return;}
  if(e.target.closest('[data-pta-save]')){const d=document.getElementById('page-table-preview');if(!d)return;const t=JSON.parse(d.dataset.record),rows=JSON.parse(d.dataset.rows);t.count=rows.length;Store.get(key(t.route),[]).push(t);Store.cache()['mni_page_table_rows_'+t.id]=rows;Store.save('mni_page_table_rows_'+t.id);Store.save(key(t.route));d.remove();A.render();A.toast(`${rows.length} satırlı tablo sayfaya eklendi.`);return;}
  if(e.target.closest('[data-pta-open]')){const id=e.target.closest('[data-pta-open]').dataset.ptaOpen;document.getElementById('pta-detail')?.remove();document.body.insertAdjacentHTML('beforeend',detail(A.cur,id));return;}
  if(e.target.closest('[data-pta-close]')){document.getElementById('pta-detail')?.remove();return;}
  if(b=e.target.closest('[data-pta-export]')){exportTable(A.cur,b.dataset.ptaExport);return;}
  if(b=e.target.closest('[data-pta-delete]')){const id=b.dataset.ptaDelete;if(!confirm('Bu sayfaya eklenen tablo ve satırları silinsin mi?'))return;const list=Store.get(key(A.cur),[]),i=list.findIndex(x=>x.id===id);if(i>=0)list.splice(i,1);Store.save(key(A.cur));Store.cache()['mni_page_table_rows_'+id]=[];Store.save('mni_page_table_rows_'+id);A.render();A.toast('Tablo silindi.');return;}if(b=e.target.closest('[data-pta-delete-modal]')){const id=b.dataset.ptaDeleteModal,t=Store.get(key(A.cur),[]).find(x=>x.id===id);if(!t)return;if(!confirm(`“${t.name}” tablosu ve içindeki tüm satırlar kalıcı olarak silinsin mi? Bu işlem geri alınamaz.`))return;const list=Store.get(key(A.cur),[]),i=list.findIndex(x=>x.id===id);if(i>=0)list.splice(i,1);Store.save(key(A.cur));Store.cache()['mni_page_table_rows_'+id]=[];Store.save('mni_page_table_rows_'+id);document.getElementById('pta-detail')?.remove();A.render();A.toast('Tablo ve satırları silindi.');return;}
  if(e.target.closest('[data-pta-row-add]')){const d=document.getElementById('pta-detail');if(!d)return;const id=d.querySelector('[data-pta-export]')?.dataset.ptaExport,t=Store.get(key(A.cur),[]).find(x=>x.id===id);if(!t)return;Store.get('mni_page_table_rows_'+id,[]).push(t.headers.map(()=>''));t.count=Store.get('mni_page_table_rows_'+id,[]).length;Store.save('mni_page_table_rows_'+id);Store.save(key(A.cur));A.render();document.querySelector(`[data-pta-open="${CSS.escape(id)}"]`)?.click();return;}
  if(b=e.target.closest('[data-pta-row-delete]')){const d=document.getElementById('pta-detail'),id=d?.querySelector('[data-pta-export]')?.dataset.ptaExport;if(!id)return;const rows=Store.get('mni_page_table_rows_'+id,[]);rows.splice(+b.dataset.ptaRowDelete,1);const t=Store.get(key(A.cur),[]).find(x=>x.id===id);if(t)t.count=rows.length;Store.save('mni_page_table_rows_'+id);Store.save(key(A.cur));A.render();document.querySelector(`[data-pta-open="${CSS.escape(id)}"]`)?.click();return;}
  if(e.target.closest('[data-pta-print]')){window.print();return;}
 });
 document.addEventListener('input',e=>{const d=e.target.dataset;if(d.ptaPreviewCell===undefined)return;const modal=document.getElementById('page-table-preview');if(!modal)return;const [ri,ci]=d.ptaPreviewCell.split(':').map(Number),rows=JSON.parse(modal.dataset.rows||'[]');if(rows[ri]){rows[ri][ci]=e.target.value;modal.dataset.rows=JSON.stringify(rows)}});
 document.addEventListener('change',e=>{const d=e.target.dataset;if(!d.ptaCell)return;const [ri,ci]=d.ptaCell.split(':').map(Number),modal=document.getElementById('pta-detail'),id=modal?.querySelector('[data-pta-export]')?.dataset.ptaExport;if(!id)return;const rows=Store.get('mni_page_table_rows_'+id,[]);if(rows[ri]){rows[ri][ci]=e.target.value;Store.save('mni_page_table_rows_'+id);}});
})();

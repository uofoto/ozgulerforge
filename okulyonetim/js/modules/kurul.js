/* Kurul ve komisyon görevlendirme tablosu. Veri tarayıcı depolamasında tutulur (JSON yedeğine dahildir); kodda veri bulunmaz. */
(()=>{
 const originalRows=[];
 const STORAGE_KEY='mni_committee_table_2024_25';
 let sourceRows=(()=>{try{const saved=JSON.parse(localStorage.getItem(STORAGE_KEY)||'null');return Array.isArray(saved)?saved:originalRows.map(r=>r.slice())}catch(_){return originalRows.map(r=>r.slice())}})();
 const persist=()=>{try{localStorage.setItem(STORAGE_KEY,JSON.stringify(sourceRows));App.toast('Tablo değişiklikleri kaydedildi')}catch(_){App.toast('Tarayıcıya kaydedilemedi; yedek indirin')}};
 const esc=App.esc;
 const clean=v=>String(v||'').replace(/\u00a0/g,' ').trim();
 const isHeading=r=>r.filter(x=>clean(x)).length===1;
 App.mods.kurul=()=>{
   // App.render() bu HTML'yi yerleştirdikten sonra, başlangıç verilerini DOM'a çiz.
   setTimeout(draw,0);
   const data=sourceRows.filter(r=>!(r.length===1&&/20234-2025|2024-2025/.test(r[0])));
   const groups=data.filter(isHeading).length;
   return App.head('Kurul ve Komisyonlar · 2024–2025','kurul')+`
   <style>
   .committee-wrap{background:#fff;border:1px solid #dbe3ed;border-radius:14px;overflow:hidden;box-shadow:0 2px 8px #0f172a0a}
   .committee-top{padding:20px 22px;background:linear-gradient(120deg,#123a57,#176b76);color:#fff}
   .committee-top h4{font-size:18px;font-weight:750;margin:0 0 5px}.committee-top p{margin:0;font-size:12px;color:#d5e9ed}
   .committee-tools{display:flex;gap:10px;align-items:center;justify-content:space-between;padding:14px 18px;border-bottom:1px solid #e5eaf0;background:#f8fafc}
   .committee-tools input{width:min(420px,100%);border:1px solid #cbd5e1;border-radius:9px;background:#fff;padding:9px 12px;font-size:13px;outline:none}.committee-tools input:focus{border-color:#0f7884;box-shadow:0 0 0 3px #0f78841a}
   .committee-count{font-size:12px;color:#64748b;white-space:nowrap}.committee-scroll{overflow:auto;max-height:calc(100vh - 310px)}
   .committee-table{width:100%;border-collapse:collapse;min-width:800px;font-size:12px;color:#243247}.committee-table th{position:sticky;top:0;z-index:1;background:#edf3f6;color:#334155;text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:.035em;padding:11px 12px;border-bottom:1px solid #cbd5e1}
   .committee-table td{padding:9px 12px;border-bottom:1px solid #e8edf2;vertical-align:top;line-height:1.45}.committee-table tbody tr.data-row:hover{background:#f6fafb}.committee-table td:first-child{width:46px;text-align:center;color:#64748b;font-weight:700}
   .committee-table tr.section-row td{background:#eaf2f5;color:#145365;font-weight:750;letter-spacing:.02em;padding:10px 12px;border-top:1px solid #d4e0e6}
   .committee-table tr.numbered td:first-child{color:#0f766e;font-weight:800}
   .committee-table td[contenteditable="true"]{cursor:text}.committee-table td[contenteditable="true"]:focus{outline:2px solid #0f7884;outline-offset:-2px;background:#f0fdfa}.committee-actions{white-space:nowrap;text-align:center}.committee-remove{border:0;background:transparent;color:#be123c;cursor:pointer;padding:4px}.committee-action{border:1px solid #cbd5e1;background:#fff;border-radius:8px;padding:8px 11px;color:#334155;font-size:12px;cursor:pointer}.committee-action:hover{background:#f1f5f9}.committee-print{border:1px solid #cbd5e1;background:#fff;border-radius:8px;padding:8px 11px;color:#334155;font-size:12px;cursor:pointer}.committee-print:hover{background:#f1f5f9}
   @media(max-width:700px){.committee-top{padding:16px}.committee-tools{align-items:stretch;flex-direction:column}.committee-tools input{width:100%}.committee-scroll{max-height:none}.committee-wrap{border-radius:10px}}
   @media print{#side,header,footer,.hd,.committee-tools,.committee-print{display:none!important}#view{padding:0!important;overflow:visible!important}.committee-wrap{border:0;box-shadow:none}.committee-top{background:#fff;color:#111;padding:0 0 12px}.committee-top p{color:#333}.committee-scroll{overflow:visible;max-height:none}.committee-table{min-width:0;font-size:9px}.committee-table th{position:static}.committee-table th,.committee-table td{padding:5px;border:1px solid #bbb}.committee-table tr{break-inside:avoid}}
   </style>
   <section class="committee-wrap">
     <div class="committee-top"><h4>Kurul ve Komisyonlarda Görevli Öğretmen Listesi</h4><p>${esc(App.schoolName())} · 2024–2025 Eğitim Öğretim Yılı</p></div>
     <div class="committee-tools"><input id="committee-search" type="search" placeholder="Kurul, görev veya öğretmen adına göre ara…" aria-label="Tabloda ara"><span class="committee-count" id="committee-count"></span><button class="committee-action" type="button" data-committee-add="row"><i class="fas fa-plus"></i> Satır ekle</button><button class="committee-action" type="button" data-committee-add="section"><i class="fas fa-heading"></i> Bölüm ekle</button><button class="committee-action" type="button" data-committee-paste><i class="fas fa-paste"></i> Excel / Word'den yapıştır</button></div>
     <div class="committee-scroll"><table class="committee-table"><thead><tr><th>No</th><th>Kurul / Komisyon / Bölüm</th><th>Görev / Şube</th><th>Asıl / Öğretmen</th><th>Yedek / Sabahçı</th><th>Yedek / Öğlenci</th><th aria-label="Satır işlemleri"></th></tr></thead><tbody id="committee-body"></tbody></table></div>
   </section>`;
 };
 const draw=()=>{const body=document.getElementById('committee-body');if(!body)return;const q=(document.getElementById('committee-search')?.value||'').toLocaleLowerCase('tr-TR').trim();let visible=0;
   body.innerHTML=sourceRows.map((r,ri)=>{const cells=r.map(clean);if(cells.filter(Boolean).length===1){const ci=cells.findIndex(Boolean);const title=cells[ci]||'';if(q&&!title.toLocaleLowerCase('tr-TR').includes(q))return '';visible++;return `<tr class="section-row"><td colspan="6" contenteditable="true" data-row="${ri}" data-col="${ci}" spellcheck="false">${esc(title)}</td><td class="committee-actions"><button type="button" class="committee-remove" data-committee-delete="${ri}" title="Bölümü sil" aria-label="Bölümü sil"><i class="fas fa-trash"></i></button></td></tr>`}
    const out=Array.from({length:6},(_,i)=>cells[i]||'');if(q&&!out.join(' ').toLocaleLowerCase('tr-TR').includes(q))return '';visible++;const numbered=/^\d+$/.test(out[0]);return `<tr class="data-row ${numbered?'numbered':''}">${out.map((c,ci)=>`<td contenteditable="true" data-row="${ri}" data-col="${ci}" spellcheck="false">${esc(c)}</td>`).join('')}<td class="committee-actions"><button type="button" class="committee-remove" data-committee-delete="${ri}" title="Satırı sil" aria-label="Satırı sil"><i class="fas fa-trash"></i></button></td></tr>`;}).join('');
   const cnt=document.getElementById('committee-count');if(cnt)cnt.textContent=`${visible} görünür satır · ${sourceRows.filter(r=>/^\d+$/.test(clean(r[0]))).length} numaralı kurul/komisyon · değişiklikler bu tarayıcıya kaydedilir`;
 };
 document.addEventListener('input',e=>{if(e.target.id==='committee-search'){draw();return}const cell=e.target.closest('[data-row][data-col]');if(cell&&cell.isContentEditable){const ri=Number(cell.dataset.row),ci=Number(cell.dataset.col);while(sourceRows[ri].length<=ci)sourceRows[ri].push('');sourceRows[ri][ci]=cell.textContent;try{localStorage.setItem(STORAGE_KEY,JSON.stringify(sourceRows))}catch(_){}}});
 document.addEventListener('click',e=>{const add=e.target.closest('[data-committee-add]');if(add){if(add.dataset.committeeAdd==='section')sourceRows.push(['YENİ BÖLÜM BAŞLIĞI']);else sourceRows.push(['','','','','','']);persist();draw();return}const del=e.target.closest('[data-committee-delete]');if(del){if(confirm('Bu satır/bölüm silinsin mi?')){sourceRows.splice(Number(del.dataset.committeeDelete),1);persist();draw()}return}if(e.target.closest('.committee-print'))setTimeout(draw,0)});

 /* Excel / Word tablosundan toplu yapıştırma: satırlar tablonun sonuna eklenir (tek hücreli satır = bölüm başlığı). */
 const addPasted=text=>{const raw=String(text||'').replace(/[\r\n]+$/,'');if(!raw.trim())return 0;const rows=App.parseTSV(raw).map(r=>r.map(x=>String(x??'').trim())).filter(r=>r.some(Boolean));
  rows.forEach(r=>{while(r.length>1&&!r[r.length-1])r.pop();sourceRows.push(r)});if(rows.length){persist();draw()}return rows.length};
 document.addEventListener('click',e=>{if(!e.target.closest('[data-committee-paste]'))return;
  document.getElementById('committee-paste-dlg')?.remove();const d=document.createElement('div');d.id='committee-paste-dlg';d.style.cssText='position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:80;display:flex;align-items:center;justify-content:center;padding:1rem';
  d.innerHTML='<div role="dialog" style="background:#fff;border-radius:1rem;padding:1.25rem;width:100%;max-width:36rem"><h3 style="font-weight:700;margin-bottom:.25rem">Excel / Word\'den yapıştır</h3><p class="text-xs text-gray-500 mb-2">Tablodan satırları kopyalayıp yapıştırın (Ctrl+V). Her satır tablonun sonuna eklenir; tek hücreli satırlar bölüm başlığı olur. Hücreleri sonra tabloda düzenleyebilirsiniz.</p><textarea rows="10" style="width:100%;border:1px solid #cbd5e1;border-radius:.6rem;padding:.5rem;font-size:.8rem;white-space:pre" placeholder="Verileri buraya yapıştırın…"></textarea><div style="display:flex;gap:.5rem;justify-content:flex-end;margin-top:1rem"><button type="button" class="committee-action" data-x>Vazgeç</button><button type="button" class="committee-action" data-ok>Tabloya ekle</button></div></div>';
  document.body.appendChild(d);d.querySelector('textarea').focus();d.querySelector('[data-x]').onclick=()=>d.remove();
  d.querySelector('[data-ok]').onclick=()=>{const n=addPasted(d.querySelector('textarea').value);if(!n){App.toast('Yapıştırılan veride satır bulunamadı.');return}d.remove();App.toast(n+' satır eklendi.')}});
 document.addEventListener('paste',e=>{if(App.cur!=='kurul')return;const el=e.target;if(el&&(/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)||el.isContentEditable))return;
  const text=(e.clipboardData||window.clipboardData).getData('text');if(!/[\t\n\r]/.test(text.replace(/[\r\n]+$/,'')))return;e.preventDefault();const n=addPasted(text);if(n)App.toast(n+' satır eklendi.')});
 // The module renderer runs on each visit; draw once after its HTML has been inserted.
 setTimeout(draw,0);
})();

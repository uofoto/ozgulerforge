/* OAB yönetim/denetim kurulları: yıl bazında, mevcut panel tasarımına uyumlu ve IndexedDB'de saklanır. */
(()=>{
 const KEY='mni_oab_boards',esc=App.esc;
 const seed=Array.from({length:8},(_,i)=>{const y=2019+i;return {year:`${y}-${y+1}`,management:[],managementAlt:[],audit:[],auditAlt:[]}});
 const board2024=seed.find(x=>x.year==='2024-2025');
 Object.assign(board2024,{
  management:[['OAB Başkanı','FİRDEVS AYDIN'],['Başkan Yardımcısı','AYŞEGÜL DEMİRAYAK'],['Muhasip','SEVAL DALAZ'],['Sekreter','YELİZ BADOĞLU'],['Üye','AYSEL KAHRAMANOĞLU']],
  audit:[['Öğretmen - Asıl','MEHMET ÖZTÜRK'],['Öğretmen - Asıl','RESUL ÖZ'],['Veli - Asıl','HANDAN ALTUN']],
  auditAlt:[['Öğretmen - Yedek','SERAP IŞIK'],['Öğretmen - Yedek','FATMA ÖZDEMİR'],['Veli - Yedek','AYNUR DOĞAN']]
 });
 const years=()=>Store.get(KEY,JSON.parse(JSON.stringify(seed)));
 const save=()=>Store.save(KEY);
 const groups=[
  ['management','Yönetim Kurulu Üyeleri'],
  ['managementAlt','Yönetim Kurulu Yedek Üyeleri'],
  ['audit','Denetim Kurulu Üyeleri'],
  ['auditAlt','Denetim Kurulu Yedek Üyeleri']
 ];
 const escCell=x=>esc(String(x??''));
 const section=(year,g,title)=>{
  const list=year[g]||[];
  return `<section class="oab-board-group"><div class="oab-board-group-title"><h5>${title}</h5><button type="button" class="tb tb-s oab-board-add" data-oab-board-add="${g}" data-oab-year="${esc(year.year)}"><i class="fas fa-plus"></i> Üye ekle</button></div>
   <div class="overflow-x-auto"><table class="oab-board-table"><thead><tr><th>Görev / Temsil</th><th>Üye adı soyadı</th><th class="oab-board-action-head">İşlem</th></tr></thead><tbody>${list.length?list.map((r,ri)=>`<tr><td><span contenteditable="true" spellcheck="false" class="oab-board-edit" data-oab-year="${esc(year.year)}" data-oab-group="${g}" data-oab-row="${ri}" data-oab-col="0">${escCell(r[0])}</span></td><td><span contenteditable="true" spellcheck="false" class="oab-board-edit" data-oab-year="${esc(year.year)}" data-oab-group="${g}" data-oab-row="${ri}" data-oab-col="1">${escCell(r[1])}</span></td><td class="oab-board-action"><button type="button" class="oab-board-delete" data-oab-board-delete="${g}" data-oab-year="${esc(year.year)}" data-oab-row="${ri}" aria-label="Üyeyi sil" title="Üyeyi sil"><i class="fas fa-trash"></i></button></td></tr>`).join(''):`<tr><td colspan="3" class="oab-board-empty">Bu bölümde henüz üye yok. “Üye ekle” ile kayıt oluşturun.</td></tr>`}</tbody></table></div></section>`;
 };
 const panel=()=>{
  const list=years();
  const content=list.map(y=>{const populated=Object.values(y).some((v,i)=>i>0&&Array.isArray(v)&&v.length);return `<details class="oab-board-year" ${y.year==='2024-2025'||(y.year==='2026-2027'&&!populated)?'open':''}><summary><span contenteditable="true" spellcheck="false" class="oab-board-year-name" data-oab-year-name="${esc(y.year)}" title="Eğitim-öğretim yılını düzenle">${esc(y.year)}</span><span class="oab-board-summary-note">Yönetim ve denetim kurulları</span></summary><div class="oab-board-year-body">${groups.map(([g,t])=>section(y,g,t)).join('')}<div class="oab-board-year-actions"><button type="button" class="oab-board-delete-year" data-oab-board-delete-year="${esc(y.year)}"><i class="fas fa-trash"></i> Bu yılı sil</button></div></div></details>`}).join('');
  return `<style>
   .oab-board-panel{margin:20px 0;background:#fff;border:1px solid var(--ui-line);border-radius:var(--ui-radius);box-shadow:var(--ui-shadow-sm);overflow:hidden}.oab-board-head{padding:18px 20px;background:var(--ui-primary-dark);color:#fff;display:flex;align-items:center;justify-content:space-between;gap:12px}.oab-board-head h4{margin:0;font-size:15px;font-weight:750}.oab-board-head p{font-size:11px;margin:4px 0 0;color:#e0f2fe}.oab-board-head .tb{background:#fff;color:var(--ui-primary-dark)}.oab-board-list{padding:12px}.oab-board-year{border:1px solid #e2e8f0;border-radius:12px;margin:8px 0;overflow:hidden}.oab-board-year>summary{cursor:pointer;list-style:none;background:#f8fafc;padding:12px 14px;display:flex;align-items:center;gap:12px;font-weight:700;color:#1e293b}.oab-board-year>summary::-webkit-details-marker{display:none}.oab-board-year>summary:before{content:'+';font-size:16px;color:var(--ui-primary-dark);width:18px}.oab-board-year[open]>summary:before{content:'−'}.oab-board-year-name{font-weight:800;color:var(--ui-primary-dark);min-width:94px;outline:none;border-radius:3px}.oab-board-year-name:focus,.oab-board-edit:focus{background:var(--ui-primary-soft);box-shadow:0 0 0 2px #7dd3fc}.oab-board-summary-note{font-size:11px;font-weight:400;color:#64748b}.oab-board-year-body{padding:12px}.oab-board-group{border:1px solid #e5e7eb;border-radius:10px;margin:0 0 12px;overflow:hidden}.oab-board-group-title{padding:10px 12px;display:flex;align-items:center;justify-content:space-between;gap:8px;background:#f8fafc}.oab-board-group-title h5{font-size:12px;color:#334155;font-weight:700;margin:0}.oab-board-add{font-size:11px;padding:6px 9px}.oab-board-table{width:100%;border-collapse:collapse;font-size:12px}.oab-board-table th,.oab-board-table td{padding:8px 10px;border:1px solid #e2e8f0;text-align:left}.oab-board-table th{background:var(--ui-head);color:var(--ui-head-ink);font-size:11px}.oab-board-edit{display:block;min-width:60px;min-height:18px;white-space:pre-wrap;outline:none;border-radius:3px}.oab-board-action-head,.oab-board-action{width:62px;text-align:center!important}.oab-board-delete{border:0;background:transparent;color:#be123c;cursor:pointer;padding:4px 8px}.oab-board-empty{text-align:center!important;color:#94a3b8;font-size:11px;padding:15px!important}.oab-board-year-actions{display:flex;justify-content:flex-end;padding:3px 0}.oab-board-delete-year{border:0;background:transparent;color:#be123c;font-size:11px;cursor:pointer;padding:7px}.oab-board-edit:focus{outline:none}.oab-board-year-name[contenteditable=true]{cursor:text}
   @media(max-width:640px){.oab-board-head{align-items:flex-start;flex-direction:column}.oab-board-summary-note{display:none}.oab-board-list{padding:8px}.oab-board-year-body{padding:8px}.oab-board-table{min-width:440px}}
   @media print{.oab-board-head .tb,.oab-board-add,.oab-board-delete,.oab-board-delete-year{display:none!important}.oab-board-year{break-inside:avoid}.oab-board-year:not([open])>.oab-board-year-body{display:block!important}}
  </style><section class="oab-board-panel"><div class="oab-board-head"><div><h4>Okul Aile Birliği · Kurul Üye Çizelgesi</h4><p>2019–2020 eğitim-öğretim yılından itibaren yıl bazında üye ve yedek kayıtları</p></div><button type="button" class="tb" data-oab-board-add-year><i class="fas fa-plus"></i> Eğitim-öğretim yılı ekle</button></div><div class="oab-board-list">${content}</div></section>`;
 };
 const old=App.mods.oab;
 if(!old)return;
 App.mods.oab=()=>old()+panel();
 document.addEventListener('input',e=>{
  const t=e.target;
  if(t.matches('[data-oab-year-name]')){const row=years().find(x=>x.year===t.dataset.oabYearName);if(row){row.year=t.innerText.trim();t.dataset.oabYearName=row.year;save()}return}
  if(!t.matches('[data-oab-year][data-oab-group][data-oab-row][data-oab-col]'))return;
  const y=years().find(x=>x.year===t.dataset.oabYear);if(!y)return;
  const row=y[t.dataset.oabGroup]?.[Number(t.dataset.oabRow)];if(!row)return;
  row[Number(t.dataset.oabCol)]=t.innerText;save();
 });
 document.addEventListener('click',e=>{
  const addYear=e.target.closest('[data-oab-board-add-year]');
  if(addYear){const answer=prompt('Yeni eğitim-öğretim yılını girin (ör. 2027-2028):');if(!answer)return;const m=answer.trim().match(/^(\d{4})\s*[-–]\s*(\d{4})$/);if(!m||Number(m[2])!==Number(m[1])+1){App.toast('Yılı 2027-2028 biçiminde girin');return}const y=`${m[1]}-${m[2]}`,a=years();if(a.some(x=>x.year===y)){App.toast('Bu eğitim-öğretim yılı zaten var');return}a.push({year:y,management:[],managementAlt:[],audit:[],auditAlt:[]});a.sort((x,z)=>x.year.localeCompare(z.year));save();App.render();return}
  const add=e.target.closest('[data-oab-board-add]');if(add){const y=years().find(x=>x.year===add.dataset.oabYear);if(!y)return;y[add.dataset.oabBoardAdd].push(['','']);save();App.render();return}
  const del=e.target.closest('[data-oab-board-delete]');if(del){if(!confirm('Bu kurul üyesi kaydı silinsin mi?'))return;const y=years().find(x=>x.year===del.dataset.oabYear);if(y){y[del.dataset.oabBoardDelete].splice(Number(del.dataset.oabRow),1);save();App.render()}return}
  const delYear=e.target.closest('[data-oab-board-delete-year]');if(delYear){if(!confirm(`${delYear.dataset.oabBoardDeleteYear} yılına ait dört kurul listesinin tamamı silinsin mi?`))return;const a=years(),i=a.findIndex(x=>x.year===delYear.dataset.oabBoardDeleteYear);if(i>=0){a.splice(i,1);save();App.render()}}
 });
})();

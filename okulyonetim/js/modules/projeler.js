/* Proje takip modülü: kayıtlar IndexedDB üzerinden cihazda saklanır. */
(()=>{
  const KEY='mni_projects', rows=()=>Store.get(KEY,[]), esc=App.esc;
  const TYPES=['Ulusal','İl','İlçe','Okul'];
  /* Şubeler: her sınıf seviyesinde aynı şubeler kullanılır; varsayılan okul verisinden gelir, kullanıcı ekleyip silebilir. */
  const BKEY='mni_project_branches',DEF_BR=[...new Set(OKUL.siniflar.aidat.map(k=>k.replace(/^\d+[\s.-]*/,'')).filter(Boolean))],GRADES=[1,2,3,4];
  const branches=()=>{const b=Store.get(BKEY,null);return Array.isArray(b)&&b.length?b:DEF_BR.slice()};
  const saveBranches=b=>{Store.cache()[BKEY]=b;Store.save(BKEY)};
  const chip=(c,label,on)=>`<label class="pj-chip"><input type="checkbox" name="classes" value="${esc(c)}"${on?' checked':''}><span>${esc(label)}</span></label>`;
  const classGrid=sel=>{const br=branches(),set=new Set(sel),known=new Set();
    const rowsH=GRADES.map(g=>{const cs=br.map(b=>`${g}-${b}`);cs.forEach(c=>known.add(c));
      return `<div class="pj-grade"><button type="button" class="pj-gall" data-pj-grade="${g}" title="${g}. sınıfın tüm şubelerini seç / bırak">${g}. sınıf</button><div class="pj-chips">${cs.map(c=>chip(c,c.split('-')[1],set.has(c))).join('')}</div></div>`}).join('');
    const extra=[...set].filter(c=>!known.has(c));
    return rowsH+(extra.length?`<div class="pj-grade"><span class="pj-gall" style="cursor:default">Diğer</span><div class="pj-chips">${extra.map(c=>chip(c,c,true)).join('')}</div></div>`:'')};
  const branchList=()=>branches().map(b=>`<span class="pj-bch">${esc(b)}<button type="button" data-pj-brdel="${esc(b)}" title="${esc(b)} şubesini sil" aria-label="${esc(b)} şubesini sil">×</button></span>`).join('');
  if(!document.getElementById('pj-css')){const st=document.createElement('style');st.id='pj-css';st.textContent=`
    .pj-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.9rem}@media(max-width:768px){.pj-form{grid-template-columns:1fr}}
    .pj-wide{grid-column:1/-1}.pj-acts{display:flex;flex-wrap:wrap;gap:.6rem;align-items:center}
    .pj-btn{display:inline-flex;align-items:center;gap:.4rem;border:1px solid #cbd5e1;background:#fff;color:#334155;border-radius:.6rem;padding:.55rem 1rem;font-size:.82rem;font-weight:600;line-height:1.2;cursor:pointer}
    .pj-btn:hover{background:#f1f5f9;border-color:#94a3b8}.pj-pri{background:#0284c7;border-color:#0284c7;color:#fff}.pj-pri:hover{background:#0369a1;border-color:#0369a1}
    .pj-box{display:block;border:1px solid #e5e7eb;border-radius:.8rem;padding:.7rem .8rem;margin-top:.25rem;background:#fafafa}
    .pj-boxh{display:flex;align-items:center;justify-content:space-between;gap:.5rem;margin-bottom:.4rem}
    .pj-link{border:0;background:transparent;color:#0369a1;font-size:.72rem;font-weight:700;cursor:pointer;padding:.15rem .3rem;border-radius:.4rem}.pj-link:hover{background:#e0f2fe}
    .pj-grade{display:flex;align-items:center;gap:.6rem;padding:.25rem 0}.pj-gall{width:4.2rem;flex:none;text-align:left;border:0;background:transparent;font-size:.74rem;font-weight:700;color:#475569;cursor:pointer;padding:.2rem 0}.pj-gall:hover{color:#0284c7}
    .pj-chips{display:flex;flex-wrap:wrap;gap:.35rem}.pj-chip{position:relative;display:inline-flex;cursor:pointer}
    .pj-chip input{position:absolute;opacity:0;pointer-events:none}
    .pj-chip span{min-width:2.1rem;text-align:center;padding:.3rem .55rem;border:1px solid #cbd5e1;border-radius:.5rem;background:#fff;color:#334155;font-size:.8rem;font-weight:700;user-select:none}
    .pj-chip:hover span{border-color:#38bdf8}.pj-chip input:checked+span{background:#0284c7;border-color:#0284c7;color:#fff}.pj-chip input:focus-visible+span{outline:2px solid #0ea5e9;outline-offset:2px}
    .pj-br{border-top:1px dashed #cbd5e1;margin:.2rem 0 .5rem;padding-top:.6rem}.pj-brs{display:flex;flex-wrap:wrap;gap:.35rem;margin-bottom:.5rem}
    .pj-bch{display:inline-flex;align-items:center;gap:.25rem;background:#e0f2fe;color:#075985;border-radius:.5rem;padding:.2rem .3rem .2rem .6rem;font-size:.78rem;font-weight:700}
    .pj-bch button{border:0;background:transparent;color:#be123c;font-size:1rem;line-height:1;cursor:pointer;padding:0 .3rem;border-radius:.3rem}.pj-bch button:hover{background:#fee2e2}
    .pj-bradd{display:flex;gap:.4rem;margin-bottom:.35rem}.pj-bradd input{border:1px solid #cbd5e1;border-radius:.5rem;padding:.4rem .6rem;font-size:.8rem;width:9.5rem;font-weight:400}
    `;document.head.appendChild(st)}
  const staff=()=>App.rows('staff').map(r=>String(r[0]||'').trim()).filter(Boolean);
  const fmt=d=>d?new Date(d+'T00:00:00').toLocaleDateString('tr-TR'):'—';
  const save=()=>Store.save(KEY);
  const selected=(values)=>Array.isArray(values)?values:[];
  const form=(x={})=>{
    const teachers=staff();
    return `<form id="project-form" class="pj-form">
      <input type="hidden" name="id" value="${esc(x.id||'')}">
      <label class="text-xs font-semibold text-gray-600">Proje adı *<input required name="name" maxlength="150" value="${esc(x.name||'')}" placeholder="Proje adını yazın" class="mt-1 w-full border rounded-lg p-2 text-sm font-normal"></label>
      <label class="text-xs font-semibold text-gray-600">Proje türü *<select required name="type" class="mt-1 w-full border rounded-lg p-2 text-sm font-normal">${TYPES.map(t=>`<option ${x.type===t?'selected':''}>${t}</option>`).join('')}</select></label>
      <label class="text-xs font-semibold text-gray-600">Proje koordinatörü<input name="coordinator" list="project-staff-list" maxlength="100" value="${esc(x.coordinator||'')}" placeholder="Koordinatör seçin veya yazın" class="mt-1 w-full border rounded-lg p-2 text-sm font-normal"><datalist id="project-staff-list">${teachers.map(t=>`<option value="${esc(t)}">`).join('')}</datalist></label>
      <label class="text-xs font-semibold text-gray-600">Durum<select name="status" class="mt-1 w-full border rounded-lg p-2 text-sm font-normal"><option ${!x.status||x.status==='Devam Ediyor'?'selected':''}>Devam Ediyor</option><option ${x.status==='Tamamlandı'?'selected':''}>Tamamlandı</option><option ${x.status==='Tamamlanmadı'?'selected':''}>Tamamlanmadı</option></select></label>
      <div class="text-xs font-semibold text-gray-600">Görevlendirilen sınıflar<div class="pj-box"><div class="pj-boxh"><small class="text-gray-400 font-normal">Şubelere tıklayarak seçin; sınıf adına tıklayınca o sınıfın tüm şubeleri seçilir.</small><button type="button" class="pj-link" data-pj-brtoggle><i class="fas fa-pen"></i> Şubeleri düzenle</button></div><div id="pj-brwrap" class="pj-br" hidden><div class="pj-brs" id="pj-brlist">${branchList()}</div><div class="pj-bradd"><input id="pj-brnew" maxlength="3" placeholder="Yeni şube (örn. G)" autocomplete="off"><button type="button" class="pj-btn" data-pj-bradd><i class="fas fa-plus"></i> Şube ekle</button></div><small class="text-gray-400 font-normal">Şubeler tüm sınıf seviyeleri için geçerlidir. Bir şubeyi silmek eski projelerdeki kayıtları bozmaz.</small></div><div id="pj-classes">${classGrid(x.classes||[])}</div></div></div>
      <label class="text-xs font-semibold text-gray-600">Görevlendirilen öğretmenler <select name="teachers" multiple size="5" class="mt-1 w-full border rounded-lg p-2 text-sm font-normal">${teachers.map(t=>`<option value="${esc(t)}" ${selected(x.teachers).includes(t)?'selected':''}>${esc(t)}</option>`).join('')}</select>${teachers.length?'':'<small class="block text-gray-400 font-normal mt-1">Öğretmen seçebilmek için önce Personel bölümüne öğretmen ekleyin.</small>'}</label>
      <label class="text-xs font-semibold text-gray-600">Proje başlangıç tarihi<input type="date" name="start" value="${esc(x.start||'')}" class="mt-1 w-full border rounded-lg p-2 text-sm font-normal"></label>
      <label class="text-xs font-semibold text-gray-600">Proje bitiş tarihi<input type="date" name="end" value="${esc(x.end||'')}" class="mt-1 w-full border rounded-lg p-2 text-sm font-normal"></label>
      <label class="pj-wide text-xs font-semibold text-gray-600">Tamamlanmama / ilerleme açıklaması<textarea name="note" rows="3" maxlength="1500" placeholder="Tamamlanmadıysa gerekçesi; devam ediyorsa mevcut durum ve sonraki adımlar…" class="mt-1 w-full border rounded-lg p-2 text-sm font-normal">${esc(x.note||'')}</textarea></label>
      <div class="pj-wide pj-acts"><button class="pj-btn pj-pri" type="submit"><i class="fas fa-save"></i>${x.id?'Değişiklikleri Kaydet':'Projeyi Kaydet'}</button><button class="pj-btn" type="button" id="project-cancel"><i class="fas ${x.id?'fa-times':'fa-eraser'}"></i>${x.id?'Vazgeç':'Formu temizle'}</button></div>
    </form>`;
  };
  const statusStyle=s=>s==='Tamamlandı'?'bg-emerald-100 text-emerald-700':s==='Tamamlanmadı'?'bg-rose-100 text-rose-700':'bg-amber-100 text-amber-700';
  App.mods.projeler=()=>{
    const list=rows().slice().sort((a,b)=>(b.start||'').localeCompare(a.start||''));
    const active=App.cur==='projeler';
    return App.head('Projeler','projeler')+
      `<div class="ui-stats">${App.stat('Toplam proje','project_total_n','bg-sky-50 border-sky-200 text-sky-800')}${App.stat('Devam ediyor','project_active_n','bg-amber-50 border-amber-200 text-amber-800')}${App.stat('Tamamlandı','project_done_n','bg-emerald-50 border-emerald-200 text-emerald-800')}${App.stat('Tamamlanmadı','project_incomplete_n','bg-rose-50 border-rose-200 text-rose-800')}</div>
      <section class="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 mb-6"><h4 class="font-bold text-gray-800 text-sm mb-4"><i class="fas fa-folder-plus text-sky-500 mr-2"></i>Yeni Proje / Proje Bilgilerini Düzenle</h4><div id="project-form-wrap">${form()}</div></section>
      <section class="bg-white rounded-2xl border border-gray-100 shadow-sm p-5"><div class="flex flex-wrap items-center justify-between gap-2 mb-4"><h4 class="font-bold text-gray-800 text-sm">Proje Listesi <span class="text-gray-400 font-normal">(${list.length})</span></h4><div class="flex flex-wrap gap-2"><button type="button" id="project-import-open" class="table-import-btn"><i class="fas fa-file-import mr-1"></i>Dosyadan aktar (Word / Excel)</button><select id="project-filter" class="border rounded-lg px-3 py-2 text-xs"><option value="Tümü">Tüm proje türleri</option>${TYPES.map(t=>`<option>${t}</option>`).join('')}</select></div></div><div id="project-list" class="grid grid-cols-1 lg:grid-cols-2 gap-3">${list.length?list.map(x=>`<article data-project-type="${esc(x.type)}" class="border border-gray-100 rounded-xl p-4"><div class="flex justify-between items-start gap-2"><div class="min-w-0"><div class="flex flex-wrap gap-2 items-center mb-2"><span class="text-[10px] font-bold uppercase tracking-wide text-sky-700 bg-sky-50 px-2 py-1 rounded">${esc(x.type)}</span><span class="text-[10px] font-semibold px-2 py-1 rounded ${statusStyle(x.status)}">${esc(x.status||'Devam Ediyor')}</span></div><h5 class="font-bold text-gray-800">${esc(x.name)}</h5></div><div class="flex gap-1 shrink-0"><button type="button" data-project-edit="${esc(x.id)}" class="text-sky-600 hover:bg-sky-50 rounded p-2" title="Düzenle"><i class="fas fa-edit"></i></button><button type="button" data-project-delete="${esc(x.id)}" class="text-rose-500 hover:bg-rose-50 rounded p-2" title="Sil"><i class="fas fa-trash"></i></button></div></div><div class="grid grid-cols-2 gap-2 text-xs text-gray-600 mt-3"><p><b>Koordinatör:</b> ${esc(x.coordinator||'—')}</p><p><b>Tarih:</b> ${fmt(x.start)} – ${fmt(x.end)}</p><p><b>Sınıflar:</b> ${esc((x.classes||[]).join(', ')||'—')}</p><p><b>Öğretmenler:</b> ${esc((x.teachers||[]).join(', ')||'—')}</p></div>${x.note?`<p class="text-xs text-gray-500 border-t mt-3 pt-3"><b>Açıklama:</b> ${esc(x.note)}</p>`:''}</article>`).join(''):'<p class="text-sm text-gray-400 text-center py-8 lg:col-span-2">Henüz proje kaydı yok. İlk projeyi yukarıdaki formdan ekleyebilirsiniz.</p>'}</div></section>`;
  };
  App.fx.project_total_n=()=>rows().length;
  App.fx.project_active_n=()=>rows().filter(x=>(x.status||'Devam Ediyor')==='Devam Ediyor').length;
  App.fx.project_done_n=()=>rows().filter(x=>x.status==='Tamamlandı').length;
  App.fx.project_incomplete_n=()=>rows().filter(x=>x.status==='Tamamlanmadı').length;
  document.addEventListener('submit',e=>{
    if(e.target.getAttribute('id')!=='project-form')return;e.preventDefault();const f=e.target,fd=new FormData(f),id=String(fd.get('id')||'');
    const getMulti=n=>Array.from(f.elements[n].selectedOptions).map(o=>o.value);
    const item={id:id||((crypto.randomUUID&&crypto.randomUUID())||String(Date.now())),name:String(fd.get('name')||'').trim(),type:String(fd.get('type')||'Okul'),coordinator:String(fd.get('coordinator')||'').trim(),classes:fd.getAll('classes').map(String),teachers:getMulti('teachers'),start:String(fd.get('start')||''),end:String(fd.get('end')||''),status:String(fd.get('status')||'Devam Ediyor'),note:String(fd.get('note')||'').trim(),updated:new Date().toISOString()};
    if(item.start&&item.end&&item.end<item.start){App.toast('Bitiş tarihi başlangıç tarihinden önce olamaz.');return;}
    const a=rows(),i=a.findIndex(x=>x.id===id);if(i>=0)a[i]=item;else a.push(item);save();App.render();App.toast(i>=0?'Proje güncellendi':'Proje kaydedildi');
  });
  /* Şube ekleme / silme ve sınıf seçimi (form yeniden çizilmeden, işaretli sınıflar korunarak) */
  const curSel=()=>Array.from(document.querySelectorAll('#project-form input[name=classes]:checked')).map(i=>i.value);
  const refreshClasses=()=>{const g=document.getElementById('pj-classes');if(g)g.innerHTML=classGrid(curSel());const l=document.getElementById('pj-brlist');if(l)l.innerHTML=branchList()};
  const addBranch=()=>{const inp=document.getElementById('pj-brnew');if(!inp)return;
    const v=inp.value.trim().toLocaleUpperCase('tr-TR').replace(/[^A-ZÇĞİÖŞÜ0-9]/g,'');
    if(!v){App.toast('Şube adı yazın (örn. G)');return}
    const b=branches();if(b.includes(v)){App.toast(v+' şubesi zaten var');return}
    b.push(v);saveBranches(b);inp.value='';refreshClasses();inp.focus();App.toast(v+' şubesi eklendi')};
  document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='pj-brnew'){e.preventDefault();addBranch()}});
  document.addEventListener('click',e=>{
    const t=e.target.closest('[data-pj-brtoggle],[data-pj-bradd],[data-pj-brdel],[data-pj-grade]');if(!t)return;const d=t.dataset;
    if('pjBrtoggle' in d){const w=document.getElementById('pj-brwrap');if(w){w.hidden=!w.hidden;if(!w.hidden)document.getElementById('pj-brnew')?.focus()}return}
    if('pjBradd' in d){addBranch();return}
    if('pjBrdel' in d){const b=d.pjBrdel,list=branches();
      if(list.length<=1){App.toast('En az bir şube kalmalı');return}
      const used=rows().filter(p=>(p.classes||[]).some(c=>String(c).split('-')[1]===b)).length;
      if(!confirm(`“${b}” şubesi tüm sınıf seviyelerinden kaldırılsın mı?`+(used?`\n\n${used} projede bu şubeye ait görevlendirme var. Bu kayıtlar silinmez; proje düzenlenirken “Diğer” satırında görünür.`:'')))return;
      saveBranches(list.filter(x=>x!==b));refreshClasses();App.toast(b+' şubesi silindi');return}
    if('pjGrade' in d){const boxes=Array.from(document.querySelectorAll('#project-form input[name=classes]')).filter(i=>i.value.startsWith(d.pjGrade+'-'));
      const all=boxes.length&&boxes.every(i=>i.checked);boxes.forEach(i=>i.checked=!all)}
  });
  document.addEventListener('click',e=>{
    if(e.target.closest('#project-cancel')){const w=document.getElementById('project-form-wrap');if(w)w.innerHTML=form();return;}
    const edit=e.target.closest('[data-project-edit]');if(edit){const x=rows().find(p=>p.id===edit.dataset.projectEdit);if(x){const w=document.getElementById('project-form-wrap');w.innerHTML=form(x);w.scrollIntoView({behavior:'smooth',block:'start'});}return;}
    const del=e.target.closest('[data-project-delete]');if(del&&confirm('Bu proje kaydı silinsin mi?')){const a=rows(),i=a.findIndex(x=>x.id===del.dataset.projectDelete);if(i>=0)a.splice(i,1);save();App.render();App.toast('Proje silindi');}
  });
  let importState=null;
  const projectFields=[['name','Proje adı'],['type','Proje türü'],['coordinator','Proje koordinatörü'],['classes','Görevlendirilen sınıflar'],['teachers','Görevlendirilen öğretmenler'],['start','Proje başlangıç tarihi'],['end','Proje bitiş tarihi'],['status','Durum'],['note','Tamamlanmama / ilerleme açıklaması']];
  const normalize=s=>String(s||'').toLocaleLowerCase('tr').replace(/ı/g,'i').replace(/[^a-z0-9çğöşü]/g,'');
  const guessMap=(headers)=>projectFields.map(([k,l])=>{const aliases={name:['projeadi','proje','ad'],type:['projeturu','tur','duzey'],coordinator:['projekoordinatoru','koordinator','sorumluogretmen','sorumlu'],classes:['gorevlendirilensiniflar','siniflar','hedefkitle'],teachers:['gorevlendirilenogretmenler','ogretmenler'],start:['projebaslangictarihi','baslangic','baslama','tarih'],end:['projebitistarihi','bitis'],status:['durum','projedurumu'],note:['not','aciklama','tamamlanmamagerekcesi','ilerleme']};const ix=headers.findIndex(h=>[normalize(l),...(aliases[k]||[])].some(a=>a===normalize(h)||a.length>3&&normalize(h).includes(a)));return ix;});
  const dateValue=v=>{if(!v)return '';let s=String(v).trim();if(/^\d{4}-\d{2}-\d{2}$/.test(s))return s;let m=s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);if(m)return `${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`;let d=new Date(s);return isNaN(d)?'':d.toISOString().slice(0,10)};
  const projectPreview=()=>{const st=importState;if(!st)return [];return st.rows.slice(st.header?1:0).filter(r=>r.some(v=>String(v??'').trim())).map(r=>projectFields.map((_,i)=>st.map[i]>=0?(r[st.map[i]]??''):''));};
  const renderProjectImport=()=>{const st=importState;if(!st)return;let d=document.getElementById('project-import-dialog');if(!d){d=document.createElement('div');d.id='project-import-dialog';d.className='imp-ov';document.body.appendChild(d)}const heads=st.rows[0]||[],preview=projectPreview();d.innerHTML=`<div class="imp-box"><div class="imp-hd"><b>Dosyadan aktar</b><span>${esc(st.file)}</span></div><div class="imp-bd"><label class="imp-l">Dosyadaki tablo / sayfa<select id="project-import-sheet">${st.tables.map((t,i)=>`<option value="${i}" ${i===st.sheet?'selected':''}>${esc(t.name)} · ${t.rows.length} satır</option>`).join('')}</select></label><label class="imp-c"><input type="checkbox" id="project-import-header" ${st.header?'checked':''}> İlk satır başlık satırı</label><div class="imp-m"><div class="imp-mh">Proje alanı ← Dosyadaki sütun</div>${projectFields.map(([k,l],i)=>`<div class="imp-r"><span>${esc(l)}</span><select data-project-map="${i}"><option value="-1">— boş bırak —</option>${Array.from({length:Math.max(...st.rows.slice(0,30).map(r=>r.length),0)},(_,j)=>`<option value="${j}" ${st.map[i]===j?'selected':''}>${esc(String((st.header?heads[j]:`Sütun ${j+1}`)||`Sütun ${j+1}`).slice(0,45))}</option>`).join('')}</select></div>`).join('')}</div><p class="imp-s">Önizleme (ilk ${Math.min(3,preview.length)} satır, toplam ${preview.length} satır)</p><div class="imp-pv"><table><thead><tr>${projectFields.map(([,l])=>`<th>${esc(l)}</th>`).join('')}</tr></thead><tbody>${preview.slice(0,3).map(r=>`<tr>${r.map(v=>`<td>${esc(String(v).slice(0,60))}</td>`).join('')}</tr>`).join('')||`<tr><td colspan="9">Aktarılacak satır yok</td></tr>`}</tbody></table></div><div class="imp-mode"><label><input type="radio" name="project-import-mode" value="add" ${st.mode==='add'?'checked':''}> Mevcut listeye ekle</label><label><input type="radio" name="project-import-mode" value="rep" ${st.mode==='rep'?'checked':''}> Listeyi bu dosyayla değiştir</label></div></div><div class="imp-ft"><button type="button" class="imp-no" id="project-import-cancel">Vazgeç</button><button type="button" class="imp-ok" id="project-import-confirm" ${preview.length?'':'disabled'}>${preview.length} satırı aktar</button></div></div>`;};
  const closeProjectImport=()=>{document.getElementById('project-import-dialog')?.remove();importState=null};
  const loadProjectFile=async file=>{if(!App.readImportTables)throw Error('Akıllı belge aktarım modülü yüklenemedi');const tables=await App.readImportTables(file);if(!tables.length)throw Error('Dosyada aktarılabilir tablo bulunamadı');importState={file:file.name,tables,sheet:0,rows:tables[0].rows,header:true,map:guessMap(tables[0].rows[0]||[]),mode:'add'};renderProjectImport()};
  document.addEventListener('click',async e=>{
    if(e.target.closest('#project-import-open')){let input=document.getElementById('project-import-file');if(!input){input=document.createElement('input');input.type='file';input.id='project-import-file';input.accept='.docx,.xlsx,.xls,.csv,.pdf,.png,.jpg,.jpeg,.webp';input.hidden=true;document.body.appendChild(input);input.addEventListener('change',async()=>{const file=input.files[0];input.value='';if(!file)return;try{await loadProjectFile(file)}catch(err){App.toast(err.message||'Dosya okunamadı')}})}input.click();return;}
    if(e.target.closest('#project-import-cancel')){closeProjectImport();return;}
    if(e.target.closest('#project-import-confirm')&&importState){const records=projectPreview().map(r=>{const get=k=>String(r[projectFields.findIndex(f=>f[0]===k)]??'').trim();const split=k=>get(k).split(/[;,\n]/).map(x=>x.trim()).filter(Boolean);let type=get('type');type=({il:'İl',ilce:'İlçe',ulusal:'Ulusal',okul:'Okul'})[normalize(type)]|| (TYPES.includes(type)?type:'Okul');let status=get('status');status=normalize(status).includes('tamamlanmadi')?'Tamamlanmadı':normalize(status).includes('tamamlandi')?'Tamamlandı':'Devam Ediyor';return {id:(crypto.randomUUID&&crypto.randomUUID())||String(Date.now()+Math.random()),name:get('name'),type,coordinator:get('coordinator'),classes:split('classes'),teachers:split('teachers'),start:dateValue(get('start')),end:dateValue(get('end')),status,note:get('note'),updated:new Date().toISOString()}}).filter(x=>x.name);if(!records.length){App.toast('Proje adı bulunan satır yok. Sütun eşleştirmesini kontrol edin.');return;}if(importState.mode==='rep'){if(!confirm('Mevcut proje kayıtları silinip dosyadaki kayıtlarla değiştirilecek. Emin misiniz?'))return;const current=rows();current.splice(0,current.length,...records)}else rows().push(...records);save();closeProjectImport();App.render();App.toast(records.length+' proje aktarıldı');return;}
  });
  document.addEventListener('change',e=>{if(!importState)return;const t=e.target;if(t.id==='project-import-sheet'){importState.sheet=+t.value;importState.rows=importState.tables[importState.sheet].rows;importState.map=guessMap(importState.rows[0]||[]);renderProjectImport()}else if(t.id==='project-import-header'){importState.header=t.checked;importState.map=t.checked?guessMap(importState.rows[0]||[]):projectFields.map((_,i)=>i);renderProjectImport()}else if(t.dataset.projectMap!==undefined){importState.map[+t.dataset.projectMap]=+t.value;renderProjectImport()}else if(t.name==='project-import-mode'){importState.mode=t.value;}});
  document.addEventListener('change',e=>{if(e.target.id!=='project-filter')return;document.querySelectorAll('[data-project-type]').forEach(el=>el.classList.toggle('hidden',e.target.value!=='Tümü'&&el.dataset.projectType!==e.target.value));});
})();

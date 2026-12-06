/* Proje takip modülü: kayıtlar IndexedDB üzerinden cihazda saklanır. */
(()=>{
  const KEY='mni_projects', rows=()=>Store.get(KEY,[]), esc=App.esc;
  const TYPES=['Ulusal','İl','İlçe','Okul'];
  const CLASSES=Array.from({length:4},(_,i)=>['A','B','C','D'].map(s=>`${i+1}-${s}`)).flat();
  const staff=()=>App.rows('staff').map(r=>String(r[0]||'').trim()).filter(Boolean);
  const fmt=d=>d?new Date(d+'T00:00:00').toLocaleDateString('tr-TR'):'—';
  const save=()=>Store.save(KEY);
  const selected=(values)=>Array.isArray(values)?values:[];
  const form=(x={})=>{
    const teachers=staff();
    return `<form id="project-form" class="grid grid-cols-1 md:grid-cols-2 gap-3">
      <input type="hidden" name="id" value="${esc(x.id||'')}">
      <label class="text-xs font-semibold text-gray-600">Proje adı *<input required name="name" maxlength="150" value="${esc(x.name||'')}" placeholder="Proje adını yazın" class="mt-1 w-full border rounded-lg p-2 text-sm font-normal"></label>
      <label class="text-xs font-semibold text-gray-600">Proje türü *<select required name="type" class="mt-1 w-full border rounded-lg p-2 text-sm font-normal">${TYPES.map(t=>`<option ${x.type===t?'selected':''}>${t}</option>`).join('')}</select></label>
      <label class="text-xs font-semibold text-gray-600">Proje koordinatörü<input name="coordinator" list="project-staff-list" maxlength="100" value="${esc(x.coordinator||'')}" placeholder="Koordinatör seçin veya yazın" class="mt-1 w-full border rounded-lg p-2 text-sm font-normal"><datalist id="project-staff-list">${teachers.map(t=>`<option value="${esc(t)}">`).join('')}</datalist></label>
      <label class="text-xs font-semibold text-gray-600">Durum<select name="status" class="mt-1 w-full border rounded-lg p-2 text-sm font-normal"><option ${!x.status||x.status==='Devam Ediyor'?'selected':''}>Devam Ediyor</option><option ${x.status==='Tamamlandı'?'selected':''}>Tamamlandı</option><option ${x.status==='Tamamlanmadı'?'selected':''}>Tamamlanmadı</option></select></label>
      <label class="text-xs font-semibold text-gray-600">Görevlendirilen sınıflar <select name="classes" multiple size="5" class="mt-1 w-full border rounded-lg p-2 text-sm font-normal">${CLASSES.map(c=>`<option value="${c}" ${selected(x.classes).includes(c)?'selected':''}>${c}</option>`).join('')}</select><small class="block text-gray-400 font-normal mt-1">Birden fazla sınıf seçmek için Ctrl (Mac'te ⌘) tuşunu kullanın.</small></label>
      <label class="text-xs font-semibold text-gray-600">Görevlendirilen öğretmenler <select name="teachers" multiple size="5" class="mt-1 w-full border rounded-lg p-2 text-sm font-normal">${teachers.map(t=>`<option value="${esc(t)}" ${selected(x.teachers).includes(t)?'selected':''}>${esc(t)}</option>`).join('')}</select>${teachers.length?'':'<small class="block text-gray-400 font-normal mt-1">Öğretmen seçebilmek için önce Personel bölümüne öğretmen ekleyin.</small>'}</label>
      <label class="text-xs font-semibold text-gray-600">Proje başlangıç tarihi<input type="date" name="start" value="${esc(x.start||'')}" class="mt-1 w-full border rounded-lg p-2 text-sm font-normal"></label>
      <label class="text-xs font-semibold text-gray-600">Proje bitiş tarihi<input type="date" name="end" value="${esc(x.end||'')}" class="mt-1 w-full border rounded-lg p-2 text-sm font-normal"></label>
      <label class="md:col-span-2 text-xs font-semibold text-gray-600">Tamamlanmama / ilerleme açıklaması<textarea name="note" rows="3" maxlength="1500" placeholder="Tamamlanmadıysa gerekçesi; devam ediyorsa mevcut durum ve sonraki adımlar…" class="mt-1 w-full border rounded-lg p-2 text-sm font-normal">${esc(x.note||'')}</textarea></label>
      <div class="md:col-span-2 flex flex-wrap gap-2"><button class="bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold px-4 py-2 rounded-lg" type="submit"><i class="fas fa-save mr-1"></i>${x.id?'Değişiklikleri Kaydet':'Projeyi Kaydet'}</button><button class="bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm px-4 py-2 rounded-lg" type="button" id="project-cancel">Temizle / Vazgeç</button></div>
    </form>`;
  };
  const statusStyle=s=>s==='Tamamlandı'?'bg-emerald-100 text-emerald-700':s==='Tamamlanmadı'?'bg-rose-100 text-rose-700':'bg-amber-100 text-amber-700';
  App.mods.projeler=()=>{
    const list=rows().slice().sort((a,b)=>(b.start||'').localeCompare(a.start||''));
    const active=App.cur==='projeler';
    return App.head('Projeler','projeler')+
      `<div class="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">${App.stat('Toplam proje','project_total_n','bg-sky-50 border-sky-200 text-sky-800')}${App.stat('Devam ediyor','project_active_n','bg-amber-50 border-amber-200 text-amber-800')}${App.stat('Tamamlandı','project_done_n','bg-emerald-50 border-emerald-200 text-emerald-800')}${App.stat('Tamamlanmadı','project_incomplete_n','bg-rose-50 border-rose-200 text-rose-800')}</div>
      <section class="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 mb-6"><h4 class="font-bold text-gray-800 text-sm mb-4"><i class="fas fa-folder-plus text-sky-500 mr-2"></i>Yeni Proje / Proje Bilgilerini Düzenle</h4><div id="project-form-wrap">${form()}</div></section>
      <section class="bg-white rounded-2xl border border-gray-100 shadow-sm p-5"><div class="flex flex-wrap items-center justify-between gap-2 mb-4"><h4 class="font-bold text-gray-800 text-sm">Proje Listesi <span class="text-gray-400 font-normal">(${list.length})</span></h4><select id="project-filter" class="border rounded-lg px-3 py-2 text-xs"><option value="Tümü">Tüm proje türleri</option>${TYPES.map(t=>`<option>${t}</option>`).join('')}</select></div><div id="project-list" class="grid grid-cols-1 lg:grid-cols-2 gap-3">${list.length?list.map(x=>`<article data-project-type="${esc(x.type)}" class="border border-gray-100 rounded-xl p-4"><div class="flex justify-between items-start gap-2"><div class="min-w-0"><div class="flex flex-wrap gap-2 items-center mb-2"><span class="text-[10px] font-bold uppercase tracking-wide text-sky-700 bg-sky-50 px-2 py-1 rounded">${esc(x.type)}</span><span class="text-[10px] font-semibold px-2 py-1 rounded ${statusStyle(x.status)}">${esc(x.status||'Devam Ediyor')}</span></div><h5 class="font-bold text-gray-800">${esc(x.name)}</h5></div><div class="flex gap-1 shrink-0"><button type="button" data-project-edit="${esc(x.id)}" class="text-sky-600 hover:bg-sky-50 rounded p-2" title="Düzenle"><i class="fas fa-edit"></i></button><button type="button" data-project-delete="${esc(x.id)}" class="text-rose-500 hover:bg-rose-50 rounded p-2" title="Sil"><i class="fas fa-trash"></i></button></div></div><div class="grid grid-cols-2 gap-2 text-xs text-gray-600 mt-3"><p><b>Koordinatör:</b> ${esc(x.coordinator||'—')}</p><p><b>Tarih:</b> ${fmt(x.start)} – ${fmt(x.end)}</p><p><b>Sınıflar:</b> ${esc((x.classes||[]).join(', ')||'—')}</p><p><b>Öğretmenler:</b> ${esc((x.teachers||[]).join(', ')||'—')}</p></div>${x.note?`<p class="text-xs text-gray-500 border-t mt-3 pt-3"><b>Açıklama:</b> ${esc(x.note)}</p>`:''}</article>`).join(''):'<p class="text-sm text-gray-400 text-center py-8 lg:col-span-2">Henüz proje kaydı yok. İlk projeyi yukarıdaki formdan ekleyebilirsiniz.</p>'}</div></section>`;
  };
  App.fx.project_total_n=()=>rows().length;
  App.fx.project_active_n=()=>rows().filter(x=>(x.status||'Devam Ediyor')==='Devam Ediyor').length;
  App.fx.project_done_n=()=>rows().filter(x=>x.status==='Tamamlandı').length;
  App.fx.project_incomplete_n=()=>rows().filter(x=>x.status==='Tamamlanmadı').length;
  document.addEventListener('submit',e=>{
    if(e.target.id!=='project-form')return;e.preventDefault();const f=e.target,fd=new FormData(f),id=String(fd.get('id')||'');
    const getMulti=n=>Array.from(f.elements[n].selectedOptions).map(o=>o.value);
    const item={id:id||((crypto.randomUUID&&crypto.randomUUID())||String(Date.now())),name:String(fd.get('name')||'').trim(),type:String(fd.get('type')||'Okul'),coordinator:String(fd.get('coordinator')||'').trim(),classes:getMulti('classes'),teachers:getMulti('teachers'),start:String(fd.get('start')||''),end:String(fd.get('end')||''),status:String(fd.get('status')||'Devam Ediyor'),note:String(fd.get('note')||'').trim(),updated:new Date().toISOString()};
    if(item.start&&item.end&&item.end<item.start){App.toast('Bitiş tarihi başlangıç tarihinden önce olamaz.');return;}
    const a=rows(),i=a.findIndex(x=>x.id===id);if(i>=0)a[i]=item;else a.push(item);save();App.render();App.toast(i>=0?'Proje güncellendi':'Proje kaydedildi');
  });
  document.addEventListener('click',e=>{
    if(e.target.closest('#project-cancel')){const w=document.getElementById('project-form-wrap');if(w)w.innerHTML=form();return;}
    const edit=e.target.closest('[data-project-edit]');if(edit){const x=rows().find(p=>p.id===edit.dataset.projectEdit);if(x){const w=document.getElementById('project-form-wrap');w.innerHTML=form(x);w.scrollIntoView({behavior:'smooth',block:'start'});}return;}
    const del=e.target.closest('[data-project-delete]');if(del&&confirm('Bu proje kaydı silinsin mi?')){const a=rows(),i=a.findIndex(x=>x.id===del.dataset.projectDelete);if(i>=0)a.splice(i,1);save();App.render();App.toast('Proje silindi');}
  });
  document.addEventListener('change',e=>{if(e.target.id!=='project-filter')return;document.querySelectorAll('[data-project-type]').forEach(el=>el.classList.toggle('hidden',e.target.value!=='Tümü'&&el.dataset.projectType!==e.target.value));});
})();

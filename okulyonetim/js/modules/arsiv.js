/* Arşiv: eğitim-öğretim yılı kapatma, saklama, görüntüleme, indirme ve geri yükleme. */
(()=>{
const A=App,KEY='mni_archive',esc=s=>A.esc(String(s??''));
const arch=()=>Store.get(KEY,[]);
const META=['mni_archive','mni_backup_history','mni_audit_log','mni_title_overrides','mni_school_id'];
const KEEP=new Set(['staff','kyb','kyb_meta','mni_committees','mni_documents','mni_assets','mni_maintenance','mni_oab_boards','mni_base_data','kk_layout_v2','mni_table_columns','mni_kalemler','mni_moduller']);
const KEEPRE=/^mni_page_tables_(kadro|kurul|belgeler|demirbas|veri|temel-veriler|raporlar|arsiv)$/;
const GR=[['Etkinlik Takvimi',/^etk$/],['Açık Hesap',/^(ag|ad)$/],['Halk Oyunu',/^(h[0-7]|hpay)$/],['Karakalem',/^(kk.*|kko)$/],['Ortak Harcamalar',/^hz$/],['Harcama Kalemleri',/^km_/],['Eklenen Modüller',/^oz_/],['Fotoğraf Albümü',/^(fa|fah)$/],['Aidat-Bağış',/^adt_/],['Okul Servisi',/^(svk|sv\d)$/],['Parasal Genel Durum',/^gnl$/],['Görev ve İş Takibi',/^(mni_tasks|mni_deputy_duty.*|mni_task_notice_day)$/],['Projeler',/^mni_projects$/],['Öğretmen ve Personel',/^staff$/],['İzin ve Rapor',/^mni_leaves$/],['Nöbet',/^mni_duty_roster$/],['Ders Programı',/^mni_timetable$/],['Sınıf Ziyaretleri',/^mni_class_visits$/],['Belgeler',/^mni_documents$/],['Kurul ve Komisyonlar',/^mni_committees$/],['Çalışma Programı',/^mni_admin_annual_plan$/],['Okul Aile Birliği',/^mni_oab_/],['Rehberlik',/^(rht|rhk|mni_guidance_activities)$/],['İhtiyaçlı Öğrenciler',/^(mni_student_support_aggregate|mni_aid_distribution_roster|mni_aid_table_migrated|ihd|ihy)$/],['Demirbaş ve Bakım',/^(mni_assets|mni_maintenance)$/],['Dağıtım Listeleri',/^mni_distribution_meta$/],['Temel Veriler',/^mni_base_data$/],['İçe Aktarılan Tablolar',/^mni_page_tables_/]];
const grp=k=>{const i=GR.findIndex(g=>g[1].test(k));return i<0?'Diğer':GR[i][0]};
const snapshot=()=>{const d={},c=Store.cache();for(const k in c)if(!META.includes(k))d[k]=JSON.parse(JSON.stringify(c[k]));return d};
const count=v=>Array.isArray(v)?v.reduce((n,x)=>n+(Array.isArray(x)&&x.some(Array.isArray)?count(x):1),0):(v&&typeof v==='object'?Object.values(v).reduce((n,x)=>n+(Array.isArray(x)?count(x):0),0):0);
const total=d=>Object.values(d).reduce((n,v)=>n+count(v),0);
const byGroup=d=>{const m={};for(const k in d){if(!count(d[k])&&!(d[k]&&typeof d[k]==='object'&&Object.keys(d[k]).length))continue;(m[grp(k)]??=[]).push(k)}return m};
const fmt=s=>new Date(s).toLocaleDateString('tr-TR',{day:'numeric',month:'long',year:'numeric'});
const cell=v=>v==null?'':typeof v==='object'?JSON.stringify(v):v;
const LB={schoolYear:'Eğitim-öğretim yılı',studentsTotal:'Toplam öğrenci',studentsGirls:'Kız öğrenci',studentsBoys:'Erkek öğrenci',classesTotal:'Sınıf sayısı',teachersTotal:'Öğretmen sayısı',cleaningStaff:'Temizlik personeli',administrativeStaff:'İdari personel',supportStaff:'Destek personeli',otherStaff:'Diğer personel',updatedAt:'Son güncelleme'};
const rowsOf=(k,v)=>{
  if(Array.isArray(v)){
    if(v.length&&v.every(Array.isArray)){const h=(A.cfg&&A.cfg[k]||[]).map(x=>x.l);return [h.length?h:v[0].map((_,i)=>'Sütun '+(i+1)),...v]}
    if(v.length&&typeof v[0]==='object'){const cols=[...new Set(v.flatMap(o=>Object.keys(o||{})))].filter(c=>!/^(id|_)/.test(c)).slice(0,14);return [cols,...v.map(o=>cols.map(c=>cell(o?.[c])))]}
    return [['Değer'],...v.map(x=>[cell(x)])]}
  if(v&&typeof v==='object')return [['Alan','Değer'],...Object.entries(v).map(([a,b])=>[LB[a]||a,a==='updatedAt'&&b?new Date(b).toLocaleString('tr-TR'):cell(b)])];
  return [['Değer'],[cell(v)]]};
const tbl=(k,v)=>{const r=rowsOf(k,v),n=r.length-1,cut=r.slice(0,201);
  return `<div class="overflow-x-auto mb-4"><table class="w-full text-xs border-collapse"><thead><tr>${cut[0].map(h=>`<th class="border p-2 text-left">${esc(h)}</th>`).join('')}</tr></thead><tbody>${cut.slice(1).map(x=>`<tr>${x.map(c=>`<td class="border p-2">${esc(cell(c))}</td>`).join('')}</tr>`).join('')}</tbody></table>${n>200?`<p class="text-xs text-gray-400 mt-1">İlk 200 satır gösteriliyor, tümü için Excel indirin (${n} satır).</p>`:''}${n<1?'<p class="text-xs text-gray-400">Kayıt yok.</p>':''}</div>`};
let open=null,grpSel='';
const dl=(name,blob)=>{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)};
const slug=s=>s.replace(/[^\w-]+/g,'-');
const exportXlsx=e=>{const wb=XLSX.utils.book_new(),used=new Set();
  Object.entries(byGroup(e.data)).forEach(([g,ks])=>ks.forEach(k=>{let n=(g+' '+k).replace(/[\\/?*\[\]:]/g,' ').slice(0,31),i=2;while(used.has(n))n=n.slice(0,28)+' '+i++;used.add(n);XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(rowsOf(k,e.data[k]).map(r=>r.map(cell))),n)}));
  if(!used.size){A.toast('Dışa aktarılacak kayıt yok.');return}
  dl(`arsiv-${e.year}.xlsx`,new Blob([XLSX.write(wb,{bookType:'xlsx',type:'array'})],{type:'application/octet-stream'}))};
const modal=(html,ok)=>{const d=document.createElement('div');d.style.cssText='position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:80;display:flex;align-items:center;justify-content:center;padding:1rem';
  d.innerHTML=`<div role="dialog" style="background:#fff;border-radius:1rem;padding:1.25rem;width:100%;max-width:30rem;max-height:90vh;overflow:auto">${html}<div style="display:flex;gap:.5rem;justify-content:flex-end;margin-top:1rem"><button type="button" class="ui-btn ui-btn-ghost" data-x>Vazgeç</button><button type="button" class="ui-btn ui-btn-primary" data-ok>Onayla</button></div></div>`;
  document.body.appendChild(d);d.querySelector('[data-x]').onclick=()=>d.remove();d.querySelector('[data-ok]').onclick=async()=>{await ok(d);d.remove()};return d};
const closeYear=()=>{if(A.hasUnsavedTables&&A.hasUnsavedTables()){A.toast('Önce kaydedilmemiş tablo değişikliklerini kaydedin.');return}
  const y=A.schoolYear(),ny=A.nextYear(y),n=total(snapshot());
  modal(`<h3 style="font-weight:700;margin-bottom:.5rem">${y} eğitim-öğretim yılını kapat</h3><p class="text-xs text-gray-600 mb-3">Tüm modüllerdeki ${n} kayıt bu yılın arşivine kopyalanır ve bilgisayarınıza yedek olarak indirilir.</p>
   <label class="text-xs font-semibold">Yeni eğitim-öğretim yılı</label><input id="arc-ny" value="${ny}" class="w-full border rounded-lg p-2 text-sm mb-3" style="border:1px solid #cbd5e1">
   <label class="text-xs" style="display:flex;gap:.5rem;align-items:flex-start"><input id="arc-clear" type="checkbox" checked style="margin-top:2px"><span><b>Yeni yıl için dönemsel kayıtları temizle.</b> Görev, izin, nöbet, aidat, servis, etkinlik, rehberlik, harcama ve benzeri kayıtlar başlangıç hâline döner. Öğretmen kadrosu, kurullar, belge arşivi, demirbaş, OAB kurulu ve temel veriler korunur. Arşivden her zaman geri yükleyebilirsiniz.</span></label>`,
   async d=>{const nyv=d.querySelector('#arc-ny').value.replace(/\s/g,'').replace('–','-');if(!/^\d{4}-\d{4}$/.test(nyv)){A.toast('Yıl 2027-2028 biçiminde yazılmalı.');throw 0}
    const data=snapshot(),e={id:'a'+Date.now(),year:y,closedAt:new Date().toISOString(),data,total:total(data),cleared:d.querySelector('#arc-clear').checked};
    arch().unshift(e);Store.save(KEY);
    dl(`arsiv-${slug(y)}.json`,new Blob([JSON.stringify(e)],{type:'application/json'}));
    if(e.cleared)for(const k of Object.keys(data))if(!KEEP.has(k)&&!KEEPRE.test(k))await Store.remove(k);
    Store.cache()['mni_base_data']={...A.baseData(),schoolYear:nyv,updatedAt:new Date().toISOString()};Store.save('mni_base_data');
    open=e.id;A.render();A.toast(`${y} yılı arşivlendi. Yeni yıl: ${nyv}.`)})};
A.mods.arsiv=()=>{
  const list=arch(),y=A.schoolYear(),n=total(snapshot());
  const cur=A.box('Bu dönem',`<div class="flex flex-wrap items-center justify-between gap-3"><div><p class="text-sm"><b>${y}</b> eğitim-öğretim yılı · ${n} kayıt</p><p class="text-xs text-gray-500">Yıl bittiğinde kapatın; kayıtlar arşive alınır, yeni yıl temiz başlar.</p></div><button type="button" class="ui-btn ui-btn-primary" data-arc="close"><i class="fas fa-box-archive"></i> Yılı kapat ve arşive gönder</button></div>`);
  const cards=list.length?list.map(e=>`<div class="flex flex-wrap items-center justify-between gap-3 py-3 border-t first:border-0"><div><p class="text-sm font-semibold">${esc(e.year)} Eğitim-Öğretim Yılı</p><p class="text-xs text-gray-500">${fmt(e.closedAt)} tarihinde arşivlendi · ${e.total} kayıt${e.cleared?'':' · veriler korundu'}</p></div><div class="flex flex-wrap gap-2"><button class="ui-btn ui-btn-ghost" data-arc="view" data-id="${e.id}">Görüntüle</button><button class="ui-btn ui-btn-ghost" data-arc="xlsx" data-id="${e.id}">Excel</button><button class="ui-btn ui-btn-ghost" data-arc="json" data-id="${e.id}">JSON</button><button class="ui-btn ui-btn-ghost" data-arc="restore" data-id="${e.id}">Geri yükle</button><button class="ui-btn ui-btn-ghost" data-arc="del" data-id="${e.id}"><i class="fas fa-trash"></i></button></div></div>`).join(''):'<p class="text-sm text-gray-500 text-center py-6">Henüz arşivlenmiş bir yıl yok.</p>';
  const e=list.find(x=>x.id===open);let view='';
  if(e){const g=byGroup(e.data),names=Object.keys(g);if(!names.includes(grpSel))grpSel=names[0]||'';
    view=`<div class="arc-view">${A.box(`${esc(e.year)} arşivi`,`<div class="flex flex-wrap gap-2 mb-4">${names.map(m=>`<button class="ui-btn ${m===grpSel?'ui-btn-primary':'ui-btn-ghost'}" data-arc="grp" data-g="${esc(m)}">${esc(m)}</button>`).join('')||'<span class="text-sm text-gray-500">Bu arşivde kayıt yok.</span>'}</div>${(g[grpSel]||[]).map(k=>(g[grpSel].length>1?`<h5 class="text-xs font-bold mb-1">${esc(k)}</h5>`:'')+tbl(k,e.data[k])).join('')}`)}</div>`}
  return UI.pageHeader('Arşiv','home',A.bar?A.bar():'')+cur+view+A.box('Arşivlenmiş yıllar',cards)};
document.addEventListener('click',async ev=>{const b=ev.target.closest('#view [data-arc]');if(!b)return;const a=b.dataset.arc,e=arch().find(x=>x.id===b.dataset.id);
  if(a==='close')closeYear();
  else if(a==='view'){open=open===e.id?null:e.id;grpSel='';A.render()}
  else if(a==='grp'){grpSel=b.dataset.g;A.render()}
  else if(a==='xlsx')exportXlsx(e);
  else if(a==='json')dl(`arsiv-${slug(e.year)}.json`,new Blob([JSON.stringify(e)],{type:'application/json'}));
  else if(a==='restore')modal(`<h3 style="font-weight:700;margin-bottom:.5rem">${esc(e.year)} arşivi geri yüklensin mi?</h3><p class="text-xs text-gray-600">Arşivdeki kayıtlar şu anki kayıtların yerine yazılır. Mevcut durumun güvenlik kopyası önce arşive eklenir.</p>`,async()=>{const data=snapshot(),s={id:'a'+Date.now(),year:A.schoolYear()+' (geri yükleme öncesi)',closedAt:new Date().toISOString(),data,total:total(data),cleared:false};arch().unshift(s);Store.save(KEY);await Store.restore(JSON.parse(JSON.stringify(e.data)));A.render();A.toast('Arşiv geri yüklendi.')});
  else if(a==='del')modal(`<h3 style="font-weight:700;margin-bottom:.5rem">${esc(e.year)} arşivi silinsin mi?</h3><p class="text-xs text-gray-600">Bu işlem geri alınamaz. Önce JSON/Excel olarak indirmenizi öneririz.</p>`,async()=>{const l=arch();l.splice(l.findIndex(x=>x.id===e.id),1);Store.save(KEY);if(open===e.id)open=null;A.render()})});
})();

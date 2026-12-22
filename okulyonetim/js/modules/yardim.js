/* İHTİYAÇLI ÖĞRENCİLER · YARDIM DAĞITIM TAKİBİ
   Diğer modüllerle aynı ortak tablo altyapısını kullanır: Satır Ekle, Toplu yapıştır (Excel / Word / E-Tablolar),
   Dosyadan aktar, Sütunlar, kaydetme çubuğu ve liste araması. Öğrenci adı gibi kişisel veriler içerir;
   veriler yalnızca bu cihazda saklanır ve JSON yedeğine dahil edilir. */
(()=>{
const A=App,C=A.C,esc=A.esc,F=A.fx;
const T='ihd',ROSTER='mni_aid_distribution_roster',AID='mni_student_support_aggregate',MIG='mni_aid_table_migrated',COLS_KEY='mni_table_columns';
const ST='bg-cyan-50 border-cyan-200 text-cyan-800';
const pad=n=>String(n).padStart(2,'0');
const today=()=>{const d=new Date();return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`};
const fmt=d=>d?new Date(d+'T00:00:00').toLocaleDateString('tr-TR'):'—';
const key=s=>String(s||'').trim().toLocaleLowerCase('tr-TR').replace(/\s+/g,' ');
let viewDate=today();

/* Sütun sırası, eski çizelgedeki sıra ile aynıdır (Ad, Sınıf, Beden, Ayakkabı); böylece Excel'den kopyalanan liste doğrudan oturur.
   Tarih en sonda durur ve boş bırakılırsa seçili dağıtım tarihi yazılır. */
A.defTable(T,[C('ad','ÖĞRENCİNİN ADI SOYADI'),C('sinif','SINIFI'),C('beden','BEDEN ÖLÇÜSÜ'),C('ayk','AYAKKABI NO','num'),C('acik','AÇIKLAMA'),C('tarih','DAĞITIM TARİHİ','date')],[]);
const rows=()=>A.rows(T);
const named=()=>rows().filter(r=>String(r[0]||'').trim());
const DATE_I=5;

/* ---- Eski çizelge verisini yeni tabloya taşı (bir kez) ---- */
const legacy=()=>{let d=Store.get(ROSTER,{entries:[],committee:{},columns:[],drafts:[]});
  if(!d||typeof d!=='object'||Array.isArray(d)){d={entries:[],committee:{},columns:[],drafts:[]};Store.cache()[ROSTER]=d}
  if(!Array.isArray(d.entries))d.entries=[];if(!d.committee||typeof d.committee!=='object')d.committee={};
  if(!Array.isArray(d.columns))d.columns=[];if(!Array.isArray(d.drafts))d.drafts=[];return d};
const migrate=()=>{
  const flag=Store.get(MIG,{});if(flag.done)return;
  const d=legacy(),cur=rows();
  const extras=d.columns.filter(c=>c&&typeof c.key==='string'&&String(c.label||'').trim()).slice(0,10);
  const items=[
    ...d.entries.filter(Boolean).map(e=>({date:e.date,v:{name:e.name,className:e.className,bodySize:e.bodySize,shoeSize:e.shoeSize,...(e.custom||{})}})),
    ...d.drafts.filter(Boolean).map(e=>({date:e.date,v:e.values||{}}))];
  if(items.length&&!cur.length){
    if(extras.length){const tc=Store.get(COLS_KEY,{}),list=(tc[T]??=[]);
      extras.forEach((c,i)=>list.push({k:'c'+Date.now().toString(36)+i,l:String(c.label).trim().slice(0,60)}));
      Store.save(COLS_KEY,{audit:false})}
    items.forEach(it=>{const v=it.v||{};
      cur.push([v.name||'',v.className||'',v.bodySize||'',v.shoeSize||'','',it.date||'',...extras.map(c=>v[c.key]||'')])});
    Store.save(T,{audit:false});
  }
  flag.done=true;Store.save(MIG,{audit:false});
};
const r0=A.render;
A.render=function(){
  /* Yalnızca bu sayfa açılırken (depolama yüklendikten sonra) taşı */
  if((location.hash.replace('#/','')||'home')==='ihtiyac'){try{migrate()}catch(err){console.error('Yardım çizelgesi taşınamadı',err)}}
  return r0.apply(this,arguments)};

/* Excel'den gelen 19.12.2026 biçimindeki tarihleri tarih kutusunun anladığı biçime çevir */
const normDates=()=>{let ch=false;
  rows().forEach(r=>{const v=String(r[DATE_I]??'').trim();if(!v||/^\d{4}-\d{2}-\d{2}$/.test(v))return;
    const m=v.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})$/);
    if(m){const y=m[3].length===2?'20'+m[3]:m[3];r[DATE_I]=`${y}-${pad(m[2])}-${pad(m[1])}`;ch=true}});
  if(ch)Store.save(T,{audit:false})};

/* Yeni / yapıştırılan satırlara seçili dağıtım tarihini yaz */
const add0=A.addDraftRow;
A.addDraftRow=function(id,d){return add0.call(this,id,id===T&&(!d||d[DATE_I]===undefined)?{...(d||{}),[DATE_I]:viewDate}:d)};

/* ---- İstatistikler ---- */
F.ih_ogr_n=()=>new Set(named().map(r=>key(r[0]))).size;
F.ih_sat_n=()=>named().length;
F.ih_sinif_n=()=>{const n=new Set(named().map(r=>key(r[1])).filter(Boolean)).size,t=Number(A.baseNumber?.('classesTotal')||0);return t?`${n} / ${t}`:n};
F.ih_gun_n=()=>new Set(named().map(r=>String(r[DATE_I]||'').trim()).filter(Boolean)).size;
F.ih_pct_n=()=>{const t=Number(A.baseNumber?.('studentsTotal')||0);if(!t)return '—';
  return '%'+Math.min(100,F.ih_ogr_n()/t*100).toLocaleString('tr-TR',{maximumFractionDigits:1})};

const countMap=getKey=>{const m=new Map();named().forEach(r=>{const k=String(getKey(r)||'').trim();if(k)m.set(k,(m.get(k)||0)+1)});return m};
const bars=(title,map)=>{
  const list=[...map.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'tr'));
  if(!list.length)return `<section class="aid-stat-card"><h4>${esc(title)}</h4><p class="aid-stat-empty">Henüz veri yok.</p></section>`;
  const max=Math.max(...list.map(x=>x[1]),1);
  return `<section class="aid-stat-card"><h4>${esc(title)}</h4><div class="aid-stat-bars">${list.map(([l,v])=>`<div class="aid-stat-row"><div class="aid-stat-label"><span>${esc(l)}</span><b>${v.toLocaleString('tr-TR')}</b></div><div class="aid-stat-track"><i style="width:${Math.max(4,v/max*100)}%"></i></div></div>`).join('')}</div></section>`};

/* ---- Sayfa ---- */
A.mods.ihtiyac=()=>{
  normDates();
  const cfg=A.cfg[T],day=viewDate,dayRows=named().filter(r=>String(r[DATE_I]||'').trim()===day);
  const com=legacy().committee,prev=Store.get(AID,[]).slice().sort((x,y)=>(y.date||'').localeCompare(x.date||''));
  const printCols=cfg.map((c,i)=>({c,i})).filter(x=>x.i!==DATE_I);
  const printRows=dayRows.length?dayRows.map((r,n)=>`<tr><td class="center">${n+1}</td>${printCols.map(x=>`<td>${esc(r[x.i]||'—')}</td>`).join('')}</tr>`).join(''):`<tr><td class="center" colspan="${printCols.length+1}">Seçilen tarih için kayıt bulunmuyor.</td></tr>`;
  const report=`<section class="aid-print-report"><header class="print-title"><h1>YARDIM DAĞITIM ÇİZELGESİ</h1><p>Tarih: <strong>${esc(fmt(day))}</strong></p></header><section class="print-section"><h2>Yardım yapılacak öğrenciler</h2><table class="print-roster"><thead><tr><th>Sıra</th>${printCols.map(x=>`<th>${esc(x.c.l)}</th>`).join('')}</tr></thead><tbody>${printRows}</tbody></table></section><section class="print-section"><h2>OKUL SOSYAL YARDIM KOMİSYONU</h2><table class="print-committee"><thead><tr><th>Görev</th><th>Ad Soyad</th><th>İmza</th></tr></thead><tbody>${[['Okul Müdürü',com.principal],['Müdür Yardımcısı',com.vicePrincipal],['Öğretmen',com.teacher],['Okul Aile Birliği Başkanı',com.ptaPresident]].map(([role,name])=>`<tr><td>${esc(role)}</td><td>${esc(name||'—')}</td><td class="signature-cell"></td></tr>`).join('')}</tbody></table></section></section>`;
  const baseMissing=!Number(A.baseNumber?.('studentsTotal')||0)||!Number(A.baseNumber?.('classesTotal')||0);
  const extraCols=cfg.map((c,i)=>({c,i})).filter(x=>x.c.custom);
  return A.head('Öğrenci Sosyal Destek – Yardım Dağıtım Takibi','ihtiyac')
  +`<div class="bg-amber-50 border border-amber-200 rounded-xl p-3 mb-4 text-xs text-amber-900"><i class="fas fa-lock mr-1"></i>Bu çizelge öğrenci adı-soyadı gibi kişisel veriler içerir. Veriler bu cihazın tarayıcısında saklanır ve JSON yedeğine dâhil edilir. Yalnızca yetkili kişilerce erişilen güvenli cihazlarda kullanın; yedeği de güvenli saklayın.</div>`
  +`<div class="ui-stats">${A.stat('Farklı öğrenci','ih_ogr_n',ST)+A.stat('Dağıtım satırı','ih_sat_n','bg-emerald-50 border-emerald-200 text-emerald-800')+A.stat('Sınıf sayısı','ih_sinif_n','bg-amber-50 border-amber-200 text-amber-800')+A.stat('Dağıtım günü','ih_gun_n','bg-violet-50 border-violet-200 text-violet-800')+A.stat('Okul erişim oranı','ih_pct_n','bg-rose-50 border-rose-200 text-rose-800')}</div>`
  +(baseMissing?`<p class="aid-base-hint"><i class="fas fa-info-circle"></i> Okul toplam öğrenci ve sınıf/şube sayılarını <a href="#/temel-veriler">TEMEL VERİLER</a> sayfasından kaydedin; erişim oranı ve sınıf karşılaştırması otomatik hesaplanır.</p>`:'')
  +A.box('Yardım Dağıtım Çizelgesi',
    `<div class="ih-bar"><label class="aid-date-field">Dağıtım tarihi<input id="aid-roster-date" type="date" value="${esc(day)}"></label><p><b>Tek tek ekleme:</b> “Satır Ekle”. <b>Toplu ekleme:</b> Excel / Word / E-Tablolar’dan kopyalayıp “Toplu yapıştır”a ya da doğrudan bir hücreye <kbd>Ctrl</kbd>+<kbd>V</kbd> ile yapıştırın. Sütun sırası: <i>Adı Soyadı · Sınıf · Beden · Ayakkabı No · Açıklama</i> (sıra numarası olmadan). Tarihi boş satırlara soldaki dağıtım tarihi yazılır. Değişiklikler <b>Kaydet</b>’e basınca uygulanır.</p></div>`+A.tbl(T,'bg-sky-100'))
  +A.box('Dağılımlar',`<div class="aid-stat-grid">${bars('Sınıflara göre',countMap(r=>r[1]))}${bars('Beden ölçülerine göre',countMap(r=>r[2]))}${bars('Ayakkabı numarasına göre',countMap(r=>r[3]))}${extraCols.map(x=>bars(`${x.c.l} dağılımı`,countMap(r=>r[x.i]))).join('')}</div>`)
  +A.box('Okul Sosyal Yardım Komisyonu',`<form id="aid-committee-form" class="aid-committee-form"><label>Okul Müdürü<input name="principal" maxlength="100" value="${esc(com.principal||'')}" placeholder="Ad Soyad"></label><label>Müdür Yardımcısı<input name="vicePrincipal" maxlength="100" value="${esc(com.vicePrincipal||'')}" placeholder="Ad Soyad"></label><label>Öğretmen<input name="teacher" maxlength="100" value="${esc(com.teacher||'')}" placeholder="Ad Soyad"></label><label>Okul Aile Birliği Başkanı<input name="ptaPresident" maxlength="100" value="${esc(com.ptaPresident||'')}" placeholder="Ad Soyad"></label><div class="aid-committee-actions"><button type="submit" class="tb tb-s"><i class="fas fa-save"></i> Komisyon isimlerini kaydet</button><button type="button" class="tb tb-m" data-aid-print><i class="fas fa-print"></i> İmzalı çizelgeyi yazdır (${esc(fmt(day))} · ${dayRows.length} öğrenci)</button></div></form><p class="text-[11px] text-gray-500 mt-3">İmzalı çizelge, yukarıda seçili dağıtım tarihindeki öğrencileri ve komisyon imza alanını içerir. Üstteki “PDF Yazdır” düğmesi de aynı çizelgeyi basar.</p>`)
  +(prev.length?A.box(`Önceden kaydedilmiş toplu destek kayıtları (${prev.length})`,`<div class="overflow-x-auto"><table class="w-full text-xs border-collapse"><thead><tr class="bg-sky-50"><th class="border p-2">Tarih</th><th class="border p-2">Grup</th><th class="border p-2">Destek</th><th class="border p-2">Adet</th><th class="border p-2">Durum</th><th class="border p-2">Sil</th></tr></thead><tbody>${prev.map(x=>`<tr><td class="border p-2">${esc(fmt(x.date))}</td><td class="border p-2">${esc(x.group)}</td><td class="border p-2">${esc(x.kind)}${x.source?`<small class="block text-gray-400">${esc(x.source)}</small>`:''}</td><td class="border p-2 text-center">${Number(x.count)||0}</td><td class="border p-2">${esc(x.status)}</td><td class="border p-2 text-center"><button class="text-rose-500" data-aid-del="${esc(x.id)}" aria-label="Kaydı sil"><i class="fas fa-trash"></i></button></td></tr>`).join('')}</tbody></table></div>`):'')
  +report;
};

/* ---- Olaylar ---- */
document.addEventListener('submit',e=>{
  if(e.target.id!=='aid-committee-form')return;e.preventDefault();
  const f=new FormData(e.target),d=legacy(),v=n=>String(f.get(n)||'').trim();
  d.committee={principal:v('principal'),vicePrincipal:v('vicePrincipal'),teacher:v('teacher'),ptaPresident:v('ptaPresident')};
  Store.save(ROSTER);A.render();A.toast('Komisyon isimleri kaydedildi')});
document.addEventListener('change',e=>{
  if(e.target.id!=='aid-roster-date')return;
  if(A.hasUnsavedTables()&&!confirm('Kaydedilmemiş tablo değişiklikleri var. Tarihi değiştirirseniz kaybolur. Devam edilsin mi?')){e.target.value=viewDate;return}
  viewDate=e.target.value||today();A.render()});
document.addEventListener('click',e=>{
  if(!e.target.closest('[data-aid-print]'))return;
  if(A.hasUnsavedTables()){A.toast('Yazdırmadan önce tablodaki değişiklikleri Kaydet’e basarak kaydedin.');return}
  window.print()});
})();

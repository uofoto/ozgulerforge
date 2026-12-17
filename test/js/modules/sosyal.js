(()=>{const A=App,C=A.C,P=A.P,F=A.fx;
/* SOSYAL YARDIMLAR: okulun velilere yönelik yardımları (Ramazan kolisi, kırtasiye, giyim…).
   Açılış: yardım kartları (ilerleme çubuğuyla). Karta tıklayınca o yardımın aile listesi ve teslim takibi. */
const TUR={'Gıda':['shopping-basket','#f59e0b'],'Giyim':['tshirt','#8b5cf6'],'Kırtasiye':['pencil-ruler','#0ea5e9'],'Yakacak':['fire','#ef4444'],'Nakdi':['coins','#10b981'],'Diğer':['gift','#ec4899']};
const TT=Object.keys(TUR),DURUM=['Bekliyor','Teslim edildi','Teslim edilemedi'];
const SUG=[['Ramazan Kolisi','Gıda'],['Kurban Bayramı Yardımı','Gıda'],['Bayram Harçlığı','Nakdi'],['Kırtasiye Yardımı','Kırtasiye'],['Mont ve Ayakkabı Yardımı','Giyim'],['Kış Yakacak Yardımı','Yakacak'],['Okul Çantası Seti','Kırtasiye'],['Yemek Bedeli Desteği','Nakdi']];
A.defTable('syk',[C('ad','YARDIM ADI'),C('tur','TÜR'),C('tarih','TARİH'),C('kaynak','KAYNAK / DESTEKÇİ'),C('tutar','TOPLAM TUTAR (TL)','money',1),C('not','NOT'),C('kod','KOD')],[]);
const SC=()=>[C('ad','ÖĞRENCİ ADI SOYADI'),C('sinif','SINIFI'),C('veli','VELİ ADI SOYADI'),C('tel','VELİ TELEFON'),A.ddO(C('durum','DURUM'),DURUM),C('tarih','TESLİM TARİHİ'),A.ddTa(C('not','NOT'))];
const ensure=id=>{const k='syl_'+id;if(!A.cfg[k])A.defTable(k,SC(),Array.from({length:10},()=>Array(7).fill('')));return k};
const esc=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const fmt=d=>/^\d{4}-\d\d-\d\d$/.test(d||'')?d.split('-').reverse().join('.'):(d||'');
const today=()=>new Date().toLocaleDateString('tr-TR');
const camps=()=>A.rows('syk'),byId=id=>camps().find(r=>r[6]===id);
const rec=id=>A.rows(ensure(id)).filter(r=>String(r[0]||'').trim());
const done=id=>rec(id).filter(r=>r[4]==='Teslim edildi').length;
let sel=null;
F.sy_n=()=>camps().length;
F.sy_aile_n=()=>new Set(camps().flatMap(c=>rec(c[6]).map(r=>String(r[0]).trim().toLocaleLowerCase('tr')))).size;
F.sy_teslim_n=()=>camps().reduce((a,c)=>a+done(c[6]),0);
F.sy_tutar=()=>camps().reduce((a,c)=>a+P(c[4]),0);
F.sd_n=()=>sel?rec(sel).length:0;F.sd_ok_n=()=>sel?done(sel):0;F.sd_bek_n=()=>F.sd_n()-F.sd_ok_n();
F.sd_tutar=()=>{const c=byId(sel);return c?P(c[4]):0};
F.sd_aile=()=>F.sd_n()?F.sd_tutar()/F.sd_n():0;
const ST='bg-sky-50 border-sky-200 text-sky-800';
const grid=(x,c)=>`<div class="grid grid-cols-2 md:grid-cols-${c||4} gap-4 mb-6 max-w-5xl">${x}</div>`;

const card=r=>{const[ad,tur,tarih,kay,tutar,,id]=r,t=TUR[tur]||TUR['Diğer'],n=rec(id).length,d=done(id),pc=n?Math.round(d*100/n):0;
 return `<div class="sy-card" data-sy="${id}" role="link" tabindex="0" style="--c:${t[1]}"><div class="sy-top"><span class="sy-ic"><i class="fas fa-${t[0]}"></i></span><div class="sy-ti"><b>${esc(ad)}</b><small>${esc(tur)}${tarih?' · '+esc(fmt(tarih)):''}</small></div><div class="sy-act"><button type="button" data-sy-ed="${id}" title="Düzenle"><i class="fas fa-pen"></i></button><button type="button" data-sy-del="${id}" title="Sil"><i class="fas fa-trash-alt"></i></button></div></div>${kay?`<p class="sy-k"><i class="fas fa-hands-helping"></i> ${esc(kay)}</p>`:''}<div class="sy-bar"><span style="width:${pc}%"></span></div><div class="sy-st"><span><b>${d}</b> / ${n} aile teslim aldı</span><span>%${pc}</span></div><div class="sy-ft"><span>${P(tutar)?A.TR(P(tutar)):'Tutar girilmedi'}</span><span class="sy-go">Listeyi aç <i class="fas fa-chevron-right"></i></span></div></div>`};

A.mods.sosyal=()=>A.head('Sosyal Yardımlar','syk')
 +grid(A.stat('Yardım Sayısı','sy_n',ST)+A.stat('Yardım Alan Aile','sy_aile_n',ST)+A.stat('Teslim Edilen Paket','sy_teslim_n','bg-emerald-50 border-emerald-200 text-emerald-800')+A.stat('Toplam Yardım Tutarı','sy_tutar','bg-amber-50 border-amber-200 text-amber-800'))
 +A.box('Yardım Kampanyaları',`<p class="sy-ch-l">Hızlı başlat:</p><div class="sy-ch">${SUG.map((s,i)=>`<button type="button" class="sy-chip" data-sy-new="${i}">${esc(s[0])}</button>`).join('')}</div><div class="sy-grid">${camps().map(card).join('')}<button type="button" class="sy-card sy-add" data-sy-new="-1"><i class="fas fa-plus-circle"></i><span>Yeni yardım ekle</span></button></div><button data-add="syk" hidden></button>`);

const mark=()=>setTimeout(()=>document.querySelectorAll('#view select[data-t^="syl_"][data-c="4"]').forEach(s=>s.dataset.st=s.value),0);
A.mods.sosyaldetay=()=>{const c=byId(sel);
 if(!c)return `<div class="hd mb-6"><a href="#/sosyal" class="text-xs text-sky-600 hover:underline"><i class="fas fa-arrow-left mr-1"></i>Geri</a><h3 class="text-xl font-bold text-slate-800">Sosyal Yardımlar</h3></div><p class="text-sm text-slate-500">Önce <a class="text-sky-600 underline" href="#/sosyal">yardım listesinden</a> bir yardım seçin.</p>`;
 const k=ensure(sel),t=TUR[c[1]]||TUR['Diğer'];A.ddFit();mark();
 return `<div class="hd flex items-center justify-between mb-6"><div><a href="#/sosyal" class="text-xs text-sky-600 hover:underline"><i class="fas fa-arrow-left mr-1"></i>Geri</a><h3 class="text-xl font-bold text-slate-800"><i class="fas fa-${t[0]} mr-2" style="color:${t[1]}"></i>${esc(c[0])}</h3><p class="text-xs text-slate-500 mt-1">${esc(c[1])}${c[2]?' · '+esc(fmt(c[2])):''}${c[3]?' · '+esc(c[3]):''}</p></div>${A.bar?A.bar():''}</div>`
 +grid(A.stat('Listedeki Aile','sd_n',ST)+A.stat('Teslim Edilen','sd_ok_n','bg-emerald-50 border-emerald-200 text-emerald-800')+A.stat('Bekleyen','sd_bek_n','bg-amber-50 border-amber-200 text-amber-800')+A.stat('Aile Başına Ortalama','sd_aile',ST))
 +A.box('Aile Listesi ve Teslim Takibi',`<div class="flex justify-end mb-2"><button type="button" data-table-import="${k}" class="table-import-btn"><i class="fas fa-file-import"></i> Word / Excel tablosu aktar</button></div>`+A.ddT(k,'bg-slate-200')+A.ddAdd(k)+` <button type="button" data-sy-ih="1" class="mt-2 ml-2 text-xs bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 rounded-lg"><i class="fas fa-user-plus mr-1"></i>İhtiyaçlı öğrenci listesinden ekle</button><p class="text-[11px] text-slate-400 mt-2">Durumu "Teslim edildi" yaptığınızda teslim tarihi bugünün tarihiyle otomatik dolar.</p>`)};

/* --- yardım ekle / düzenle penceresi --- */
function form(id,pre){const c=id?byId(id):null,v=c||[pre?pre[0]:'',pre?pre[1]:'Gıda','','','','',''];
 let d=document.getElementById('sydlg');if(!d){d=document.createElement('div');d.id='sydlg';d.className='imp-ov';document.body.appendChild(d)}
 d.dataset.id=id||'';
 d.innerHTML=`<div class="imp-box" style="max-width:520px"><div class="imp-hd"><b>${c?'Yardımı düzenle':'Yeni yardım ekle'}</b></div><div class="imp-bd sy-form">
 <label>Yardım adı<input id="sy-ad" list="sy-dl" value="${esc(v[0])}" placeholder="Örn: Ramazan Kolisi" autocomplete="off"><datalist id="sy-dl">${SUG.map(s=>`<option value="${esc(s[0])}">`).join('')}</datalist></label>
 <label>Tür<select id="sy-tur">${TT.map(x=>`<option${x===v[1]?' selected':''}>${x}</option>`).join('')}</select></label>
 <label>Tarih<input id="sy-tarih" type="date" value="${/^\d{4}-/.test(v[2])?v[2]:''}"></label>
 <label>Kaynak / destekçi<input id="sy-kay" value="${esc(v[3])}" placeholder="Okul Aile Birliği, hayırsever, İlçe MEM…" autocomplete="off"></label>
 <label>Toplam tutar (TL)<input id="sy-tutar" inputmode="decimal" value="${esc(v[4])}" placeholder="0,00" autocomplete="off"></label>
 <label>Not<textarea id="sy-not" rows="2">${esc(v[5])}</textarea></label></div>
 <div class="imp-ft"><button type="button" class="imp-no" data-sy-x="1">Vazgeç</button><button type="button" class="imp-ok" data-sy-save="1">Kaydet</button></div></div>`;
 setTimeout(()=>{const e=document.getElementById('sy-ad');e&&e.focus()},30)}
const closeForm=()=>{const d=document.getElementById('sydlg');d&&d.remove()};
const keep=f=>{const v=document.getElementById('view'),y=v.scrollTop;f();v.scrollTop=y};
const go=id=>{sel=id;location.hash='#/sosyaldetay'};

document.addEventListener('click',e=>{
 const T=e.target.closest.bind(e.target);let b;
 if(b=T('[data-sy-ed]')){e.stopPropagation();form(b.dataset.syEd);return}
 if(b=T('[data-sy-del]')){e.stopPropagation();const c=byId(b.dataset.syDel);if(c&&confirm(`"${c[0]}" yardımı ve aile listesi silinsin mi?`)){const k=ensure(c[6]);A.rows(k).length=0;Store.save(k);camps().splice(camps().indexOf(c),1);Store.save('syk');keep(A.render)}return}
 if(b=T('[data-sy-new]')){const i=+b.dataset.syNew;form(null,i>=0?SUG[i]:null);return}
 if(T('[data-sy-x]')){closeForm();return}
 if(T('[data-sy-save]')){const g=x=>document.getElementById(x).value.trim(),ad=g('sy-ad');if(!ad){A.toast('Yardım adı girin');return}
  const id=document.getElementById('sydlg').dataset.id,tut=g('sy-tutar'),row=[ad,g('sy-tur'),g('sy-tarih'),g('sy-kay'),tut?A.M(tut):'',g('sy-not')];
  if(id){const c=byId(id);row.push(id);camps()[camps().indexOf(c)]=row}else{const n='y'+Date.now().toString(36);row.push(n);ensure(n);camps().push(row)}
  Store.save('syk');closeForm();keep(A.render);A.toast('Yardım kaydedildi');return}
 if(T('[data-sy-ih]')){const k=ensure(sel),R=A.rows(k);if(!A.cfg.ihy){A.toast('İhtiyaçlı öğrenci listesi bulunamadı');return}
  const have=new Set(R.map(r=>String(r[0]||'').trim().toLocaleLowerCase('tr')).filter(Boolean));
  const add=A.rows('ihy').filter(r=>String(r[0]||'').trim()&&!have.has(String(r[0]).trim().toLocaleLowerCase('tr')));
  if(!add.length){A.toast('Eklenecek yeni öğrenci yok');return}
  for(let i=R.length-1;i>=0;i--)if(R[i].every(x=>!String(x||'').trim()))R.splice(i,1);
  add.forEach(r=>R.push([r[0],r[1]||'','','','Bekliyor','','']));Store.save(k);keep(A.render);A.toast(add.length+' öğrenci eklendi');return}
 if(b=T('[data-sy]')){go(b.dataset.sy)}
});
document.addEventListener('keydown',e=>{if(e.key!=='Enter')return;const b=e.target.closest&&e.target.closest('[data-sy]');if(b&&e.target===b)go(b.dataset.sy)});
 document.addEventListener('change',e=>{const s=e.target;if(!s.dataset||!/^syl_/.test(s.dataset.t||'')||s.dataset.c!=='4')return;
 s.dataset.st=s.value;const R=A.rows(s.dataset.t)[+s.dataset.r];
 if(s.value==='Teslim edildi'&&!String(R?.[5]||'').trim()){const i=s.closest('tr')?.querySelector('input[data-c="5"]');if(i)i.value=today()}
 A.syncTableSave(s.closest('[data-table-block]'));A.upd()});
})();

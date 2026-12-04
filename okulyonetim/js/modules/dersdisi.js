(()=>{const A=App,C=A.C,P=A.P;
/* DERS DIŞI EĞİTİM (İYEP / Egzersiz / Destek Eğitimi) + PROJELER
   Mantık: önce "kim, hangi eğitimi, ne zaman veriyor" (Görevlendirmeler), sonra "ayda kaç saat girdi" (Aylık Ek Ders Takibi). Her tabloda NOT sütunu var. */
const TUR=['İYEP','Egzersiz','Destek Eğitimi','Diğer'];
const AYLAR=['Eylül','Ekim','Kasım','Aralık','Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos'];
const DURUM=['Planlandı','Devam ediyor','Tamamlandı','Ertelendi','İptal'];
const o=(c,list)=>Object.assign(c,{o:list}),ta=c=>Object.assign(c,{ta:1});
const blank=(n,k)=>Array.from({length:n},()=>Array(k).fill(''));
A.defTable('ddg',[C('ogr','ÖĞRETMEN ADI SOYADI'),o(C('tur','EĞİTİM TÜRÜ'),TUR),C('grup','SINIF / GRUP'),C('gun','HANGİ GÜNLERDE'),C('saat','BAŞLAMA-BİTİŞ (Saat)'),C('hs','HAFTALIK SAAT','num',1),C('bas','BAŞLAMA TARİHİ'),C('bit','SONLANDIRMA TARİHİ'),ta(C('not','NOT'))],blank(6,9));
A.defTable('ddt',[o(C('ay','AY'),AYLAR),C('ogr','ÖĞRETMEN ADI SOYADI'),C('destek','DESTEK (Saat)','num',1),C('iyep','İYEP (Saat)','num',1),C('egz','EGZERSİZ (Saat)','num',1),C('top','TOPLAM (Saat)','num',1),ta(C('not','NOT'))],[]);
A.defTable('prj',[C('ad','PROJE ADI'),C('sor','SORUMLU ÖĞRETMEN / BİRİM'),C('hedef','HEDEF KİTLE'),C('bas','BAŞLAMA'),C('bit','BİTİŞ'),o(C('durum','DURUM'),DURUM),ta(C('not','NOT'))],blank(5,7));
const esc=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const r2=v=>Math.round(v*100)/100;
let fAy='';                                  /* aylık takip filtresi ('' = tümü) */
const T=(id,th,idx,foot)=>{const h=A.cfg[id],R=A.rows(id);idx=idx||R.map((_,i)=>i);
 const cell=(x,ci,ri)=>{const v=R[ri][ci],at=`data-t="${id}" data-r="${ri}" data-c="${ci}" data-m="${x.t}"`;
  if(x.o)return `<select ${at} class="dd-in"><option value=""></option>${x.o.map(s=>`<option${s===v?' selected':''}>${esc(s)}</option>`).join('')}</select>`;
  if(x.ta)return `<textarea ${at} rows="1" class="dd-in dd-ta">${esc(v)}</textarea>`;
  return `<input ${at} value="${esc(v)}" ${x.t==='num'?'inputmode="decimal"':''} class="dd-in ${x.t==='num'?'text-right':''}">`};
 let s=`<div class="overflow-x-auto dd-wrap"><table class="rt w-full text-xs border-collapse"><thead><tr class="${th}"><th class="border p-2 w-10">S.NO</th>${h.map(x=>`<th class="border p-2">${x.l}</th>`).join('')}<th class="border p-2 w-8"></th></tr></thead><tbody>`;
 idx.forEach((ri,n)=>{s+=`<tr><td class="sn border p-1 text-center font-semibold" data-label="S.NO">${n+1}</td>${h.map((x,ci)=>`<td class="border p-0" data-label="${x.l}">${cell(x,ci,ri)}</td>`).join('')}<td class="dl border text-center"><button type="button" data-del="${id}:${ri}" class="text-rose-400 hover:text-rose-600"><i class="fas fa-times"></i></button></td></tr>`});
 s+=`</tbody>${foot?`<tfoot><tr class="bg-amber-100 font-bold"><td class="border p-2 text-right">TOPLAM</td>${h.map(x=>`<td class="border p-2 text-right" data-label="${x.l}" ${x.s?`data-f="${foot(x)}"`:''}></td>`).join('')}<td class="border"></td></tr></tfoot>`:''}</table></div>`;
 return s};
const addBtn=(id,extra)=>`<button type="button" ${extra||`data-add="${id}"`} class="mt-2 text-xs bg-sky-500 hover:bg-sky-600 text-white px-3 py-1.5 rounded-lg"><i class="fas fa-plus mr-1"></i>Satır Ekle</button>`;
const fit=e=>{e.style.height='auto';e.style.height=e.scrollHeight+'px'};
const fitAll=()=>setTimeout(()=>document.querySelectorAll('#view .dd-ta').forEach(fit),0);

A.ddT=T;A.ddAdd=addBtn;A.ddFit=fitAll;A.ddO=o;A.ddTa=ta;
/* --- sayaçlar --- */
const turSaat=t=>A.rows('ddg').reduce((a,r)=>a+(r[1]===t?P(r[5]):0),0);
const F=A.fx;
F.dd_ogr_n=()=>new Set(A.rows('ddg').map(r=>String(r[0]||'').trim().toLocaleLowerCase('tr')).filter(Boolean)).size;
F.dd_iyep_n=()=>r2(turSaat('İYEP'));F.dd_egz_n=()=>r2(turSaat('Egzersiz'));F.dd_destek_n=()=>r2(turSaat('Destek Eğitimi'));
const inF=r=>!fAy||r[0]===fAy;
[['destek',2],['iyep',3],['egz',4],['top',5]].forEach(([k,i])=>F['ddt_'+k+'_n']=()=>r2(A.rows('ddt').filter(inF).reduce((a,r)=>a+P(r[i]),0)));
F.pr_n=()=>A.rows('prj').filter(r=>String(r[0]||'').trim()).length;
F.pr_dev_n=()=>A.rows('prj').filter(r=>String(r[0]||'').trim()&&r[5]==='Devam ediyor').length;
F.pr_bit_n=()=>A.rows('prj').filter(r=>String(r[0]||'').trim()&&r[5]==='Tamamlandı').length;
const ST='bg-cyan-50 border-cyan-200 text-cyan-800';
const grid=x=>`<div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6 max-w-4xl">${x}</div>`;

A.mods.dersdisi=()=>{fitAll();
 const idx=A.rows('ddt').map((_,i)=>i).filter(i=>inF(A.rows('ddt')[i]));
 return A.head('Ders Dışı Eğitim (İYEP - Egzersiz - Destek Eğitim)','ddg')
 +grid(A.stat('Görevli Öğretmen','dd_ogr_n',ST)+A.stat('İYEP (haftalık saat)','dd_iyep_n',ST)+A.stat('Egzersiz (haftalık saat)','dd_egz_n',ST)+A.stat('Destek Eğitimi (haftalık saat)','dd_destek_n',ST))
 +A.box('1) Görevlendirmeler: kim, hangi eğitimi veriyor?',T('ddg','bg-sky-100')+addBtn('ddg')+'<p class="text-[11px] text-gray-400 mt-2">Bir öğretmen birden fazla eğitim veriyorsa her eğitim için ayrı satır açın.</p>')
 +A.box('2) Aylık Ek Ders Takibi',`<div class="dd-flt"><label>Ay: <select id="dd-ay"><option value="">Tümü</option>${AYLAR.map(a=>`<option${a===fAy?' selected':''}>${a}</option>`).join('')}</select></label></div>`
  +T('ddt','bg-yellow-200',idx,x=>'ddt_'+x.k+'_n')+addBtn('ddt','data-dadd="1"')+`<button data-add="ddt" hidden></button>`)};
A.mods.projeler=()=>{fitAll();return A.head('Projeler','prj')
 +grid(A.stat('Toplam Proje','pr_n',ST)+A.stat('Devam Eden','pr_dev_n',ST)+A.stat('Tamamlanan','pr_bit_n',ST))
 +A.box('Proje Listesi',T('prj','bg-violet-100')+addBtn('prj'))};

/* --- etkileşim --- */
const topla=r=>{r[5]=String(r2(P(r[2])+P(r[3])+P(r[4]))).replace('.',',');if(r[5]==='0')r[5]=''};
document.addEventListener('input',e=>{const d=e.target.dataset||{};
 if(e.target.classList&&e.target.classList.contains('dd-ta'))fit(e.target);
 if(d.t==='ddt'&&[2,3,4].includes(+d.c)){const r=A.rows('ddt')[+d.r];topla(r);Store.save('ddt');
  const tr=e.target.closest('tr'),i=tr&&tr.querySelectorAll('input[data-c="5"]')[0];if(i)i.value=r[5];A.upd()}});
document.addEventListener('change',e=>{if(e.target.id==='dd-ay'){fAy=e.target.value;const v=document.getElementById('view'),y=v.scrollTop;A.render();v.scrollTop=y}});
document.addEventListener('click',e=>{if(!e.target.closest('[data-dadd]'))return;
 const v=document.getElementById('view'),y=v.scrollTop,r=Array(7).fill('');r[0]=fAy;A.rows('ddt').push(r);Store.save('ddt');A.render();v.scrollTop=y;
 const n=v.querySelectorAll('select[data-t="ddt"]');const l=n[n.length-1];if(l&&l.closest('tr')){const i=l.closest('tr').querySelector('input[data-c="1"]');i&&i.focus()}});
window.addEventListener('hashchange',()=>{fAy=''});
})();

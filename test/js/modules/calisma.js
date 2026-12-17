/* İdarecilerin Yıllık Çalışma Programı (İDARE YILLIK ÇALIŞMA PLANI)
   Veri tek düz tabloda tutulur: [AY, İŞ GÜNÜ, BÖLÜM, MADDE] → yedek, Excel, PDF, WhatsApp paylaşımı otomatik çalışır.
   Ay ekleme/silme, madde ekleme/silme ve Excel dosyasından içe aktarma desteklenir. */
(()=>{
const A=App,C=A.C,ID='cal';
const MONTHS=['EYLÜL','EKİM','KASIM','ARALIK','OCAK','ŞUBAT','MART','NİSAN','MAYIS','HAZİRAN','TEMMUZ','AĞUSTOS'];
const SEC=['KUTLANACAK GÜN VE HAFTALAR','YÖNETİM ÇALIŞMALARI','EĞİTİM ÖĞRETİM ÇALIŞMALARI'];
const up=s=>String(s==null?'':s).trim().toLocaleUpperCase('tr');
const esc=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const ord=m=>{const i=MONTHS.indexOf(m);return i<0?99:i};

/* --- EYLÜL (tablodaki görünen bölüm) --- */
const EYLUL={
 gun:16,
 k:['9 Eylül Okulların Başlaması','16-22 Eylül İlköğretim Haftası','19 Eylül Gaziler Günü','23-27 Eylül 15 Temmuz Demokrasi ve Milli Birlik Günü'],
 y:['Öğrenci kayıtlarının takip ve kontrolü','Okulun temizlik işlerinin yapılarak sınıfların hazır duruma getirilmesi,','Ders araç- gereçlerinin kontrol edilip eksikliklerinin giderilmesi,','Okul bahçesi düzenleme çalışmaları','2 Eylül Öğretmenlerin göreve başlaması ve 2-6 Eylül mesleki çalışmalar.','Zümre öğretmenler kurulu toplantıları','Nöbet çizelgesinin hazırlanması ve öğretmenlere tebliğ edilmesi,'],
 e:['Anasınıfı ve 1. Sınıflara başlayacak olan öğrencilerin uyum eğitimleri,','Ders kitaplarının öğrencilere dağıtılması,','Ders ve yoklama defterlerinin temin edilmesi,','İlköğretim Haftası kutlamasının yapılması,','Öğrenci Kulüplerinin oluşturulup kulüplere öğrenci seçilmesi,','Yıllık Planların hazırlanması ve imzaya sunulması,','Okul brifing dosyasının güncellenmesi']
};
const SEED=[];
[['k',0],['y',1],['e',2]].forEach(([k,s])=>EYLUL[k].forEach(t=>SEED.push(['EYLÜL',EYLUL.gun,SEC[s],t])));

A.defTable(ID,[C('ay','AY'),C('gun','İŞ GÜNÜ','num'),C('bolum','BÖLÜM'),C('madde','ÇALIŞMA / GÜN VE HAFTA')],SEED);
const rows=()=>A.rows(ID);
const fit=(el)=>{el.style.height='auto';el.style.height=el.scrollHeight+'px'};
const fitAll=()=>setTimeout(()=>document.querySelectorAll('#view .cl-ta').forEach(fit),0);

const sec=(ay,s)=>{
 const R=rows(),items=[];R.forEach((r,i)=>{if(r[0]===ay&&r[2]===SEC[s])items.push(i)});
 return `<div class="cl-sec cl-s${s}"><div class="cl-sh">${SEC[s]}</div>${items.map((i,n)=>`<div class="cl-it"><span class="cl-no">${n+1}-</span><textarea data-t="${ID}" data-r="${i}" data-c="3" rows="1" class="cl-ta">${esc(R[i][3])}</textarea><button type="button" data-del="${ID}:${i}" class="cl-x" title="Sil"><i class="fas fa-times"></i></button></div>`).join('')}<button type="button" class="cl-add" data-cadd="${ay}|${s}"><i class="fas fa-plus mr-1"></i>Madde ekle</button></div>`};

const card=ay=>{
 const first=rows().find(r=>r[0]===ay),gun=first?first[1]:'';
 return `<section class="cl-card"><div class="cl-hd"><div class="cl-ay">${ay}</div><label class="cl-g">İŞ GÜNÜ <input data-gun="${esc(ay)}" value="${esc(gun)}" inputmode="numeric"></label><button type="button" class="cl-dm" data-cdelm="${esc(ay)}" title="Ayı sil"><i class="fas fa-trash-alt"></i></button></div>${sec(ay,0)}<div class="cl-two">${sec(ay,1)}${sec(ay,2)}</div></section>`};

A.mods.calisma=()=>{
 const used=[...new Set(rows().map(r=>r[0]))].sort((a,b)=>ord(a)-ord(b));
 const free=MONTHS.filter(m=>!used.includes(m));
 fitAll();
 return A.head('İdarecilerin Yıllık Çalışma Programı','cal')
 +`<div class="cl-title">İDARİ ÇALIŞMA PROGRAMI</div>`
 +`<div class="cl-tools"><label class="cl-btn"><i class="fas fa-file-import mr-1"></i>Excel'den içe aktar<input id="calimp" type="file" accept=".xlsx,.xls,.csv,.docx,.pdf,.png,.jpg,.jpeg,.webp" class="hidden"></label>`
 +(free.length?`<span class="cl-nm"><select id="cal-newm">${free.map(m=>`<option>${m}</option>`).join('')}</select><button type="button" class="cl-btn" data-cmadd="1"><i class="fas fa-plus mr-1"></i>Ay ekle</button></span>`:'')+`</div>`
 +A.box('Aylık Çalışma Planı',(used.length?used.map(card).join(''):'<p class="text-xs text-slate-500">Henüz kayıt yok. "Ay ekle" veya "Excel\'den içe aktar" ile başlayın.</p>')+`<button data-add="${ID}" hidden></button>`);
};

/* --- Excel'den içe aktarma: İDARE YILLIK ÇALIŞMA PLANI sayfası düzeni (AY | İŞ GÜNÜ | KUTLANACAK / YÖNETİM | EĞİTİM-ÖĞRETİM) --- */
const strip=s=>String(s==null?'':s).replace(/\s+/g,' ').replace(/^\s*\d{1,2}\s*[-–)]\s+/,'').trim();
function parse(source){
 let data;if(Array.isArray(source))data=source;else{const name=source.SheetNames.find(n=>up(n).includes('İDARE')&&up(n).includes('ÇALIŞMA'))||source.SheetNames.find(n=>up(n).includes('İDARE'))||source.SheetNames[0];data=XLSX.utils.sheet_to_json(source.Sheets[name],{header:1,defval:''});}
 const out=[];let cur=null,gun='',mode='k';
 const put=(s,t)=>{t=strip(t);if(cur&&t)out.push([cur,gun,SEC[s],t])};
 data.forEach(r=>{
  const a=String(r[0]??'').trim(),b=String(r[1]??'').trim(),c=String(r[2]??'').trim(),ua=up(a);
  if(!a&&!b&&!c)return;
  if(ua.includes('İDARİ ÇALIŞMA')||ua==='AY')return;
  if(MONTHS.includes(ua)){cur=ua;gun=parseInt(b,10)||b;mode='k';put(0,c);return}
  if(ua.includes('YÖNETİM ÇALIŞMALARI')){mode='w';return}
  if(!cur)return;
  if(mode==='k'){put(0,c)}
  else{put(1,a);put(2,b);put(0,c)}
 });
 return out;
}
document.addEventListener('change',async e=>{
 if(e.target.id!=='calimp')return;
 const f=e.target.files[0];e.target.value='';if(!f)return;
 if(!window.XLSX){A.toast('Excel modülü yüklenemedi');return}
 try{
  const imported=await A.readImportFile(f);const res=parse(imported);
  if(!res.length){A.toast('Dosyada çalışma programı bulunamadı');return}
  const ay=new Set(res.map(r=>r[0])).size;
  if(!confirm(`${ay} ay, ${res.length} madde bulundu. Mevcut program bu verilerle değiştirilsin mi?`))return;
  const R=rows();R.length=0;res.forEach(r=>R.push(r));Store.save(ID);A.render();A.toast('Çalışma programı içe aktarıldı');
 }catch(x){A.toast('Dosya okunamadı')}
});

document.addEventListener('input',e=>{
 const t=e.target;
 if(t.classList&&t.classList.contains('cl-ta'))fit(t);
 if(t.dataset&&t.dataset.gun!==undefined){rows().forEach(r=>{if(r[0]===t.dataset.gun)r[1]=t.value});Store.save(ID)}
});
document.addEventListener('click',e=>{
 const v=document.getElementById('view'),y=v?v.scrollTop:0;
 const a=e.target.closest('[data-cadd]'),m=e.target.closest('[data-cmadd]'),d=e.target.closest('[data-cdelm]');
 if(a){
  const[ay,s]=a.dataset.cadd.split('|'),R=rows();let at=-1;
  R.forEach((r,i)=>{if(r[0]===ay&&r[2]===SEC[+s])at=i});
  if(at<0)R.forEach((r,i)=>{if(r[0]===ay)at=i});
  const f=R.find(r=>r[0]===ay);R.splice(at+1,0,[ay,f?f[1]:'',SEC[+s],'']);
  Store.save(ID);A.render();v.scrollTop=y;
  const n=v.querySelector(`.cl-ta[data-r="${at+1}"]`);n&&n.focus();
 }else if(m){
  const sel=document.getElementById('cal-newm');if(!sel)return;
  SEC.forEach(s=>rows().push([sel.value,'',s,'']));Store.save(ID);A.render();
 }else if(d){
  const ay=d.dataset.cdelm;
  if(confirm(`${ay} ayının tüm maddeleri silinsin mi?`)){const R=rows();for(let i=R.length-1;i>=0;i--)if(R[i][0]===ay)R.splice(i,1);Store.save(ID);A.render()}
 }
});
})();

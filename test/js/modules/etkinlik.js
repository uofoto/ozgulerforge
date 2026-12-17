(()=>{
 const C=App.C,ESC=App.esc;
 App.defTable('etk',[
  C('tarih','TARİH'),C('gosteri','GÖSTERİ'),C('katilan','KATILAN ÖĞRENCİ SAYISI','num'),C('sorumlu','SORUMLU'),C('tel','TELEFON'),C('acik','AÇIKLAMA'),C('gelir','OKUL KALAN GELİR (TL)','money',1),C('not','NOTLAR'),C('harcama','BU PARADAN YAPILAN HARCAMALAR')
 ],[
  ["21.10.2026","Oyun parkı","","ADN Organizasyon","","200 (1/2)","51.700,00","",""],
  ["5-6 Kasım","Hacıvat- Karagöz","","Veysel bey","","120 (1/2)","25.720,00","",""],
  ["Aralık","Tiyatro (Bir Arada)","","Sedat Gözebe","5525584365","150 (1/2)","","2 gün önceden tanıtım yapılacak",""],
  ["19.01.2026","3D Sinema","","Ümit Pekmezci","5347819555","120 (1/2)","","1 önceden tanıtıma gelinecek","40 dk. Uygun.kontenjan açık"]
 ]);
 const rows=()=>{
  const r=App.rows('etk');let migrated=false;
  r.forEach(row=>{if(row.length===8){row.splice(2,0,'');migrated=true}});
  if(migrated)Store.save('etk',{audit:false});
  return r;
 };
 App.ensureEventRows=rows;
 const nameIndex=()=>App.idx('etk','gosteri'),countIndex=()=>App.idx('etk','katilan');
 const ratioText=value=>{
  if(String(value??'').trim()==='')return 'Katılım sayısı girilince hesaplanır';
  const percent=App.basePercent?App.basePercent(value):null;
  return percent===null?'Okul öğrenci sayısı girilince hesaplanır':`%${percent.toLocaleString('tr-TR',{maximumFractionDigits:1})} okul genelinin`;
 };
 const summary=()=>`<div id="etk-attendance-summary" class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">${rows().map((r,i)=>{
  const name=String(r[nameIndex()]||'').trim()||'Etkinlik adı girilmedi',value=String(r[countIndex()]??'').trim();
  return `<article class="etk-attendance-card"><p class="etk-attendance-name" data-attendance-name="${i}">${ESC(name)}</p><p class="etk-attendance-value"><b data-attendance-count="${i}">${value?ESC(value):'Henüz girilmedi'}</b><span>${value?' öğrenci':''}</span></p><p class="etk-attendance-ratio"><span>Okul geneline oranı</span><b data-attendance-percent="${i}">${ESC(ratioText(value))}</b></p></article>`
 }).join('')||'<p class="text-sm text-slate-500">Henüz etkinlik eklenmemiş.</p>'}</div>`;
 App.fx.e_top=()=>App.sum('etk','gelir');
 App.mods.etkinlik=()=>{
  rows();
  return App.head('2026-2027 Etkinlik Takvimi','etk')+
   App.box('Etkinlik Katılım Özeti',summary())+
   App.stat('Toplam Okul Kalan Gelir','e_top','bg-emerald-50 border-emerald-200 text-emerald-800 mb-6')+
   App.box('Etkinlik Listesi',App.tbl('etk'));
 };
 document.addEventListener('input',e=>{
  const t=e.target?.dataset;if(t?.t!=='etk')return;
  const i=Number(t.r);if(!Number.isInteger(i)||i<0||i>=rows().length)return;
  if(Number(t.c)===nameIndex()){
   const node=document.querySelector(`[data-attendance-name="${i}"]`);
   if(node)node.textContent=String(e.target.value||'').trim()||'Etkinlik adı girilmedi';
  }
  if(Number(t.c)===countIndex()){
   const node=document.querySelector(`[data-attendance-count="${i}"]`),tail=node?.nextElementSibling;
   const value=String(e.target.value??'').trim();if(node)node.textContent=value||'Henüz girilmedi';if(tail)tail.textContent=value?' öğrenci':'';
   const ratio=document.querySelector(`[data-attendance-percent="${i}"]`);if(ratio)ratio.textContent=ratioText(value);
  }
 });
})();

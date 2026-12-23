(()=>{const C=App.C;
/* OKUL SERVİSİ: servis kartı → kartı açınca o servisteki öğrenciler; servis sayısı okul verisinden gelir. */
const N=Array.from({length:OKUL.servisSayisi},(_,i)=>i+1);
App.defTable('svk',[C('servis','SERVİS'),C('plaka','SERVİS PLAKASI'),C('kaptan','KAPTANIN ADI SOYADI'),C('tel','KAPTAN TELEFON')],N.map(i=>['Servis-'+i,'','','']));
N.forEach(i=>App.defTable('sv'+i,[C('ad','SERVİSLE GELEN ÖĞRENCİ'),C('sinif','SINIFI'),C('mahalle','ÖĞRENCİNİN İKAMET ETTİĞİ MAHALLE'),C('tel','VELİ TEL')],Array.from({length:30},()=>["","","",""])));
const cnt=i=>App.rows('sv'+i).filter(r=>String(r[0]||'').trim()).length;
N.forEach(i=>App.fx['sv'+i+'_n']=()=>cnt(i));
App.fx.sv_n=()=>N.reduce((a,i)=>a+cnt(i),0);
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const kap=i=>{const r=App.rows('svk')[i-1]||[];return{plaka:String(r[1]||'').trim(),ad:String(r[2]||'').trim(),tel:String(r[3]||'').trim()}};
const COL=['#0ea5e9','#10b981','#f59e0b','#8b5cf6'];
let editing=null;
const card=i=>{const k=kap(i);const info=`data-info="${esc(['Servis-'+i,k.plaka,k.ad,k.tel].join('|'))}"`;
if(editing===i)return `<div class="svc svc-edit" ${info} style="--c:${COL[(i-1)%COL.length]}">
<div class="svc-top"><span class="svc-ic"><i class="fas fa-bus"></i></span><span class="svc-t">Servis-${i} - Kaptan Bilgileri</span></div>
<div class="svform"><label>Servis plakası<input id="svp" value="${esc(k.plaka)}" placeholder="00 ABC 000" autocomplete="off"></label>
<label>Kaptanın adı soyadı<input id="svad" value="${esc(k.ad)}" placeholder="Ad Soyad" autocomplete="off"></label>
<label>Telefon<input id="svtel" type="tel" value="${esc(k.tel)}" placeholder="05xx xxx xx xx" autocomplete="off"></label>
<div class="svbtns"><button type="button" class="svc-save" data-sv-save="${i}"><i class="fas fa-check"></i> Kaydet</button><button type="button" class="svc-cancel" data-sv-cancel="1">Vazgeç</button></div></div></div>`;
return `<div class="svc" ${info} data-go="servis${i}" role="link" tabindex="0" style="--c:${COL[(i-1)%COL.length]}">
<div class="svc-top"><span class="svc-ic"><i class="fas fa-bus"></i></span><span class="svc-t">Servis-${i}</span><span class="svc-n"><i class="fas fa-user-graduate"></i> <b data-f="sv${i}_n"></b> öğrenci</span></div>
<div class="svc-plaka">${k.plaka?esc(k.plaka):'PLAKA GİRİLMEDİ'}</div>
<p class="svc-ad">${k.ad?esc(k.ad):'<span class="svc-bos">Kaptan adı girilmedi</span>'}</p>
<p class="svc-tel"><i class="fas fa-phone"></i> ${k.tel?esc(k.tel):'<span class="svc-bos">Telefon girilmedi</span>'}</p>
<div class="svc-foot"><button type="button" class="svc-ed" data-ed="${i}"><i class="fas fa-pen"></i> Kaptan bilgisini düzenle</button><span class="svc-go">Öğrencileri gör <i class="fas fa-chevron-right"></i></span></div></div>`};
App.mods.servis=()=>App.head('Okul Servisi','servis')
+`<div class="ui-stats">${App.stat('Servisle Gelen Toplam Öğrenci','sv_n','bg-cyan-50 border-cyan-200 text-cyan-800')}</div>`
+`<div class="svg">${N.map(card).join('')}</div>`
+'<p class="text-xs text-gray-400">Kaptan bilgisini girmek için kartın altındaki "Kaptan bilgisini düzenle" düğmesini kullanın.</p>';
N.forEach(i=>App.mods['servis'+i]=()=>{const k=kap(i);
 return App.head(`Servis-${i} Öğrencileri`,'servis','servis')
 +`<div class="svinfo" style="--c:${COL[(i-1)%COL.length]}"><span class="svc-plaka">${k.plaka?esc(k.plaka):'PLAKA GİRİLMEDİ'}</span><span><i class="fas fa-user-tie"></i> ${k.ad?esc(k.ad):'<span class="svc-bos">Kaptan adı girilmedi</span>'}</span><span><i class="fas fa-phone"></i> ${k.tel?esc(k.tel):'<span class="svc-bos">Telefon girilmedi</span>'}</span></div>`
 +`<div class="ui-stats">${App.stat('Bu Servisteki Öğrenci Sayısı','sv'+i+'_n','bg-cyan-50 border-cyan-200 text-cyan-800')}</div>`
 +App.box(`Servis-${i} Öğrenci Listesi`,App.tbl('sv'+i,'bg-yellow-200'))});
const keep=f=>{const v=document.getElementById('view'),y=v.scrollTop;f();v.scrollTop=y};
document.addEventListener('click',e=>{
  const ed=e.target.closest('[data-ed]');if(ed){editing=+ed.dataset.ed;keep(App.render);return}
  const sv=e.target.closest('[data-sv-save]');if(sv){const i=+sv.dataset.svSave,r=App.rows('svk')[i-1]||(App.rows('svk')[i-1]=['Servis-'+i,'','','']);
    r[1]=document.getElementById('svp').value.trim();r[2]=document.getElementById('svad').value.trim();r[3]=document.getElementById('svtel').value.trim();
    Store.save('svk');editing=null;keep(App.render);App.toast('Servis-'+i+' kaptan bilgisi kaydedildi');return}
  if(e.target.closest('[data-sv-cancel]')){editing=null;keep(App.render);return}
  const g=e.target.closest('[data-go]');if(g)location.hash='#/'+g.dataset.go});
document.addEventListener('keydown',e=>{if(e.key!=='Enter'||e.target.tagName==='INPUT')return;const g=e.target.closest&&e.target.closest('[data-go]');if(g)location.hash='#/'+g.dataset.go});
window.addEventListener('hashchange',()=>{editing=null});
})();

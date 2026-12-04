(()=>{const C=App.C;
/* OKUL SERVİSİ: 4 servis kartı → kartı açınca o servisteki öğrenciler */
const N=[1,2,3,4];
App.defTable('svk',[C('servis','SERVİS'),C('plaka','SERVİS PLAKASI'),C('kaptan','KAPTANIN ADI SOYADI'),C('tel','KAPTAN TELEFON')],N.map(i=>['Servis-'+i,'','','']));
N.forEach(i=>App.defTable('sv'+i,[C('ad','SERVİSLE GELEN ÖĞRENCİ'),C('sinif','SINIFI'),C('mahalle','ÖĞRENCİNİN İKAMET ETTİĞİ MAHALLE'),C('tel','VELİ TEL')],Array.from({length:30},()=>["","","",""])));
const cnt=i=>App.rows('sv'+i).filter(r=>String(r[0]||'').trim()).length;
N.forEach(i=>App.fx['sv'+i+'_n']=()=>cnt(i));
App.fx.sv_n=()=>N.reduce((a,i)=>a+cnt(i),0);
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const kap=i=>{const r=App.rows('svk')[i-1]||[];return{plaka:String(r[1]||'').trim(),ad:String(r[2]||'').trim(),tel:String(r[3]||'').trim()}};
const COL=['#0ea5e9','#10b981','#f59e0b','#8b5cf6'];
const card=i=>{const k=kap(i);return `<div class="svc" data-go="servis${i}" role="link" tabindex="0" style="--c:${COL[i-1]}">
<div class="svc-top"><span class="svc-ic"><i class="fas fa-bus"></i></span><span class="svc-t">Servis-${i}</span><span class="svc-n"><i class="fas fa-user-graduate"></i> <b data-f="sv${i}_n"></b> öğrenci</span></div>
<div class="svc-plaka">${k.plaka?esc(k.plaka):'PLAKA GİRİLMEDİ'}</div>
<p class="svc-ad">${k.ad?esc(k.ad):'<span class="svc-bos">Kaptan adı girilmedi</span>'}</p>
<p class="svc-tel"><i class="fas fa-phone"></i> ${k.tel?esc(k.tel):'<span class="svc-bos">Telefon girilmedi</span>'}</p>
<p class="svc-go">Öğrencileri gör <i class="fas fa-chevron-right"></i></p></div>`};
App.mods.servis=()=>App.head('Okul Servisi','servis')
+`<div class="grid grid-cols-2 md:grid-cols-3 gap-4 mb-6 max-w-3xl">${App.stat('Servisle Gelen Toplam Öğrenci','sv_n','bg-cyan-50 border-cyan-200 text-cyan-800')}</div>`
+`<div class="svg">${N.map(card).join('')}</div>`
+App.box('Servis Kaptanları (bilgileri buradan düzenleyin)',App.tbl('svk','bg-sky-200'));
N.forEach(i=>App.mods['servis'+i]=()=>{const k=kap(i);
 return App.head(`Servis-${i} Öğrencileri`,'servis','servis')
 +`<div class="svinfo" style="--c:${COL[i-1]}"><span class="svc-plaka">${k.plaka?esc(k.plaka):'PLAKA GİRİLMEDİ'}</span><span><i class="fas fa-user-tie"></i> ${k.ad?esc(k.ad):'<span class="svc-bos">Kaptan adı girilmedi</span>'}</span><span><i class="fas fa-phone"></i> ${k.tel?esc(k.tel):'<span class="svc-bos">Telefon girilmedi</span>'}</span></div>`
 +`<div class="grid grid-cols-2 md:grid-cols-3 gap-4 mb-6 max-w-3xl">${App.stat('Bu Servisteki Öğrenci Sayısı','sv'+i+'_n','bg-cyan-50 border-cyan-200 text-cyan-800')}</div>`
 +App.box(`Servis-${i} Öğrenci Listesi`,App.tbl('sv'+i,'bg-yellow-200'))});
document.addEventListener('click',e=>{const g=e.target.closest('[data-go]');if(g)location.hash='#/'+g.dataset.go});
document.addEventListener('keydown',e=>{if(e.key!=='Enter')return;const g=e.target.closest&&e.target.closest('[data-go]');if(g)location.hash='#/'+g.dataset.go});
})();

/* KAYIT BÖLGELERİ: okulun e-Kayıt bölgesi (mahalle / sokak / bina bilgisi) */
(()=>{const C=App.C,E=App.esc;
const T=s=>String(s??'').toLocaleUpperCase('tr').trim();
const MAH={'YİĞİTLER':'Yiğitler Mahallesi','75. YIL':'75. Yıl Mahallesi','ESENEVLER':'Esenevler Mahallesi'};
const row=(m,s,b,k)=>[m,s,b||'TÜMÜ',k||'E-Kayıt',''];
const SEED=[
 ...['5. TUNA SOKAK','1. HÜR SOKAK','2. GÜLLÜ SOKAK','3. GÜVEN SOKAK','4. GÖK SOKAK'].map(s=>row('ESENEVLER',s,'TÜMÜ','Tutanak')),
 ...['337. SOKAK','B347. SOKAK','4.ESER SOKAK','B308. SOKAK','B317. SOKAK','B323. SOKAK','B324. SOKAK','B325. SOKAK','B326. SOKAK','B327. SOKAK','B329. SOKAK','B339 SOKAK','B340. SOKAK','B342. SOKAK','B345. SOKAK','B346. SOKAK','BAŞAK CADDE','C315. SOKAK','C311. SOKAK','D305. SOKAK','D306. SOKAK','A341. SOKAK'].map(s=>row('YİĞİTLER',s)),
 ...['ERMANTAŞ CADDE','334. SOKAK','KARAGÖZ CADDE','51. SOKAK','52. SOKAK','53. SOKAK','54. SOKAK','55. SOKAK','56. SOKAK','57/1 SOKAK','1.BULUT SOKAK','BESPINAR SOKAK'].map(s=>row('75. YIL',s)),
 row('75. YIL','330. SOKAK','NO: 8'),
 ...['EDAT SOKAK','EKİP SOKAK','EMET SOKAK','ERCİŞ SOKAK','ESENEVLER CADDE','4.ORTA SOKAK'].map(s=>row('ESENEVLER',s)),
 ...['BİNA NO: 4','BİNA NO: 16','BİNA NO: 18','BİNA NO: 20','BİNA NO: 42','BİNA NO: 48','BİNA NO: 50','ARALIK: 11-','ARALIK: 119-','ARALIK: 125-','ARALIK: 133-','ARALIK: 135-','ARALIK: 137-'].map(b=>row('75. YIL','ESENEVLER CADDE',b))
];
/* durum: tutanakla gelen → 'new'; tüm binalar → 'full'; bina/aralık bazlı → 'restricted' */
const kind=r=>/tutanak/i.test(r[3]||'')?'new':(!String(r[2]||'').trim()||/^T[ÜU]M[ÜU]$/i.test(String(r[2]).trim()))?'full':'restricted';
const LBL={full:'Tam Kayıt',new:'Tutanakla Eklendi',restricted:'Bina Bazlı'};
const ICO={full:'check',new:'plus-circle',restricted:'exclamation-triangle'};
App.defTable('kyb',[C('mah','MAHALLE'),C('sokak','SOKAK / CADDE'),C('bina','BİNA DURUMU'),C('kaynak','KAYNAK'),{...C('durum','DURUM'),calc:r=>LBL[kind(r)]}],SEED);
const list=()=>App.rows('kyb').filter(r=>String(r[1]||'').trim());
const cnt=f=>list().filter(f).length;
const fx=App.fx;
fx.kyb_all_n=()=>list().length;
fx.kyb_yig_n=()=>cnt(r=>T(r[0])==='YİĞİTLER');
fx.kyb_75_n=()=>cnt(r=>T(r[0])==='75. YIL');
fx.kyb_ese_n=()=>cnt(r=>T(r[0])==='ESENEVLER');
fx.kyb_tam_n=()=>cnt(r=>kind(r)==='full');
fx.kyb_kis_n=()=>cnt(r=>kind(r)==='restricted');
fx.kyb_tut_n=()=>cnt(r=>kind(r)==='new');
let flt='ALL',q='';
const items=()=>{const Q=T(q);return list().filter(r=>(flt==='ALL'||T(r[0])===flt)&&(!Q||T(r[1]).includes(Q)||T(r[2]).includes(Q)||T(r[0]).includes(Q)))};
const resHTML=L=>L.length?L.map(r=>{const k=kind(r),m=T(r[0]),url='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent('Bursa Yıldırım '+(MAH[m]||r[0]+' Mahallesi')+' '+r[1]);
 return `<div class="kyb-row kyb-${k}"><span class="kyb-pin"><i class="fas fa-map-pin"></i></span><div class="kyb-main"><div class="kyb-meta"><span class="kyb-mah">${E(m)} MAH.</span><span class="kyb-badge kyb-b-${k}"><i class="fas fa-${ICO[k]}"></i> ${LBL[k]}</span></div><b>${E(r[1])}</b><small>Bina durumu: <span>${E(r[2]||'TÜMÜ')}</span></small></div><a class="kyb-map" href="${E(url)}" target="_blank" rel="noopener"><i class="fas fa-directions"></i> Harita</a></div>`}).join(''):'<div class="kyb-empty"><i class="fas fa-search-minus"></i><p>Eşleşen adres bulunamadı.</p></div>';
const metaTxt=L=>`${flt==='ALL'?'Tüm kayıt bölgeleri':(MAH[flt]||flt)} · ${L.length} kayıt listeleniyor`;
const paint=()=>{const box=document.getElementById('kyb-res');if(!box)return;const L=items();box.innerHTML=resHTML(L);const m=document.getElementById('kyb-meta');if(m)m.textContent=metaTxt(L)};
const chip=(id,label,f)=>`<button type="button" class="ui-btn ui-btn-ghost kyb-chip${flt===id?' on':''}" data-kyb-f="${E(id)}">${label} <b class="kyb-cn" data-f="${f}"></b></button>`;
const stat=(l,f,c)=>App.stat(l,f,`bg-${c}-50 border-${c}-200 text-${c}-800`);
App.mods.kayit=()=>{const L=items();
 return App.head('Kayıt Bölgeleri','kayit')
 +`<p class="rounded-xl p-4 mb-6 border bg-sky-50 border-sky-200 text-sm text-sky-800"><i class="fas fa-file-contract mr-1"></i> <b>Tutanak notu:</b> 15.04.2026 tarihli tutanak ile Hasan Öztimur 75. Yıl İlkokulu’ndan devralınan 5 sokak listeye işlenmiştir. Listenin son güncellemesi: 16.04.2026.</p>`
 +`<div class="ui-stats">${stat('Toplam Kayıt','kyb_all_n','cyan')}${stat('Yiğitler Mah.','kyb_yig_n','sky')}${stat('75. Yıl Mah.','kyb_75_n','violet')}${stat('Esenevler Mah.','kyb_ese_n','emerald')}${stat('Tam Kayıt','kyb_tam_n','emerald')}${stat('Bina Bazlı','kyb_kis_n','amber')}${stat('Tutanakla Eklenen','kyb_tut_n','rose')}</div>`
 +App.box('Adres Sorgula',`<div class="tq"><label class="tq-b"><i class="fas fa-search"></i><input id="kyb-q" class="tq-i" type="search" value="${E(q)}" placeholder="Sokak, cadde veya bina no…" autocomplete="off"></label></div><div class="kyb-chips">${chip('ALL','Tümü','kyb_all_n')}${chip('YİĞİTLER','Yiğitler','kyb_yig_n')}${chip('75. YIL','75. Yıl','kyb_75_n')}${chip('ESENEVLER','Esenevler','kyb_ese_n')}</div><p id="kyb-meta" class="kyb-metatxt">${metaTxt(L)}</p><div id="kyb-res" class="kyb-res">${resHTML(L)}</div>`)
 +App.box('Kayıt Bölgesi Listesi (düzenlenebilir)',App.tbl('kyb','bg-yellow-200'))};
document.addEventListener('click',e=>{const b=e.target.closest('[data-kyb-f]');if(!b)return;flt=b.dataset.kybF;document.querySelectorAll('[data-kyb-f]').forEach(x=>x.classList.toggle('on',x===b));paint()});
document.addEventListener('input',e=>{if(e.target.id==='kyb-q'){q=e.target.value;paint()}});
window.addEventListener('hashchange',()=>{flt='ALL';q=''});
})();

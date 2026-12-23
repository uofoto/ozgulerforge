/* AİDAT-BAĞIŞ: Okul Aile Birliği bağış takip listesi. Şubeler ve dönemlik tutar okul verisinden gelir. */
(()=>{const C=App.C,E=App.esc,P=App.P,U=OKUL.aidatDonemlik;
const slug=k=>k.toLocaleLowerCase('tr-TR').replace(/[^a-z0-9çğışöü]/g,''),tid=k=>'adt_'+slug(k),grade=k=>(k.match(/^\d+/)||['Diğer'])[0];
const K=OKUL.siniflar.aidat,GR=[...new Set(K.map(grade))],amt=U?` (${U} TL)`:'';
const tot=r=>P(r[3])+P(r[4]),gone=r=>/NAK[İI]L G[İI]TT[İI]|ERTELED[İI]/i.test(r[2]||'');
K.forEach(k=>App.defTable(tid(k),[C('tc','T.C. KİMLİK NO'),C('no','ÖĞRENCİ NO'),C('ad','ADI SOYADI'),C('d1','1. DÖNEM BAĞIŞ'+amt,'money',1),C('d2','2. DÖNEM BAĞIŞ'+amt,'money',1),{...C('top','TOPLAM','money',1),calc:tot}],[]));
const list=k=>App.rows(tid(k)).filter(r=>String(r[2]||'').trim());
const M={n:r=>1,v_n:r=>tot(r)>0?1:0,y_n:r=>!gone(r)&&!tot(r)?1:0,x_n:r=>gone(r)?1:0,d1:r=>P(r[3]),d2:r=>P(r[4]),top:tot,
 bek:r=>gone(r)?0:2*U,kalan:r=>gone(r)?0:Math.max(0,U-P(r[3]))+Math.max(0,U-P(r[4]))};
const names=Object.keys(M),key=(s,m)=>'ab_'+s+'_'+(m==='n'?'t_n':m);
const sum=(ks,m)=>ks.reduce((a,k)=>a+list(k).reduce((b,r)=>b+M[m](r),0),0);
names.forEach(m=>{App.fx[key('all',m)]=()=>sum(K,m);K.forEach(k=>App.fx[key(slug(k),m)]=()=>sum([k],m))});
const stats=s=>[['Toplam Öğrenci','n','cyan'],['Bağış Yapan Öğrenci','v_n','emerald'],['Henüz Bağış Yapmayan','y_n','rose'],['Nakil / Kayıt Erteleme','x_n','violet'],['1. Dönem Toplanan','d1','sky'],['2. Dönem Toplanan','d2','sky'],['Genel Toplam','top','emerald'],['Beklenen Tutar','bek','violet'],['Kalan Alacak','kalan','amber']]
 .map(([l,m,c])=>App.stat(l,key(s,m),`bg-${c}-50 border-${c}-200 text-${c}-800`)).join('');
const pct=(a,b)=>'%'+(b?a*100/b:0).toLocaleString('tr-TR',{minimumFractionDigits:1,maximumFractionDigits:1});
const paid=(ks,i)=>ks.reduce((a,k)=>a+list(k).filter(r=>!gone(r)).reduce((b,r)=>b+(U?Math.min(U,P(r[i])):P(r[i])),0),0);
const PC=[['p_kat','Katılım Oranı','emerald',ks=>{const a=ks.flatMap(list).filter(r=>!gone(r));return pct(a.filter(r=>tot(r)>0).length,a.length)}],
 ['p_yok','Bağış Yapmayan Oranı','rose',ks=>{const a=ks.flatMap(list).filter(r=>!gone(r));return pct(a.filter(r=>!tot(r)).length,a.length)}],
 ['p_d1','1. Dönem Tahsilat','sky',ks=>pct(paid(ks,3),sum(ks,'bek')/2)],
 ['p_d2','2. Dönem Tahsilat','sky',ks=>pct(paid(ks,4),sum(ks,'bek')/2)],
 ['p_top','Genel Tahsilat','violet',ks=>pct(sum(ks,'bek')-sum(ks,'kalan'),sum(ks,'bek'))],
 ['p_kal','Kalan Alacak Oranı','amber',ks=>pct(sum(ks,'kalan'),sum(ks,'bek'))]];
PC.forEach(([m,,,f])=>{App.fx['ab_all_'+m+'_n']=()=>f(K);K.forEach(k=>App.fx['ab_'+slug(k)+'_'+m+'_n']=()=>f([k]))});
const pstats=s=>`<p class="text-sm font-bold text-gray-700 mb-2">Yüzdelik İstatistikler</p><div class="ui-stats">${PC.map(([m,l,c])=>App.stat(l,'ab_'+s+'_'+m+'_n',`bg-${c}-50 border-${c}-200 text-${c}-800`)).join('')}</div>`;
const note=()=>!K.length||!U?'<p class="rounded-xl p-4 mb-6 border bg-amber-50 border-amber-200 text-sm text-amber-800">Şube listesi veya dönemlik tutar tanımlı değil. Temel Veriler sayfasından okul verisi dosyasını yükleyin.</p>':sum(K,'n')?'':'<p class="rounded-xl p-4 mb-6 border bg-amber-50 border-amber-200 text-sm text-amber-800">Öğrenci listesi bu cihazda yüklü değil. Soldaki menüden <b>Yedeği Yükle</b> ile aidat_verileri.json dosyasını seçin.</p>';
const grid=s=>`<div class="grid grid-cols-2 md:grid-cols-3 gap-4 mb-6 max-w-3xl">${stats(s)}</div>`;
const COL=['#0ea5e9','#10b981','#f59e0b','#8b5cf6'];
App.mods.aidat=()=>App.head('Aidat-Bağış','par')+note()+grid('all')+pstats('all')+GR.map((g,gi)=>`<p class="text-sm font-bold text-gray-700 mb-2">${g==='Diğer'?g:g+'. Sınıflar'}</p><div class="svg">${K.filter(k=>grade(k)===g).map(k=>`<a class="svc" href="#/aidat_${slug(k)}" style="--c:${COL[gi%COL.length]}"><div class="svc-top"><span class="svc-ic"><i class="fas fa-lira-sign"></i></span><span class="svc-t">${E(k)}</span><span class="svc-n"><b data-f="${key(slug(k),'n')}"></b> öğrenci</span></div><p class="svc-ad">Toplanan: <b data-f="${key(slug(k),'top')}"></b></p><p class="svc-tel">Bağış yapan: <b data-f="${key(slug(k),'v_n')}"></b></p><div class="svc-foot"><span>Tahsilat: <b data-f="ab_${slug(k)}_p_top_n"></b></span><span class="svc-go">Listeyi gör <i class="fas fa-chevron-right"></i></span></div></a>`).join('')}</div>`).join('');
K.forEach(k=>App.mods['aidat_'+slug(k)]=()=>App.head(`${E(k)} Aidat-Bağış Listesi`,'par','aidat')+grid(slug(k))+pstats(slug(k))+App.box(`${E(k)} Sınıfı Bağış Takip Listesi (2026-2027)`,App.tbl(tid(k),'bg-yellow-200')));
})();

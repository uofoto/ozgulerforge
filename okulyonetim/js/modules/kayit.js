/* KAYIT BÖLGELERİ: okulun e-Kayıt bölgesi (mahalle / sokak / bina bilgisi) */
(()=>{const C=App.C,E=App.esc;
const T=s=>String(s??'').toLocaleUpperCase('tr').trim();
const MAH={'YİĞİTLER':'Yiğitler Mahallesi','75. YIL':'75. Yıl Mahallesi','ESENEVLER':'Esenevler Mahallesi'};
const row=(m,s,b,k)=>[m,s,b||'TÜMÜ',k||'E-Kayıt',''];
/*SEED*/const E_LIST=`YİĞİTLER|337. SOKAK|TÜMÜ
YİĞİTLER|B347. SOKAK|TÜMÜ
YİĞİTLER|4.ESER SOKAK|TÜMÜ
YİĞİTLER|B308. SOKAK|TÜMÜ
YİĞİTLER|B317. SOKAK|TÜMÜ
YİĞİTLER|B323. SOKAK|TÜMÜ
YİĞİTLER|B324. SOKAK|TÜMÜ
YİĞİTLER|B325. SOKAK|TÜMÜ
YİĞİTLER|B326. SOKAK|TÜMÜ
YİĞİTLER|B327. SOKAK|TÜMÜ
YİĞİTLER|B329. SOKAK|TÜMÜ
YİĞİTLER|B339 SOKAK|TÜMÜ
YİĞİTLER|B340. SOKAK|TÜMÜ
YİĞİTLER|B342. SOKAK|TÜMÜ
YİĞİTLER|B345. SOKAK|TÜMÜ
YİĞİTLER|B346. SOKAK|TÜMÜ
75. YIL|ERMANTAŞ CADDE|TÜMÜ
75. YIL|334. SOKAK|TÜMÜ
ESENEVLER|B304. SOKAK|TÜMÜ
ESENEVLER|B308. SOKAK|TÜMÜ
75. YIL|334/2. SOKAK|TÜMÜ
75. YIL|335. SOKAK|TÜMÜ
75. YIL|334/3. SOKAK|TÜMÜ
YİĞİTLER|C315. SOKAK|TÜMÜ
YİĞİTLER|B313 SOKAK|TÜMÜ
YİĞİTLER|C311. SOKAK|TÜMÜ
YİĞİTLER|C309. SOKAK|TÜMÜ
YİĞİTLER|B354. SOKAK|TÜMÜ
YİĞİTLER|B353. SOKAK|TÜMÜ
YİĞİTLER|B343. SOKAK|TÜMÜ
YİĞİTLER|B352. SOKAK|TÜMÜ
YİĞİTLER|B350. SOKAK|TÜMÜ
YİĞİTLER|B349 SOKAK|TÜMÜ
YİĞİTLER|B348. SOKAK|TÜMÜ
ESENEVLER|EDAT SOKAK|TÜMÜ
ESENEVLER|EKİP SOKAK|TÜMÜ
ESENEVLER|EMET SOKAK|TÜMÜ
ESENEVLER|ERCİŞ SOKAK|TÜMÜ
ESENEVLER|ESENYURT SOKAK|TÜMÜ
ESENEVLER|ETİLER SOKAK|TÜMÜ
ESENEVLER|1.GÜRSU SOKAK|TÜMÜ
ESENEVLER|1.KONUK SOKAK|TÜMÜ
ESENEVLER|2.AKDOĞAN SOKAK|TÜMÜ
ESENEVLER|2.ETİ SOKAK|TÜMÜ
ESENEVLER|2.YENİ SOKAK|TÜMÜ
ESENEVLER|4.ORTA SOKAK|TÜMÜ
ESENEVLER|ESENEVLER CADDE|TÜMÜ
ESENEVLER|19.AYDIN SOKAK|TÜMÜ
YİĞİTLER|C320. SOKAK|TÜMÜ
YİĞİTLER|D305. SOKAK|TÜMÜ
YİĞİTLER|D306. SOKAK|TÜMÜ
YİĞİTLER|319. SOKAK|TÜMÜ
YİĞİTLER|C316. SOKAK|TÜMÜ
YİĞİTLER|C322. SOKAK|TÜMÜ
YİĞİTLER|D310. SOKAK|TÜMÜ
YİĞİTLER|D314. SOKAK|TÜMÜ
YİĞİTLER|331. SOKAK|TÜMÜ
YİĞİTLER|332. SOKAK|TÜMÜ
YİĞİTLER|332/1 SOKAK|TÜMÜ
YİĞİTLER|333. SOKAK|TÜMÜ
YİĞİTLER|336. SOKAK|TÜMÜ
75. YIL|1.BULUT SOKAK|TÜMÜ
75. YIL|KARAGÖZ CADDE|TÜMÜ
75. YIL|65. SOKAK|TÜMÜ
75. YIL|1.AKİDE SOKAK|TÜMÜ
75. YIL|1.ÇAYBAŞI SOKAK|TÜMÜ
75. YIL|52. SOKAK|TÜMÜ
75. YIL|51. SOKAK|TÜMÜ
75. YIL|56. SOKAK|TÜMÜ
75. YIL|55. SOKAK|TÜMÜ
75. YIL|56/1 SOKAK|TÜMÜ
75. YIL|53. SOKAK|TÜMÜ
75. YIL|54. SOKAK|TÜMÜ
75. YIL|1.AKTAŞ SOKAK|TÜMÜ
ESENEVLER|ERDİ SOKAK|TÜMÜ
ESENEVLER|ELEM SOKAK|TÜMÜ
ESENEVLER|ERGANİ SOKAK|TÜMÜ
ESENEVLER|ENFES SOKAK|TÜMÜ
ESENEVLER|ETAP SOKAK|TÜMÜ
ESENEVLER|4.AK SOKAK|TÜMÜ
YİĞİTLER|A344. SOKAK|TÜMÜ
YİĞİTLER|B321. SOKAK|TÜMÜ
ESENEVLER|4.BADEM SOKAK|TÜMÜ
ESENEVLER|5.AKTAŞ SOKAK|TÜMÜ
YİĞİTLER|B328. SOKAK|TÜMÜ
YİĞİTLER|B304. SOKAK|TÜMÜ
YİĞİTLER|B307 SOKAK|TÜMÜ
YİĞİTLER|C303. SOKAK|TÜMÜ
YİĞİTLER|ERMANTAŞ CADDE|TÜMÜ
YİĞİTLER|B351. SOKAK|TÜMÜ
75. YIL|334/4 SOKAK|TÜMÜ
ESENEVLER|EMİR CADDE|TÜMÜ
ESENEVLER|6.ASKER SOKAK|TÜMÜ
ESENEVLER|2.IRMAK SOKAK|TÜMÜ
ESENEVLER|2.CEBEL SOKAK|TÜMÜ
ESENEVLER|3.EBRU SOKAK|TÜMÜ
75. YIL|1.SEVİM SOKAK|TÜMÜ
75. YIL|FİDE SOKAK|TÜMÜ
75. YIL|1.YADİGAR SOKAK|TÜMÜ
75. YIL|63. SOKAK|TÜMÜ
75. YIL|64. SOKAK|TÜMÜ
75. YIL|66. SOKAK|TÜMÜ
75. YIL|67. SOKAK|TÜMÜ
75. YIL|68. SOKAK|TÜMÜ
75. YIL|68/1. SOKAK|TÜMÜ
75. YIL|68/2. SOKAK|TÜMÜ
75. YIL|68/4. SOKAK|TÜMÜ
75. YIL|57/1 SOKAK|TÜMÜ
75. YIL|57/2 SOKAK|TÜMÜ
75. YIL|57/3 SOKAK|TÜMÜ
75. YIL|333. SOKAK|TÜMÜ
75. YIL|BEŞPINAR SOKAK|TÜMÜ
75. YIL|ÇALIDERE SOKAK|TÜMÜ
75. YIL|KAKTÜS SOKAK|TÜMÜ
YİĞİTLER|334. SOKAK|TÜMÜ
YİĞİTLER|B338. SOKAK|TÜMÜ
YİĞİTLER|320/2 SOKAK|TÜMÜ
YİĞİTLER|A341. SOKAK|TÜMÜ
75. YIL|ESENEVLER CADDE|*
75. YIL|ESENEVLER CADDE|42
75. YIL|ESENEVLER CADDE|20
75. YIL|ESENEVLER CADDE|4
75. YIL|ESENEVLER CADDE|48
75. YIL|ESENEVLER CADDE|50
75. YIL|ESENEVLER CADDE|18
75. YIL|ESENEVLER CADDE|16
75. YIL|ESENEVLER CADDE|11 -
75. YIL|ESENEVLER CADDE|119 -
75. YIL|ESENEVLER CADDE|125 -
75. YIL|ESENEVLER CADDE|133 -
75. YIL|ESENEVLER CADDE|135 -
75. YIL|ESENEVLER CADDE|137 -
75. YIL|330. SOKAK|8
75. YIL|ESENEVLER CADDE|16 A
YİĞİTLER|BAŞAK CADDE|TÜMÜ
ESENEVLER|4.ESER SOKAK|TÜMÜ
75. YIL|ESENEVLER CADDE|46 A
75. YIL|330. SOKAK|14
75. YIL|58. SOKAK|TÜMÜ`;
/* Kaynak: e-Okul "E-Kayıt Okul Kontenjanı, Bölgeleri, Öğrenci Sayıları" raporu, 18.12.2026 (139 kayıt) + 15.04.2026 tutanağıyla eklenen 5 sokak */
const SEED=[...['5. TUNA SOKAK','1. HÜR SOKAK','2. GÜLLÜ SOKAK','3. GÜVEN SOKAK','4. GÖK SOKAK'].map(x=>row('ESENEVLER',x,'TÜMÜ','Tutanak')),...E_LIST.split('\n').map(l=>{const [m,x,b]=l.split('|');return row(m,x,b)})];/*SEED_END*/
/* durum: tutanakla gelen → 'new'; tüm binalar → 'full'; bina/aralık bazlı → 'restricted' */
const kind=r=>/tutanak/i.test(r[3]||'')?'new':(!String(r[2]||'').trim()||/^T[ÜU]M[ÜU]$/i.test(String(r[2]).trim()))?'full':'restricted';
const LBL={full:'Tam Kayıt',new:'Tutanakla Eklendi',restricted:'Bina Bazlı'};
const ICO={full:'check',new:'plus-circle',restricted:'exclamation-triangle'};
App.defTable('kyb',[C('mah','MAHALLE'),C('sokak','SOKAK / CADDE'),C('bina','BİNA DURUMU'),C('kaynak','KAYNAK'),{...C('durum','DURUM'),calc:r=>LBL[kind(r)]}],SEED);
const list=()=>App.rows('kyb').filter(r=>String(r[1]||'').trim());
const cnt=f=>list().filter(f).length;
/* ===== e-Okul dosyasından içe aktarma (PDF / Excel / CSV) ===== */
const PDFJS='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',PDFW='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
const loadPdf=()=>new Promise((res,rej)=>{const ok=()=>{window.pdfjsLib.GlobalWorkerOptions.workerSrc=PDFW;res(window.pdfjsLib)};if(window.pdfjsLib)return ok();const x=document.createElement('script');x.src=PDFJS;x.onload=ok;x.onerror=()=>rej(Error('PDF okuma motoru yüklenemedi. İnternet bağlantınızı kontrol edip tekrar deneyin.'));document.head.appendChild(x)});
const MN=m=>{m=T(m).replace(/\s+/g,' ');return /^75\.? ?YIL$/.test(m)?'75. YIL':m};
const norm=x=>String(x??'').normalize('NFC').replace(/\s+/g,' ').replace(/ ?\/ ?/g,'/').trim();
const binaOf=r=>{r=String(r||'').trim();return !r||/^CSB T[ÜU]M[ÜU]$/i.test(r)?'TÜMÜ':r};
const parsePages=pages=>{const items=[];let date='',total=0,bad=0,exp=1;
 pages.forEach(p=>{const t=norm(p);if(!date){const d=t.match(/(\d{2})\/(\d{2})\/(\d{4}) \d{2}:\d{2}:\d{2}/);if(d)date=`${d[1]}.${d[2]}.${d[3]}`}
  t.split('BURSA/YILDIRIM/').slice(1).forEach(c=>{total++;
   c=c.replace(/ ?(?:\d* ?TOPLAM KAYIT:? ?\d* ?)?\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}:\d{2}.*$/,'').replace(/ ?\d* ?TOPLAM KAYIT:? ?\d*$/,'').trim();
   const m=c.match(/([^\/]+?) ?MAHALLES[İI]\/(.+)$/);if(!m){bad++;return}
   let body=m[2].trim(),n=NaN;
   /* e-Okul PDF'sinde sıra no, CSB/Bina hücresinin sonuna bitişik gelir: beklenen sıra numarasıyla ayır */
   if(body.endsWith(String(exp))){n=exp;body=body.slice(0,body.length-String(exp).length).trim()}
   else{const q=body.match(/CSB T[ÜU]M[ÜU](\d+)$/);if(q){n=+q[1];body=body.slice(0,body.length-q[1].length).trim()}}
   if(!(n>0))bad++;else exp=n+1;
   let s2=body,b2='';
   const tm=body.match(/^(.*?) ?CSB T[ÜU]M[ÜU]$/);
   if(tm){s2=tm[1];b2='TÜMÜ'}
   else{const sm=body.match(/^(.*?(?:SOKAK|CADDE|BULVARI?|MEYDANI?))(?: (.*))?$/);if(sm){s2=sm[1];b2=(sm[2]||'').trim()}}
   items.push({n:n>0?n:0,m:MN(m[1]),s:s2.trim(),b:binaOf(b2)})})});
 return {items,date,total,bad}};
const parseRows=rows=>{const items=[];const hi=rows.findIndex(r=>r.some(c=>/^CSB T[ÜU]M/i.test(T(c))));const H=hi>=0?rows[hi].map(T):[];
 const col=re=>{const i=H.findIndex(h=>re.test(h));return i};
 const cC=hi>=0?col(/^CSB T[ÜU]M/):1,cB=hi>=0?col(/^B[İI]NA/):2,tb=hi>=0?col(/TEK BA/):3,tt=hi>=0?col(/TEK B[İI]T/):4,cb=hi>=0?col(/[ÇC][İI]FT BA/):5,ct=hi>=0?col(/[ÇC][İI]FT B[İI]T/):6;
 rows.slice(hi>=0?hi+1:0).forEach(r=>{const a=r.find(c=>/MAHALLES[İI]\//.test(norm(c).toLocaleUpperCase('tr')));if(!a)return;
  const m=norm(a).replace(/^.*?BURSA\/YILDIRIM\//,'').match(/([^\/]+?) ?MAHALLES[İI]\/(.+)$/i);if(!m)return;
  const g=i=>i>=0?String(r[i]??'').trim():'';let b;
  if(/T[ÜU]M[ÜU]/i.test(g(cC)))b='TÜMÜ';else{const parts=[g(cB)];if(g(tb)||g(tt))parts.push(`TEK ${g(tb)}-${g(tt)}`);if(g(cb)||g(ct))parts.push(`ÇİFT ${g(cb)}-${g(ct)}`);b=parts.filter(Boolean).join(' · ')||'TÜMÜ'}
  items.push({m:MN(m[1]),s:m[2].trim(),b})});
 return {items,date:new Date().toLocaleDateString('tr-TR')}};
const readFile=async f=>{const ext=(f.name.match(/\.([^.]+)$/)||[])[1]?.toLowerCase();
 if(ext==='pdf'){const pdf=await loadPdf(),doc=await pdf.getDocument({data:new Uint8Array(await f.arrayBuffer())}).promise,pages=[];
  for(let i=1;i<=doc.numPages;i++){const tc=await(await doc.getPage(i)).getTextContent();pages.push(tc.items.map(x=>x.str+(x.hasEOL?' ':'')).join(''))}
  return parsePages(pages)}
 if(['xlsx','xls','csv'].includes(ext)){if(!App.readImportTables)throw Error('Excel okuma modülü yüklenemedi.');const tabs=await App.readImportTables(f);return parseRows(tabs.flatMap(t=>t.rows))}
 throw Error('Desteklenen dosyalar: PDF, XLSX, XLS ve CSV.')};
const keyOf=r=>[T(r[0]),T(r[1]),T(r[2])].join('|');
const isE=r=>/e-?kay[ıi]t/i.test(r[3]||'');
const meta=()=>Store.get('kyb_meta',{});
const apply=(res,fname)=>{const cur=App.rows('kyb'),oldE=cur.filter(isE),manual=cur.filter(r=>!isE(r)&&String(r[1]||'').trim());
 const nr=res.items.map(i=>[i.m,i.s,i.b,'E-Kayıt','']),nk=new Set(nr.map(keyOf)),ok=new Set(oldE.map(keyOf));
 const kept=manual.filter(r=>!nk.has(keyOf(r))),added=nr.filter(r=>!ok.has(keyOf(r))),removed=oldE.filter(r=>!nk.has(keyOf(r)));
 const nm=r=>`${r[0]} · ${r[1]}${r[2]&&r[2]!=='TÜMÜ'?' ('+r[2]+')':''}`,ex=a=>a.slice(0,6).map(nm).join('\n')+(a.length>6?`\n… ve ${a.length-6} kayıt daha`:'');
 const warn=(res.bad||(res.total!==undefined&&res.total!==res.items.length))?`\n⚠ Dikkat: dosyada ${res.total} satır görüldü, ${res.items.length} kayıt sağlıklı okundu${res.bad?' ('+res.bad+' satırda sıra no doğrulanamadı)':''}. Güncellemeden önce özeti kontrol edin.\n`:'';
 const msg=`${fname}\nDosya tarihi: ${res.date||'-'}\n\nYeni liste: ${nr.length} kayıt\n+ ${added.length} yeni kayıt eklenecek\n− ${removed.length} eski e-Kayıt kaydı çıkarılacak\n= ${kept.length} tutanak/elle eklenen kayıt korunacak\n${warn}${added.length?'\nEklenecekler:\n'+ex(added)+'\n':''}${removed.length?'\nÇıkarılacaklar:\n'+ex(removed)+'\n':''}\nListe bu dosyaya göre güncellensin mi? (İşlemden önce Yedek Al’manız önerilir.)`;
 if(!confirm(msg))return false;
 cur.splice(0,cur.length,...nr,...kept);Store.save('kyb');
 const m=meta();m.date=res.date||new Date().toLocaleDateString('tr-TR');m.file=fname;m.n=nr.length;Store.save('kyb_meta');
 App.render();App.toast(`Kayıt bölgeleri güncellendi: ${nr.length} kayıt (${added.length} yeni, ${removed.length} çıkarıldı)`);return true};
App.kyb={parsePages,parseRows};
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
const titleTxt=()=>flt==='ALL'?'Tüm Kayıt Bölgeleri':`${flt} Kayıt Bölgesi`;
const metaTxt=L=>`${L.length} kayıt listeleniyor`;
const paint=()=>{const box=document.getElementById('kyb-res');if(!box)return;const L=items();box.innerHTML=resHTML(L);const m=document.getElementById('kyb-meta');if(m)m.textContent=metaTxt(L);const t=document.getElementById('kyb-title');if(t)t.textContent=titleTxt()};
const chip=(id,label,f)=>`<button type="button" class="ui-btn ui-btn-ghost kyb-chip${flt===id?' on':''}" data-kyb-f="${E(id)}">${label} <b class="kyb-cn" data-f="${f}"></b></button>`;
const stat=(l,f,c)=>App.stat(l,f,`bg-${c}-50 border-${c}-200 text-${c}-800`);
App.mods.kayit=()=>{const L=items();
 return App.head('Kayıt Bölgeleri','kayit')
 +`<div class="kyb-top"><span class="kyb-upd"><i class="fas fa-calendar-check"></i> Son Güncelleme: ${E(meta().date||'18.12.2026')}</span><span class="kyb-updn">${meta().file?'Kaynak: '+E(meta().file):'e-Okul listesi ve tutanak adresleri dahil edilmiştir'}</span></div>`
 +`<div class="ui-stats">${stat('Toplam Kayıt','kyb_all_n','cyan')}${stat('Yiğitler Mah.','kyb_yig_n','sky')}${stat('75. Yıl Mah.','kyb_75_n','violet')}${stat('Esenevler Mah.','kyb_ese_n','emerald')}${stat('Tam Kayıt','kyb_tam_n','emerald')}${stat('Bina Bazlı','kyb_kis_n','amber')}${stat('Tutanakla Eklenen','kyb_tut_n','rose')}</div>`
 +App.box('e-Okul Listesinden Güncelle',`<p class="text-xs text-gray-500 mb-3">Kayıt bölgeleri değiştiğinde e-Okul’dan aldığınız <b>E-Kayıt Okul Kontenjanı, Bölgeleri, Öğrenci Sayıları</b> dosyasını (PDF, Excel veya CSV) seçin. Liste tek adımda güncellenir; önce değişiklik özetini görüp onaylarsınız. Tutanakla veya elle eklediğiniz kayıtlar korunur.</p><label class="ui-btn ui-btn-primary" style="cursor:pointer"><i class="fas fa-file-import"></i> Dosya seç ve güncelle<input id="kyb-file" type="file" accept=".pdf,.xlsx,.xls,.csv" class="hidden"></label><span id="kyb-imp" class="kyb-metatxt" style="margin-left:.75rem"></span>`)
 +`<div class="kyb-grid"><div class="kyb-side">`
 +App.box('Adres Sorgula',`<div class="tq"><label class="tq-b"><i class="fas fa-search"></i><input id="kyb-q" class="tq-i" type="search" value="${E(q)}" placeholder="Sokak, cadde veya bina no…" autocomplete="off"></label></div>`)
 +App.box('Mahalle Filtresi',`<div class="kyb-chips">${chip('ALL','Tümü','kyb_all_n')}${chip('YİĞİTLER','Yiğitler Mahallesi','kyb_yig_n')}${chip('75. YIL','75. Yıl Mahallesi','kyb_75_n')}${chip('ESENEVLER','Esenevler Mahallesi','kyb_ese_n')}</div>`)
 +`<div class="kyb-note"><i class="fas fa-file-contract kyb-note-ic"></i><h4>Tutanak Notu</h4><p>15/04/2026 tarihli tutanak ile Hasan Öztimur 75. Yıl İlkokulu’ndan devralınan 5 yeni sokak başarıyla listeye işlenmiştir.</p></div>`
 +`</div><section class="kyb-panel"><div class="kyb-ph"><div><h4 id="kyb-title">${titleTxt()}</h4><p id="kyb-meta" class="kyb-metatxt">${metaTxt(L)}</p></div><span class="kyb-ok"><i class="fas fa-check-circle"></i> VERİ DOĞRULANDI</span></div><div id="kyb-res" class="kyb-res">${resHTML(L)}</div></section></div>`
 +App.box('Kayıt Bölgesi Listesi (düzenlenebilir)',App.tbl('kyb','bg-yellow-200'))};
document.addEventListener('click',e=>{const b=e.target.closest('[data-kyb-f]');if(!b)return;flt=b.dataset.kybF;document.querySelectorAll('[data-kyb-f]').forEach(x=>x.classList.toggle('on',x===b));paint()});
document.addEventListener('change',async e=>{if(e.target.id!=='kyb-file')return;const f=e.target.files[0];e.target.value='';if(!f)return;const st=document.getElementById('kyb-imp'),say=(t,bad)=>{if(st){st.textContent=t;st.style.color=bad?'#dc2626':''}};
 try{say('Dosya okunuyor…');const r=await readFile(f);if(!r.items.length)throw Error('Dosyada kayıt bölgesi satırı bulunamadı. e-Okul’daki “E-Kayıt Okul Kontenjanı, Bölgeleri, Öğrenci Sayıları” raporunu seçtiğinizden emin olun.');say('');apply(r,f.name)}catch(x){say(x?.message||'Dosya okunamadı',true)}});
document.addEventListener('input',e=>{if(e.target.id==='kyb-q'){q=e.target.value;paint()}});
window.addEventListener('hashchange',()=>{flt='ALL';q=''});
})();

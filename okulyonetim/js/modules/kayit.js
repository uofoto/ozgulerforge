/* KAYIT BÖLGELERİ: okulun e-Kayıt bölgesi (mahalle / sokak / bina bilgisi) */
(()=>{const C=App.C,E=App.esc;
const T=s=>String(s??'').toLocaleUpperCase('tr').trim();
const SEED=[];
/* e-Okul adresleri "İL/İLÇE/… MAHALLESİ/…" biçimindedir. İl ve ilçe okul verisinden, yoksa dosyanın kendisinden alınır. */
const rx=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const areaOf=text=>{if(OKUL.il&&OKUL.ilce)return T(OKUL.il)+'/'+T(OKUL.ilce)+'/';const m=String(text).match(/(?:^|[\s\d])([A-ZÇĞİÖŞÜ]{3,})\/([A-ZÇĞİÖŞÜ0-9]+)\/(?=[^\/]*MAHALLES[İI]\/)/);return m?m[1]+'/'+m[2]+'/':''};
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
const MN=m=>T(m).replace(/\s+/g,' ').replace(/^(\d+) ?YIL$/,'$1. YIL');
const norm=x=>String(x??'').normalize('NFC').replace(/\s+/g,' ').replace(/ ?\/ ?/g,'/').trim();
const binaOf=r=>{r=String(r||'').trim();return !r||/^CSB T[ÜU]M[ÜU]$/i.test(r)?'TÜMÜ':r};
const parsePages=pages=>{const area=areaOf(norm(pages.join(' '))),items=[];let date='',total=0,bad=0,exp=1;
 pages.forEach(p=>{const t=norm(p);if(!date){const d=t.match(/(\d{2})\/(\d{2})\/(\d{4}) \d{2}:\d{2}:\d{2}/);if(d)date=`${d[1]}.${d[2]}.${d[3]}`}
  (area?t.split(area):[t]).slice(1).forEach(c=>{total++;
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
const parseRows=rows=>{const items=[],area=areaOf(rows.map(r=>r.map(norm).join(' ')).join(' ').toLocaleUpperCase('tr'));const hi=rows.findIndex(r=>r.some(c=>/^CSB T[ÜU]M/i.test(T(c))));const H=hi>=0?rows[hi].map(T):[];
 const col=re=>{const i=H.findIndex(h=>re.test(h));return i};
 const cC=hi>=0?col(/^CSB T[ÜU]M/):1,cB=hi>=0?col(/^B[İI]NA/):2,tb=hi>=0?col(/TEK BA/):3,tt=hi>=0?col(/TEK B[İI]T/):4,cb=hi>=0?col(/[ÇC][İI]FT BA/):5,ct=hi>=0?col(/[ÇC][İI]FT B[İI]T/):6;
 rows.slice(hi>=0?hi+1:0).forEach(r=>{const a=r.find(c=>/MAHALLES[İI]\//.test(norm(c).toLocaleUpperCase('tr')));if(!a)return;
  const m=norm(a).replace(area?new RegExp('^.*?'+rx(area),'i'):/^/,'').match(/([^\/]+?) ?MAHALLES[İI]\/(.+)$/i);if(!m)return;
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
const mahs=()=>[...new Set(list().map(r=>T(r[0])).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'tr'));
const mahLabel=m=>m.charAt(0)+m.slice(1).toLocaleLowerCase('tr')+' Mah.';
const COLORS=['sky','violet','emerald','amber','rose','cyan'];
const regMah=()=>mahs().forEach((m,i)=>{fx['kyb_m_'+i+'_n']=()=>cnt(r=>T(r[0])===m)});
fx.kyb_tam_n=()=>cnt(r=>kind(r)==='full');
fx.kyb_kis_n=()=>cnt(r=>kind(r)==='restricted');
fx.kyb_tut_n=()=>cnt(r=>kind(r)==='new');
let flt='ALL',q='';
const items=()=>{const Q=T(q);return list().filter(r=>(flt==='ALL'||T(r[0])===flt)&&(!Q||T(r[1]).includes(Q)||T(r[2]).includes(Q)||T(r[0]).includes(Q)))};
const resHTML=L=>L.length?L.map(r=>{const k=kind(r),m=T(r[0]),url='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent([r[0]+' Mahallesi '+r[1],OKUL.ilce,OKUL.il].filter(Boolean).join(' '));
 return `<div class="kyb-row kyb-${k}"><span class="kyb-pin"><i class="fas fa-map-pin"></i></span><div class="kyb-main"><div class="kyb-meta"><span class="kyb-mah">${E(m)} MAH.</span><span class="kyb-badge kyb-b-${k}"><i class="fas fa-${ICO[k]}"></i> ${LBL[k]}</span></div><b>${E(r[1])}</b><small>Bina durumu: <span>${E(r[2]||'TÜMÜ')}</span></small></div><a class="kyb-map" href="${E(url)}" target="_blank" rel="noopener"><i class="fas fa-directions"></i> Harita</a></div>`}).join(''):'<div class="kyb-empty"><i class="fas fa-search-minus"></i><p>Eşleşen adres bulunamadı.</p></div>';
const titleTxt=()=>flt==='ALL'?'Tüm Kayıt Bölgeleri':`${flt} Kayıt Bölgesi`;
const metaTxt=L=>`${L.length} kayıt listeleniyor`;
const paint=()=>{const box=document.getElementById('kyb-res');if(!box)return;const L=items();box.innerHTML=resHTML(L);const m=document.getElementById('kyb-meta');if(m)m.textContent=metaTxt(L);const t=document.getElementById('kyb-title');if(t)t.textContent=titleTxt()};
const chip=(id,label,f)=>`<button type="button" class="ui-btn ui-btn-ghost kyb-chip${flt===id?' on':''}" data-kyb-f="${E(id)}">${label} <b class="kyb-cn" data-f="${f}"></b></button>`;
const stat=(l,f,c)=>App.stat(l,f,`bg-${c}-50 border-${c}-200 text-${c}-800`);
App.mods.kayit=()=>{regMah();const L=items();
 return App.head('Kayıt Bölgeleri','kayit')
 +`<div class="kyb-top"><span class="kyb-upd"><i class="fas fa-calendar-check"></i> Son Güncelleme: ${E(meta().date||'—')}</span><span class="kyb-updn">${meta().file?'Kaynak: '+E(meta().file):'e-Okul listesi ve tutanak adresleri dahil edilmiştir'}</span></div>`
 +`<div class="ui-stats">${stat('Toplam Kayıt','kyb_all_n','cyan')}${mahs().map((m,i)=>stat(E(mahLabel(m)),'kyb_m_'+i+'_n',COLORS[i%COLORS.length])).join('')}${stat('Tam Kayıt','kyb_tam_n','emerald')}${stat('Bina Bazlı','kyb_kis_n','amber')}${stat('Tutanakla Eklenen','kyb_tut_n','rose')}</div>`
 +App.box('e-Okul Listesinden Güncelle',`<p class="text-xs text-gray-500 mb-3">Kayıt bölgeleri değiştiğinde e-Okul’dan aldığınız <b>E-Kayıt Okul Kontenjanı, Bölgeleri, Öğrenci Sayıları</b> dosyasını (PDF, Excel veya CSV) seçin. Liste tek adımda güncellenir; önce değişiklik özetini görüp onaylarsınız. Tutanakla veya elle eklediğiniz kayıtlar korunur.</p><label class="ui-btn ui-btn-primary" style="cursor:pointer"><i class="fas fa-file-import"></i> Dosya seç ve güncelle<input id="kyb-file" type="file" accept=".pdf,.xlsx,.xls,.csv" class="hidden"></label><span id="kyb-imp" class="kyb-metatxt" style="margin-left:.75rem"></span>`)
 +`<div class="kyb-grid"><div class="kyb-side">`
 +App.box('Adres Sorgula',`<div class="tq"><label class="tq-b"><i class="fas fa-search"></i><input id="kyb-q" class="tq-i" type="search" value="${E(q)}" placeholder="Sokak, cadde veya bina no…" autocomplete="off"></label></div>`)
 +App.box('Mahalle Filtresi',`<div class="kyb-chips">${chip('ALL','Tümü','kyb_all_n')}${mahs().map((m,i)=>chip(m,E(m.charAt(0)+m.slice(1).toLocaleLowerCase('tr')+' Mahallesi'),'kyb_m_'+i+'_n')).join('')}</div>`)
 +`</div><section class="kyb-panel"><div class="kyb-ph"><div><h4 id="kyb-title">${titleTxt()}</h4><p id="kyb-meta" class="kyb-metatxt">${metaTxt(L)}</p></div><span class="kyb-ok"><i class="fas fa-check-circle"></i> VERİ DOĞRULANDI</span></div><div id="kyb-res" class="kyb-res">${resHTML(L)}</div></section></div>`
 +App.box('Kayıt Bölgesi Listesi (düzenlenebilir)',App.tbl('kyb','bg-yellow-200'))};
document.addEventListener('click',e=>{const b=e.target.closest('[data-kyb-f]');if(!b)return;flt=b.dataset.kybF;document.querySelectorAll('[data-kyb-f]').forEach(x=>x.classList.toggle('on',x===b));paint()});
document.addEventListener('change',async e=>{if(e.target.id!=='kyb-file')return;const f=e.target.files[0];e.target.value='';if(!f)return;const st=document.getElementById('kyb-imp'),say=(t,bad)=>{if(st){st.textContent=t;st.style.color=bad?'#dc2626':''}};
 try{say('Dosya okunuyor…');const r=await readFile(f);if(!r.items.length)throw Error('Dosyada kayıt bölgesi satırı bulunamadı. e-Okul’daki “E-Kayıt Okul Kontenjanı, Bölgeleri, Öğrenci Sayıları” raporunu seçtiğinizden emin olun.');say('');apply(r,f.name)}catch(x){say(x?.message||'Dosya okunamadı',true)}});
document.addEventListener('input',e=>{if(e.target.id==='kyb-q'){q=e.target.value;paint()}});
window.addEventListener('hashchange',()=>{flt='ALL';q=''});
})();

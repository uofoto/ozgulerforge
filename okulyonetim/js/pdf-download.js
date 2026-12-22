/* "PDF indir": açık modül sayfasının yalnızca RAPOR içeriğini (başlık, tablolar, özet kutuları, metinler) gerçek bir
   PDF dosyası olarak indirir. Menü, yan panel, butonlar, arama/form kutuları ve ekran görüntüsü alınmaz.
   Çevrimdışı çalışır: jsPDF + autoTable + Türkçe karakter destekli gömülü yazı tipi, ilk tıklamada yüklenir. */
(()=>{
const A=App;
const LIBS=['js/vendor/jspdf.umd.min.js','js/vendor/jspdf.plugin.autotable.min.js','js/vendor/pdf-fonts.js'];
let loading=null;
const loadScript=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no(new Error('Yüklenemedi: '+src));document.head.appendChild(s)});
const load=()=>{
  if(window.jspdf&&window.MNI_PDF_FONTS&&window.jspdf.jsPDF.API.autoTable)return Promise.resolve();
  return loading||(loading=LIBS.reduce((p,src)=>p.then(()=>loadScript(src)),Promise.resolve()).catch(e=>{loading=null;throw e}));
};

/* ---------- içerik toplama (canlı DOM'dan, yalnızca görünen rapor kısmı) ---------- */
const SKIP_TAGS=new Set(['SCRIPT','STYLE','BUTTON','SVG','IFRAME','NOSCRIPT','TEMPLATE','IMG','CANVAS','VIDEO','AUDIO','OPTION','OPTGROUP']);
const SKIP_SEL='.tbar,.tbl-actions,.tbl-save-bar,.tq,.committee-tools,.committee-print,#unified-add-bar,[data-bar],[data-unified-legacy],.rp-head,.no-pdf';
const BLOCK=new Set(['DIV','SECTION','P','FORM','HEADER','FOOTER','ARTICLE','ASIDE','MAIN','NAV','FIELDSET','DL','DD','DT','PRE','BLOCKQUOTE','FIGURE','DETAILS','SUMMARY','LABEL','LEGEND']);
const vis=el=>{try{const c=getComputedStyle(el);return c.display!=='none'&&c.visibility!=='hidden'}catch(e){return true}};
const skipEl=el=>{
  if(SKIP_TAGS.has(el.tagName.toUpperCase())||!vis(el))return true;
  if(el.matches(SKIP_SEL))return true;
  if(el.tagName==='SECTION'){const h=el.querySelector('h4');if(h&&/Bu sayfaya eklenen tablolar/.test(h.textContent))return true}
  return false;
};
const fixDate=v=>/^\d{4}-\d{2}-\d{2}$/.test(v)?v.split('-').reverse().join('.'):v;
const norm=s=>String(s||'').replace(/[ \t\u00a0\r\f\v]+/g,' ').replace(/ *\n */g,'\n').replace(/\n{3,}/g,'\n\n').trim();
function txt(n,inTbl){
  if(n.nodeType===3)return n.nodeValue;
  if(n.nodeType!==1)return '';
  const t=n.tagName.toUpperCase();
  if(skipEl(n))return '';
  if(t==='BR')return '\n';
  if(t==='INPUT'){
    const ty=(n.type||'text').toLowerCase();
    if(['hidden','button','submit','reset','file','image','range','color'].includes(ty)||(!inTbl&&ty==='search'))return '';
    if(ty==='checkbox'||ty==='radio')return n.checked?'✓':'';
    return ty==='date'?fixDate(n.value):n.value;
  }
  if(t==='SELECT'){const o=n.options&&n.options[n.selectedIndex];return o&&o.value!==''&&(inTbl||n.selectedIndex>0)?o.textContent:''}
  if(t==='TEXTAREA')return n.value;
  let s='';n.childNodes.forEach(c=>{s+=txt(c,inTbl)});
  return BLOCK.has(t)||t==='LI'||t==='TR'?' '+s+' ':s;
}

function tableItem(tb,items){
  const trs=[...tb.querySelectorAll('tr')].filter(tr=>tr.closest('table')===tb&&vis(tr)&&!tr.matches(SKIP_SEL));
  const rows=trs.map(tr=>{
    const sec=tr.parentElement.tagName.toUpperCase();
    const cells=[...tr.children].filter(c=>/^T[DH]$/.test(c.tagName.toUpperCase())&&vis(c)).map(c=>({
      t:norm(txt(c,true)),cs:Math.max(1,c.colSpan||1),rs:Math.max(1,c.rowSpan||1),th:c.tagName.toUpperCase()==='TH',btn:!!c.querySelector('button,a'),
      num:/^-?[\d.,]+\s?(₺|TL|%)?$/.test(norm(txt(c,true)))&&!/^0\d/.test(norm(txt(c,true)))}));
    return{sec,cells};
  }).filter(r=>r.cells.length);
  if(!rows.length)return;
  const N=Math.max(...rows.map(r=>r.cells.reduce((a,c)=>a+c.cs,0)));
  /* son sütun yalnızca silme/işlem düğmesiyse rapora alınmaz */
  const lastOf=r=>r.cells.reduce((a,c)=>a+c.cs,0)===N?r.cells[r.cells.length-1]:null;
  const lasts=rows.map(lastOf).filter(Boolean);
  const dropLast=N>1&&lasts.length&&lasts.every(c=>c.cs>1||(c.cs===1&&c.t===''))&&lasts.some(c=>c.cs===1);
  if(dropLast)rows.forEach(r=>{const c=lastOf(r);if(!c)return;if(c.cs>1)c.cs--;else r.cells.pop()});
  const cols=dropLast?N-1:N;
  const live=rows.filter(r=>r.cells.length);
  const head=[],body=[],foot=[];
  let headDone=false;
  live.forEach((r,i)=>{
    const allTh=r.cells.every(c=>c.th);
    if(r.sec==='THEAD'||(!headDone&&i===0&&allTh&&r.sec!=='TFOOT')){head.push(r);if(r.sec!=='THEAD')headDone=true}
    else if(r.sec==='TFOOT')foot.push(r);else body.push(r);
  });
  if(!head.length&&!body.length&&!foot.length)return;
  items.push({k:'t',cols,head,body,foot});
}
function listItem(el,ordered,items){
  let i=0;[...el.children].forEach(li=>{if(li.tagName.toUpperCase()!=='LI'||skipEl(li))return;const t=norm(txt(li,true));if(t)items.push({k:'p',t:(ordered?(++i)+'. ':'• ')+t})});
}
function statItem(el,items){
  const ps=[...el.querySelectorAll('p')].filter(p=>vis(p));
  if(ps.length>=2)items.push({k:'s',a:norm(txt(ps[0])),b:norm(ps.slice(1).map(txt).join(' '))});
  else{const t=norm(txt(el));if(t)items.push({k:'s',a:t,b:''}) }
}
function walk(el,items){
  let buf='';
  const flush=()=>{const t=norm(buf);buf='';if(t)items.push({k:'p',t})};
  el.childNodes.forEach(c=>{
    if(c.nodeType===3){buf+=c.nodeValue;return}
    if(c.nodeType!==1||skipEl(c))return;
    const t=c.tagName.toUpperCase();
    if(/^H[1-6]$/.test(t)){flush();const x=norm(txt(c));if(x)items.push({k:'h',l:+t[1],t:x});return}
    if(t==='TABLE'){flush();tableItem(c,items);return}
    if(t==='UL'||t==='OL'){flush();listItem(c,t==='OL',items);return}
    if(t==='HR'){flush();return}
    if(c.matches('.ui-stat')||(t==='DIV'&&c.children.length===2&&c.children[0].tagName==='P'&&c.children[1].tagName==='P'&&c.children[1].hasAttribute('data-f'))){flush();statItem(c,items);return}
    if(t==='A')return; /* "Geri", "Harita" gibi gezinme/bağlantılar rapor değildir */
    if(t==='FORM'&&!c.querySelector('table'))return; /* giriş/düzenleme formları rapor değildir */
    if(t==='LABEL'&&c.querySelector('input[type=file]'))return;
    if(BLOCK.has(t)){flush();walk(c,items);return}
    buf+=txt(c)+' ';
  });
  flush();
}
function tidy(items){
  /* altında içerik olmayan (ör. yalnızca formun başlığı) başlıkları at */
  return items.filter((it,i)=>{
    if(it.k!=='h'||i===0)return true;
    const nx=items[i+1];
    return !!nx&&!(nx.k==='h'&&nx.l<=it.l);
  });
}
function collectPage(){
  const v=document.getElementById('view'),items=[];
  if(v)walk(v,items);
  return tidy(items);
}
/* Ana sayfa: rapor kısmı "Genel Parasal Durum" bloğudur (modül kartları değil) */
function collectHome(title){
  const items=[{k:'h',l:3,t:title}];
  const sec=document.querySelector('#view table.gt')?.closest('section');
  if(!sec)return items;
  const box=sec.querySelector(':scope > div.hidden');
  if(box)box.classList.remove('hidden'); /* kapalı olsa da rapora girsin */
  try{walk(sec,items)}finally{if(box)box.classList.add('hidden')}
  return tidy(items);
}

/* ---------- PDF üretimi ---------- */
const slug=s=>String(s||'rapor').toLocaleLowerCase('tr').replace(/ç/g,'c').replace(/ğ/g,'g').replace(/ı/g,'i').replace(/ö/g,'o').replace(/ş/g,'s').replace(/ü/g,'u').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'rapor';
const stamp=()=>new Date().toISOString().slice(0,10);
const HS={1:16,2:14,3:14,4:11.5,5:10,6:9.5};
const mmPt=0.3528;

function render(items,title){
  const {jsPDF}=window.jspdf;
  const tables=items.filter(i=>i.k==='t'),maxCols=tables.length?Math.max(...tables.map(t=>t.cols)):0;
  const landscape=maxCols>=6;
  const doc=new jsPDF({orientation:landscape?'landscape':'portrait',unit:'mm',format:'a4',compress:true});
  doc.addFileToVFS('DejaVuCond.ttf',window.MNI_PDF_FONTS.R);doc.addFont('DejaVuCond.ttf','DejaVu','normal');
  doc.addFileToVFS('DejaVuCond-Bold.ttf',window.MNI_PDF_FONTS.B);doc.addFont('DejaVuCond-Bold.ttf','DejaVu','bold');
  doc.addFont('DejaVuCond.ttf','DejaVu','italic');doc.addFont('DejaVuCond-Bold.ttf','DejaVu','bolditalic');
  const PW=doc.internal.pageSize.getWidth(),PH=doc.internal.pageSize.getHeight();
  const ML=10,MR=10,MT=17,MB=14,CW=PW-ML-MR;
  let y=MT;
  const room=h=>{if(y+h>PH-MB){doc.addPage();y=MT}};
  const setF=(size,bold)=>{doc.setFont('DejaVu',bold?'bold':'normal');doc.setFontSize(size)};
  const mk=(c,extra={})=>{
    const o={content:c.t,colSpan:c.cs,rowSpan:c.rs,styles:{...extra}};
    if(c.num)o.styles.halign='right';
    return o;
  };

  let stats=[];
  const flushStats=()=>{
    if(!stats.length)return;
    const body=[];
    for(let i=0;i<stats.length;i+=2){const a=stats[i],b=stats[i+1];body.push([a.a,a.b,b?b.a:'',b?b.b:''])}
    stats=[];
    doc.autoTable({startY:y,body,theme:'grid',margin:{left:ML,right:MR,top:MT,bottom:MB},
      styles:{font:'DejaVu',fontSize:9,cellPadding:1.6,lineColor:[203,213,225],lineWidth:.15,textColor:[30,41,59],overflow:'linebreak'},
      tableWidth:CW,columnStyles:{0:{fillColor:[241,245,249],cellWidth:CW*.31},1:{halign:'right',fontStyle:'bold',cellWidth:CW*.19},2:{fillColor:[241,245,249],cellWidth:CW*.31},3:{halign:'right',fontStyle:'bold',cellWidth:CW*.19}}});
    y=doc.lastAutoTable.finalY+4;
  };

  items.forEach(it=>{
    if(it.k!=='s')flushStats();
    if(it.k==='s'){stats.push(it);return}
    if(it.k==='h'){
      const fs=HS[it.l]||11;
      setF(fs,true);const L=doc.splitTextToSize(it.t,CW),h=L.length*fs*mmPt*1.3;
      room(h+14);y+=it.l<=3&&y>MT+1?2:1;
      setF(fs,true);doc.setTextColor(15,23,42);doc.text(L,ML,y+fs*mmPt);y+=h+1.5;return;
    }
    if(it.k==='p'){
      const fs=9;setF(fs,false);doc.setTextColor(51,65,85);
      const L=doc.splitTextToSize(it.t,CW),lh=fs*mmPt*1.35;
      L.forEach(line=>{room(lh);doc.text(line,ML,y+fs*mmPt);y+=lh});
      y+=1.2;return;
    }
    if(it.k==='t'){
      const c=it.cols,fs=c<=4?9:c<=6?8.5:c<=8?8:c<=11?7:6;
      const conv=(rows,extra)=>rows.map(r=>{
        const solo=r.cells.length===1&&r.cells[0].cs>=Math.max(2,c);
        return r.cells.map(x=>mk(x,solo?{fontStyle:'bold',halign:'center',fillColor:[241,245,249],...extra}:extra));
      });
      doc.autoTable({startY:y,head:conv(it.head,{}),body:conv(it.body,{}),foot:conv(it.foot,{}),theme:'grid',
        showHead:'everyPage',showFoot:'lastPage',rowPageBreak:'avoid',margin:{left:ML,right:MR,top:MT,bottom:MB},
        styles:{font:'DejaVu',fontSize:fs,cellPadding:1.3,lineColor:[148,163,184],lineWidth:.15,textColor:[15,23,42],overflow:'linebreak',valign:'middle'},
        headStyles:{fillColor:[224,242,254],textColor:[12,74,110],fontStyle:'bold',halign:'center'},
        footStyles:{fillColor:[254,243,199],textColor:[15,23,42],fontStyle:'bold'},
        alternateRowStyles:{fillColor:[248,250,252]}});
      y=doc.lastAutoTable.finalY+5;
    }
  });
  flushStats();

  /* her sayfaya üst bilgi + alt bilgi */
  const school=(A.schoolName&&A.schoolName())||'Mustafa Necati İlkokulu',date=new Date().toLocaleDateString('tr-TR');
  const n=doc.getNumberOfPages();
  for(let i=1;i<=n;i++){
    doc.setPage(i);
    setF(8.5,true);doc.setTextColor(30,41,59);doc.text(school,ML,10);
    setF(8,false);doc.setTextColor(100,116,139);doc.text('Oluşturulma: '+date,PW-MR,10,{align:'right'});
    doc.setDrawColor(148,163,184);doc.setLineWidth(.2);doc.line(ML,12,PW-MR,12);
    setF(7.5,false);doc.setTextColor(100,116,139);
    doc.text(String(title||'').slice(0,110),ML,PH-6);
    doc.text('Sayfa '+i+' / '+n,PW-MR,PH-6,{align:'right'});
  }
  return doc;
}

async function build(items,title,fileTitle){
  if(!items.some(i=>i.k!=='p'||i.t)){A.toast('PDF için içerik bulunamadı');return}
  A.toast('PDF hazırlanıyor…');
  try{
    await load();
    const doc=render(items,title);
    doc.save(`${slug(fileTitle||title)}-${stamp()}.pdf`);
    A.toast('PDF indirildi');
  }catch(e){
    console.error('PDF oluşturma hatası:',e);
    A.toast('PDF oluşturulamadı. İnternet yoksa sayfa bir kez çevrimiçi açılmalı; lütfen yeniden deneyin.');
  }
}

/* Açık sayfanın raporunu PDF olarak indirir */
A.downloadPdf=()=>{
  if(A.cur==='home'){const t='Ana Sayfa - Genel Parasal Durum';return build(collectHome(t),t,t)}
  const items=collectPage();
  const h=items.find(i=>i.k==='h');
  const title=h?h.t:(A.cur==='home'?'Ana Sayfa':String(A.cur||'Rapor'));
  /* başlık yoksa ilk sıraya ekle */
  if(!h)items.unshift({k:'h',l:3,t:title});
  return build(items,title,title);
};
/* Hazır başlık + tablo verisinden (ör. Sınıf Ziyaretleri çerçevesi) PDF indirir */
A.downloadPdfTable=(title,headers,rows)=>{
  const cell=(t,th)=>({t:String(t??''),cs:1,rs:1,th:!!th,btn:false,num:/^-?[\d.,]+$/.test(String(t??''))});
  const items=[{k:'h',l:3,t:title},{k:'t',cols:headers.length,head:[{sec:'THEAD',cells:headers.map(h=>cell(h,1))}],body:rows.map(r=>({sec:'TBODY',cells:r.map(x=>cell(x))})),foot:[]}];
  return build(items,title,title);
};
A._pdfCollect=collectPage; /* test / hata ayıklama */
})();

/* Dışa aktarma ve paylaşma: Excel (.xlsx), PDF (yazdır → PDF), WhatsApp, e-posta, dosya olarak paylaş. Tamamen çevrimdışı çalışır. */
(()=>{
const A=App,view=()=>document.getElementById('view');
const XM='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const slug=s=>s.toLocaleLowerCase('tr').replace(/ç/g,'c').replace(/ğ/g,'g').replace(/ı/g,'i').replace(/ö/g,'o').replace(/ş/g,'s').replace(/ü/g,'u').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const stamp=()=>new Date().toISOString().slice(0,10);
const title=()=>{if(A.cur==='home')return 'Ana Sayfa - Genel Parasal Durum';const h=view().querySelector('h3');return h?h.textContent.trim():'Rapor'};
const colL=n=>{let s='';n++;while(n){const m=(n-1)%26;s=String.fromCharCode(65+m)+s;n=Math.floor((n-1)/26)}return s};
const sheetName=(t,used)=>{let n=t.replace(/[\\\/\?\*\[\]:]/g,' ').replace(/\s+/g,' ').trim().slice(0,28)||'Sayfa';let b=n,i=2;while(used.has(n.toLowerCase()))n=b.slice(0,26)+' '+i++;used.add(n.toLowerCase());return n};
const val=f=>{try{return A.fx[f]()}catch(e){return 0}};
const fmt=(f,v)=>f.endsWith('_n')?String(v):A.TR(v);

/* sayfadaki bilgileri topla */
function collect(){
  const v=view();
  const stats=[...v.querySelectorAll('p[data-f]')].filter(p=>!p.dataset.f.startsWith('t:')).map(p=>{
    const f=p.dataset.f,g=p.dataset.g;return{l:(g?g+' - ':'')+p.previousElementSibling.textContent.trim(),f,v:val(f)}});
  const genel=[...v.querySelectorAll('tr')].filter(tr=>tr.querySelector('td[data-f^="g_"]')).map(tr=>{
    const td=[...tr.querySelectorAll('td')],lab=tr.querySelector('.font-semibold');
    return{name:(lab||td[0]).textContent.trim(),on:!!(tr.querySelector('input')||{}).checked,i:val(td[1].dataset.f),o:val(td[2].dataset.f),k:val(td[3].dataset.f)}});
  const tables=[...v.querySelectorAll('[data-add]')].map(b=>{const id=b.dataset.add,sec=b.closest('section');
    return{id,cols:A.cfg[id],rows:A.rows(id),title:sec?sec.querySelector('h4').textContent.trim():id}});
  const info=[...v.querySelectorAll('[data-info]')].map(e=>e.dataset.info.split('|'));
  return{title:title(),stats,genel,tables,info};
}

function buildWb(){
  const d=collect(),wb=XLSX.utils.book_new(),used=new Set();
  if(d.stats.length){
    const rows=[[d.title],[],['Kalem','Değer']];
    d.stats.forEach(s=>rows.push([s.l,typeof s.v==='string'?s.v:{t:'n',v:s.v,z:s.f.endsWith('_n')?'0':'#,##0.00 "₺"'}]));
    const ws=XLSX.utils.aoa_to_sheet(rows);ws['!cols']=[{wch:44},{wch:18}];XLSX.utils.book_append_sheet(wb,ws,sheetName('Özet',used));
  }
  if(d.info.length){
    const rows=[['Servis Kaptanları'],['Servis','Plaka','Kaptan Adı Soyadı','Telefon'],...d.info.map(a=>a.map(x=>x||null))];
    const ws=XLSX.utils.aoa_to_sheet(rows);ws['!cols']=[{wch:14},{wch:16},{wch:28},{wch:18}];XLSX.utils.book_append_sheet(wb,ws,sheetName('Servis Kaptanları',used));
  }
  if(d.genel.length){
    const n=z=>({t:'n',v:z,z:'#,##0.00 "₺"'});
    const rows=[['Genel Parasal Durum'],['Kaynak','Girdi','Çıktı','Kalan','Toplama dahil']];
    d.genel.forEach(g=>rows.push([g.name,n(g.i),n(g.o),n(g.k),g.on?'Evet':'Hayır']));
    const ws=XLSX.utils.aoa_to_sheet(rows);ws['!cols']=[{wch:36},{wch:16},{wch:16},{wch:16},{wch:14}];XLSX.utils.book_append_sheet(wb,ws,sheetName('Genel Durum',used));
  }
  d.tables.forEach(t=>{
    const cols=t.cols,data=t.rows,aoa=[[t.title],cols.map(c=>c.l)];
    data.forEach(r=>aoa.push(cols.map((c,i)=>{const x=r[i];
      if(c.t==='money')return x===''||x==null?null:{t:'n',v:A.P(x),z:'#,##0.00 "₺"'};
      if(c.t==='num')return x===''||x==null?null:{t:'n',v:A.P(x)};
      return x===''||x==null?null:String(x)})));
    const ws=XLSX.utils.aoa_to_sheet(aoa),first=3,last=Math.max(2+data.length,3);
    cols.forEach((c,i)=>{if(i===0||!c.s)return;const L=colL(i);
      ws[L+(last+1)]={t:'n',f:`SUM(${L}${first}:${L}${last})`,v:A.sum(t.id,c.k),z:c.t==='money'?'#,##0.00 "₺"':'0'}});
    ws['A'+(last+1)]={t:'s',v:'TOPLAM'};
    ws['!ref']=`A1:${colL(cols.length-1)}${last+1}`;
    ws['!cols']=cols.map(c=>({wch:c.t==='text'?(['acik','harcama','not','fatura','hesap'].includes(c.k)?38:22):18}));
    ws['!merges']=[{s:{r:0,c:0},e:{r:0,c:cols.length-1}}];
    XLSX.utils.book_append_sheet(wb,ws,sheetName(t.title,used));
  });
  if(!d.tables.length){
    const lines=(view()?.innerText||'').split(/\n+/).map(x=>x.trim()).filter(Boolean);
    if(lines.length){const ws=XLSX.utils.aoa_to_sheet([['Sayfa içeriği'],...lines.map(x=>[x])]);ws['!cols']=[{wch:90}];XLSX.utils.book_append_sheet(wb,ws,sheetName('Sayfa içeriği',used))}
  }
  return wb;
}
const fname=()=>`${slug(title())}-${stamp()}.xlsx`;

function xlsx(){
  if(!window.XLSX){A.toast('Excel modülü yüklenemedi');return}
  const wb=buildWb();
  if(!wb.SheetNames.length){A.toast('Dışa aktarılacak veri yok');return}
  XLSX.writeFile(wb,fname());A.toast('Excel dosyası indirildi');
}

function word(){
  if(!A.exportDocxTable){A.toast('Word dışa aktarma modülü yüklenemedi');return}
  const d=collect(),rows=[];
  d.stats.forEach(s=>rows.push(['Özet','',s.l,fmt(s.f,s.v)]));
  d.info.forEach((group,i)=>group.forEach((v,j)=>rows.push(['Bilgi',i+1,`Alan ${j+1}`,v])));
  d.genel.forEach((g,i)=>[['Kaynak',g.name],['Girdi',A.TR(g.i)],['Çıktı',A.TR(g.o)],['Kalan',A.TR(g.k)]].forEach(([k,v])=>rows.push(['Genel durum',i+1,k,v])));
  d.tables.forEach(t=>t.rows.forEach((r,ri)=>t.cols.forEach((c,ci)=>rows.push([t.title,ri+1,c.l,r[ci]??'']))));
  if(!d.tables.length){
    const lines=(view()?.innerText||'').split(/\n+/).map(x=>x.trim()).filter(Boolean);
    lines.forEach((line,i)=>rows.push(['Sayfa içeriği',i+1,'',line]));
  }
  if(!rows.length){A.toast('Word dosyasına aktarılacak içerik yok');return}
  try{A.exportDocxTable(title(),['Bölüm','Kayıt','Alan','Değer'],rows);A.toast('Word dosyası indirildi');}
  catch(e){console.error('Word dışa aktarma hatası:',e);A.toast('Word dosyası oluşturulamadı. Lütfen yeniden deneyin.');}
}

function pdf(){
  const old=document.title;document.title=`${slug(title())}-${stamp()}`;
  const back=()=>{document.title=old;window.removeEventListener('afterprint',back)};
  window.addEventListener('afterprint',back);
  A.toast('Yazdırma penceresinde "PDF olarak kaydet" seçin');
  setTimeout(()=>window.print(),300);
}

/* paylaşılacak düz metin (üst sınırlı; devamı için dosya paylaşılır) */
function text(max,mask){
  const pn=makeMasker(),d=collect(),L=[`${d.title.toUpperCase()}`,`Mustafa Necati İlkokulu - ${new Date().toLocaleDateString('tr-TR')}`,''];
  d.stats.forEach(s=>L.push(`${s.l}: ${fmt(s.f,s.v)}`));
  if(d.info.length){L.push('','Servis kaptanları (plaka | kaptan | telefon):');d.info.forEach(a=>L.push(`${a[0]}: ${a[1]||'-'} | ${mask?pn.name(a[2]):(a[2]||'-')} | ${mask?(a[3]?'***':'-'):(a[3]||'-')}`))}
  if(d.genel.length){L.push('','Kaynaklar (girdi | çıktı | kalan):');d.genel.forEach(g=>L.push(`${g.on?'':'(toplam dışı) '}${g.name}: ${A.TR(g.i)} | ${A.TR(g.o)} | ${A.TR(g.k)}`))}
  d.tables.forEach(t=>{L.push('','■ '+t.title);
    const tot=t.cols.map(c=>c.s?`${c.l}: ${c.t==='money'?A.TR(A.sum(t.id,c.k)):A.sum(t.id,c.k)}`:null).filter(Boolean);
    if(tot.length)L.push('TOPLAM → '+tot.join(' | '))});
  let out=L.join('\n'),cut=false;
  for(const t of d.tables){
    const lines=[];
    t.rows.forEach((r,i)=>{const cells=t.cols.map((c,j)=>{const x=r[j];if(x===''||x==null)return '';if(mask&&c.t==='text'){const m=pn.cell(c.l,x);if(m!==null)return m}return c.t==='money'?A.M(x):x}).filter(Boolean);if(cells.length)lines.push(`${i+1}) ${cells.join(' | ')}`)});
    if(!lines.length)continue;
    const blk=`\n\n— ${t.title} —\n`;
    if(out.length+blk.length>max){cut=true;break}
    out+=blk;
    for(const ln of lines){if(out.length+ln.length+1>max){cut=true;break}out+=ln+'\n'}
    if(cut)break;
  }
  if(cut)out=out.trimEnd()+'\n…(devamı için Excel/PDF paylaşın)';
  return out.trim();
}
/* kişisel veri maskeleme: ad-soyad sütunları "Kişi-N", telefon/TC/IBAN sütunları *** olur */
function makeMasker(){
  const map=new Map();
  const name=v=>{v=String(v||'').trim();if(!v)return '-';if(!map.has(v))map.set(v,'Kişi-'+(map.size+1));return map.get(v)};
  const NAME=/ad[ıi]?\s*soyad|öğrenci|ogrenci|veli|anne|baba|isim|kaptan|personel|öğretmen|ogretmen/,NUM=/tel|gsm|\btc\b|kimlik|iban|hesap\s*no/;
  const cell=(label,v)=>{label=String(label||'').toLocaleLowerCase('tr');return NUM.test(label)?'***':(NAME.test(label)&&!/say[ıi]|sınıf|sinif|tutar|ücret|ucret/.test(label)?name(v):null)};
  return{name,cell};
}
const b64url=str=>{const b=new TextEncoder().encode(str);let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode.apply(null,b.subarray(i,i+8192));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
const OFORGE_URL='https://ozgulerforge.com.tr/ai/';/* Oforge AI'nın yayın adresi farklıysa burayı değiştirin */
function askOforge(){
  const old=document.getElementById('oforge-ask');if(old)old.remove();
  const box=document.createElement('div');box.id='oforge-ask';
  box.style.cssText='position:fixed;inset:0;z-index:60;background:rgba(15,23,42,.55);display:flex;align-items:center;justify-content:center;padding:16px';
  box.innerHTML='<div style="background:#fff;border-radius:16px;max-width:560px;width:100%;max-height:88vh;display:flex;flex-direction:column;padding:18px;gap:10px;box-shadow:0 20px 50px rgba(0,0,0,.3)">'
    +'<h4 style="font-weight:700;font-size:15px">Oforge AI\'ya gönder</h4>'
    +'<p style="font-size:12px;color:#475569">Bu sayfanın verisi Oforge AI\'ya (yapay zekâ servisi) aktarılacak. Gönderilen metni aşağıdan kontrol edin; Oforge\'da sorunuzu yazıp siz göndereceksiniz.</p>'
    +'<label style="font-size:12px;display:flex;gap:8px;align-items:center"><input type="checkbox" id="oa-mask" checked> Kişi adlarını ve telefon/TC/IBAN bilgilerini gizle</label>'
    +'<textarea id="oa-text" readonly style="flex:1;min-height:200px;font-size:11px;border:1px solid #cbd5e1;border-radius:10px;padding:8px;resize:none"></textarea>'
    +'<div style="display:flex;gap:8px;justify-content:flex-end"><button id="oa-cancel" class="tb tb-s" type="button">Vazgeç</button><button id="oa-go" class="tb tb-m" type="button"><i class="fas fa-paper-plane"></i>Oforge AI\'da aç</button></div></div>';
  document.body.appendChild(box);
  const ta=box.querySelector('#oa-text'),ck=box.querySelector('#oa-mask');
  const fill=()=>{ta.value=text(20000,ck.checked)};fill();ck.onchange=fill;
  const close=()=>box.remove();
  box.querySelector('#oa-cancel').onclick=close;box.addEventListener('click',e=>{if(e.target===box)close()});
  box.querySelector('#oa-go').onclick=()=>{
    const payload=b64url(JSON.stringify({title:title(),text:ta.value}));
    close();window.open(OFORGE_URL+'#ask='+payload,'_blank','noopener');
  };
}
function wa(){window.open('https://wa.me/?text='+encodeURIComponent(text(3500)),'_blank')}
function mail(){const a=document.createElement('a');a.href='mailto:?subject='+encodeURIComponent(App.schoolName()+' - '+title())+'&body='+encodeURIComponent(text(1800));a.click()}
async function fileShare(){
  if(!window.XLSX){A.toast('Excel modülü yüklenemedi');return}
  try{
    const buf=XLSX.write(buildWb(),{bookType:'xlsx',type:'array'}),f=new File([buf],fname(),{type:XM});
    await navigator.share({files:[f],title:title(),text:title()});
  }catch(e){if(e&&e.name!=='AbortError')A.toast('Dosya paylaşılamadı')}
}
const canFile=()=>{try{return !!(navigator.canShare&&navigator.canShare({files:[new File(['x'],'a.xlsx',{type:XM})]}))}catch(e){return false}};

A.bar=()=>{
  const uploadAttrs=A.importRecordRoutes?.includes(A.cur)
    ?kind=>`data-page-import="${A.esc(A.cur)}" data-import-kind="${kind}"`
    :kind=>`data-pta-import="${A.esc(A.cur)}" data-import-kind="${kind}"`;
  return `<div class="tbar" data-bar="1" aria-label="Dosya işlemleri"><button data-exp="pdf" class="tb tb-p"><i class="fas fa-file-pdf"></i>PDF Yazdır</button><button data-exp="word" class="tb tb-word"><i class="fas fa-file-word"></i>Word indir</button><button data-exp="xlsx" class="tb tb-x"><i class="fas fa-file-excel"></i>Excel indir</button><button data-sh="wa" class="tb tb-w"><i class="fab fa-whatsapp"></i>WhatsApp</button><button data-sh="oforge" class="tb tb-m"><i class="fas fa-wand-magic-sparkles"></i>Oforge AI</button><span class="tbar-sep" aria-hidden="true"></span><button ${uploadAttrs('excel')} class="tb tb-p"><i class="fas fa-file-import"></i>Excel yükle</button><button ${uploadAttrs('word')} class="tb tb-p"><i class="fas fa-file-import"></i>Word yükle</button></div>`;
};

// Yazdırırken giriş kutularını düz metne çevir (uzun açıklamalar kesilmesin)
window.addEventListener('beforeprint',()=>{
  document.querySelectorAll('#view input[data-t]').forEach(i=>{
    const s=document.createElement('span');s.className='pv '+i.className;s.textContent=i.value;s.style.display='block';s.style.padding='2px 6px';
    i.style.display='none';i.after(s)});
});
window.addEventListener('afterprint',()=>{
  document.querySelectorAll('#view .pv').forEach(s=>s.remove());
  document.querySelectorAll('#view input[data-t]').forEach(i=>i.style.display='');
});

document.addEventListener('click',e=>{
  const b=e.target.closest('[data-exp]');if(b){if(A.cur==='ziyaret'){document.getElementById('ziyaretFrame')?.contentWindow?.postMessage({type:'mni-ziyaret-export',format:b.dataset.exp},'*')}else b.dataset.exp==='xlsx'?xlsx():b.dataset.exp==='word'?word():pdf();return}
  const s=e.target.closest('[data-sh]');if(s){const k=s.dataset.sh;k==='wa'?wa():k==='oforge'?askOforge():k==='mail'?mail():fileShare()}
});
window.addEventListener('message',e=>{
  const frame=document.getElementById('ziyaretFrame');if(A.cur!=='ziyaret'||!frame||e.source!==frame.contentWindow||e.data?.type!=='mni-ziyaret-export-data')return;
  const {format,title,headers,rows}=e.data;if(!Array.isArray(headers)||!Array.isArray(rows))return;
  if(format==='xlsx'){
    if(!window.XLSX){A.toast('Excel modülü yüklenemedi');return}
    const wb=XLSX.utils.book_new(),ws=XLSX.utils.aoa_to_sheet([headers,...rows]);XLSX.utils.book_append_sheet(wb,ws,'Sınıf Ziyaretleri');
    XLSX.writeFile(wb,`${slug(title)}-${stamp()}.xlsx`);A.toast('Excel dosyası indirildi');
  }else if(format==='word'){
    if(!A.exportDocxTable){A.toast('Word dışa aktarma modülü yüklenemedi');return}
    try{A.exportDocxTable(`${title} · ${stamp()}`,headers,rows);A.toast('Word dosyası indirildi');}catch(error){console.error('Word dışa aktarma hatası:',error);A.toast('Word dosyası oluşturulamadı. Lütfen yeniden deneyin.');}
  }
});
A.exportXlsx=xlsx;A.exportPdf=pdf;A.exportWord=word;
})();

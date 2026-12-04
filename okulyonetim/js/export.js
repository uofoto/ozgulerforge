/* Dışa aktarma: Excel (.xlsx, formüllü toplamlarla) ve PDF (yazdır → PDF olarak kaydet). Tamamen çevrimdışı çalışır. */
(()=>{
const A=App,view=()=>document.getElementById('view');
const slug=s=>s.toLocaleLowerCase('tr').replace(/ç/g,'c').replace(/ğ/g,'g').replace(/ı/g,'i').replace(/ö/g,'o').replace(/ş/g,'s').replace(/ü/g,'u').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const stamp=()=>new Date().toISOString().slice(0,10);
const title=()=>{const h=view().querySelector('h3');return h?h.textContent.trim():'Rapor'};
const colL=n=>{let s='';n++;while(n){const m=(n-1)%26;s=String.fromCharCode(65+m)+s;n=Math.floor((n-1)/26)}return s};
const sheetName=(t,used)=>{let n=t.replace(/[\\\/\?\*\[\]:]/g,' ').replace(/\s+/g,' ').trim().slice(0,28)||'Sayfa';let b=n,i=2;while(used.has(n.toLowerCase()))n=b.slice(0,26)+' '+i++;used.add(n.toLowerCase());return n};

function xlsx(){
  if(!window.XLSX){A.toast('Excel modülü yüklenemedi');return}
  const wb=XLSX.utils.book_new(),used=new Set();
  const ids=[...view().querySelectorAll('[data-add]')].map(e=>e.dataset.add);
  // Özet sayfası (üstteki kutulardaki otomatik toplamlar)
  const stats=[...view().querySelectorAll('p[data-f]')].filter(p=>!p.dataset.f.startsWith('t:'));
  if(stats.length){
    const rows=[[title()],[],['Kalem','Değer']];
    stats.forEach(p=>{const f=p.dataset.f;let v=0;try{v=A.fx[f]()}catch(e){}
      rows.push([p.previousElementSibling.textContent.trim(),{t:'n',v,z:f.endsWith('_n')?'0':'#,##0.00 "₺"'}])});
    const ws=XLSX.utils.aoa_to_sheet(rows);ws['!cols']=[{wch:34},{wch:18}];XLSX.utils.book_append_sheet(wb,ws,sheetName('Özet',used));
  }
  ids.forEach(id=>{
    const cols=A.cfg[id],data=A.rows(id),sec=view().querySelector(`[data-add="${id}"]`).closest('section');
    const t=sec?sec.querySelector('h4').textContent.trim():id;
    const aoa=[[t],cols.map(c=>c.l)];
    data.forEach(r=>aoa.push(cols.map((c,i)=>{const v=r[i];
      if(c.t==='money')return v===''||v==null?null:{t:'n',v:A.P(v),z:'#,##0.00 "₺"'};
      if(c.t==='num')return v===''||v==null?null:{t:'n',v:A.P(v)};
      return v===''||v==null?null:String(v)})));
    const ws=XLSX.utils.aoa_to_sheet(aoa),first=3,last=Math.max(2+data.length,3);
    const tot=['TOPLAM'];
    cols.forEach((c,i)=>{if(i===0)return;
      if(c.s){const v=A.sum(id,c.k),L=colL(i);
        ws[L+(last+1)]={t:'n',f:`SUM(${L}${first}:${L}${last})`,v,z:c.t==='money'?'#,##0.00 "₺"':'0'}}});
    ws['A'+(last+1)]={t:'s',v:'TOPLAM'};
    ws['!ref']=`A1:${colL(cols.length-1)}${last+1}`;
    ws['!cols']=cols.map(c=>({wch:c.t==='text'?(c.k==='acik'||c.k==='harcama'||c.k==='not'?38:22):18}));
    ws['!merges']=[{s:{r:0,c:0},e:{r:0,c:cols.length-1}}];
    XLSX.utils.book_append_sheet(wb,ws,sheetName(t,used));
  });
  if(!wb.SheetNames.length){A.toast('Dışa aktarılacak tablo yok');return}
  XLSX.writeFile(wb,`${slug(title())}-${stamp()}.xlsx`);A.toast('Excel dosyası indirildi');
}

function pdf(){
  const old=document.title;document.title=`${slug(title())}-${stamp()}`;
  const back=()=>{document.title=old;window.removeEventListener('afterprint',back)};
  window.addEventListener('afterprint',back);
  A.toast('Yazdırma penceresinde "PDF olarak kaydet" seçin');
  setTimeout(()=>window.print(),300);
}

// Yazdırırken giriş kutularını düz metne çevir (uzun açıklamalar kesilmesin)
window.addEventListener('beforeprint',()=>{
  document.querySelectorAll('#view input[data-t]').forEach(i=>{
    const s=document.createElement('span');s.className='pv '+i.className;s.textContent=i.value;s.style.display='block';s.style.padding='2px 6px';
    i.style.display='none';i.after(s)});
  const rb=document.getElementById('refbox');if(rb)rb.classList.add('hidden');
});
window.addEventListener('afterprint',()=>{
  document.querySelectorAll('#view .pv').forEach(s=>s.remove());
  document.querySelectorAll('#view input[data-t]').forEach(i=>i.style.display='');
});

document.addEventListener('click',e=>{const b=e.target.closest('[data-exp]');if(!b)return;
  b.dataset.exp==='xlsx'?xlsx():pdf()});
A.exportXlsx=xlsx;A.exportPdf=pdf;
})();

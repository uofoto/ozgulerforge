(()=>{const C=App.C, esc=App.esc;
/* OKUL REHBERLİK: iki kart → kartı açınca ilgili liste */
const TED=[];
App.defTable('rht',[C('tc','T.C NO'),C('ad','ADI SOYADI'),C('sinif','SINIFI'),C('tur','TEDBİR TÜRÜ'),C('tarih','TEDBİR TARİHİ VE SAYISI'),C('mahkeme','KARARI VEREN MAHKEME'),C('gorev','GÖREV KİME VERİLDİ'),C('ogr','ÖĞRETMENİN İSMİ'),C('acik','AÇIKLAMA')],TED);
const KAY=[].map(r=>r.map(String));
App.defTable('rhk',[C('no','OKUL NO'),C('sinif','SINIFI'),C('ad','ÖĞRENCİNİN ADI SOYADI'),C('tani','TANISI')],KAY);
const cnt=(id,i)=>App.rows(id).filter(r=>String(r[i]||'').trim()).length;
App.fx.rht_n=()=>cnt('rht',1);App.fx.rhk_n=()=>cnt('rhk',2);
const CARDS=[['rehberlik1','Eğitim ve Danışmanlık Tedbiri','Mahkeme kararıyla tedbir uygulanan öğrenciler','rht_n','gavel','#0ea5e9'],['rehberlik2','Kaynaştırma Öğrenciler','Kaynaştırma eğitimi alan öğrenci listesi','rhk_n','hands-helping','#10b981']];
App.mods.rehberlik=()=>App.head('Okul Rehberlik','rehberlik')
+`<div class="svg">${CARDS.map(c=>`<div class="svc" data-go="${c[0]}" role="link" tabindex="0" style="--c:${c[5]}"><div class="svc-top"><span class="svc-ic"><i class="fas fa-${c[4]}"></i></span><span class="svc-t">${esc(c[1])}</span><span class="svc-n"><i class="fas fa-user-graduate"></i> <b data-f="${c[3]}"></b> öğrenci</span></div><p class="svc-tel">${c[2]}</p><div class="svc-foot"><span class="svc-go">Listeyi gör <i class="fas fa-chevron-right"></i></span></div></div>`).join('')}</div>`;
App.mods.rehberlik1=()=>App.head('Eğitim-Danışmanlık Tedbiri Öğrencileri Listesi','rht','rehberlik')
+`<div class="ui-stats">${App.stat('Listedeki Öğrenci Sayısı','rht_n','bg-cyan-50 border-cyan-200 text-cyan-800')}</div>`
+App.box('Eğitim-Danışmanlık Tedbiri Öğrencileri Listesi','<div class="rh-wrap">'+App.tbl('rht','bg-gray-200')+'</div>');
App.mods.rehberlik2=()=>App.head('Kaynaştırma Öğrenci Listesi','rhk','rehberlik')
+`<div class="ui-stats">${App.stat('Kaynaştırma Öğrenci Sayısı','rhk_n','bg-cyan-50 border-cyan-200 text-cyan-800')}</div>`
+App.box('Kaynaştırma Öğrenci Listesi',App.tbl('rhk','bg-yellow-200'));
})();

// Kart navigasyonu ve rehberlik listeleri için dosyadan aktarım
(()=>{
 const A=App, esc=A.esc;
 async function readDocxRows(buffer){
  if(typeof DecompressionStream==='undefined')throw new Error('Bu tarayıcı Word dosyası okumayı desteklemiyor.');
  const u=new Uint8Array(buffer),dv=new DataView(buffer);let eocd=-1;
  for(let i=u.length-22;i>=Math.max(0,u.length-65558);i--){if(dv.getUint32(i,true)===0x06054b50){eocd=i;break;}}
  if(eocd<0)throw new Error('Geçerli bir DOCX dosyası değil.');
  const count=dv.getUint16(eocd+10,true),start=dv.getUint32(eocd+16,true);let pos=start,xml='';
  for(let i=0;i<count;i++){
   if(dv.getUint32(pos,true)!==0x02014b50)break;
   const method=dv.getUint16(pos+10,true),csize=dv.getUint32(pos+20,true),nlen=dv.getUint16(pos+28,true),elen=dv.getUint16(pos+30,true),clen=dv.getUint16(pos+32,true),off=dv.getUint32(pos+42,true);
   const name=new TextDecoder().decode(u.slice(pos+46,pos+46+nlen));
   if(name==='word/document.xml'){
    const ln=dv.getUint16(off+26,true),le=dv.getUint16(off+28,true),begin=off+30+ln+le,compressed=u.slice(begin,begin+csize);
    if(method===0)xml=new TextDecoder().decode(compressed);
    else if(method===8){const stream=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate-raw'));xml=await new Response(stream).text();}
    else throw new Error('Word dosyasının sıkıştırma biçimi desteklenmiyor.');
    break;
   }
   pos+=46+nlen+elen+clen;
  }
  if(!xml)throw new Error('Word dosyasında tablo bulunamadı.');
  const doc=new DOMParser().parseFromString(xml,'application/xml');
  const table=doc.getElementsByTagName('w:tbl')[0];if(!table)throw new Error('Word belgesinde aktarılabilir tablo bulunamadı.');
  return Array.from(table.getElementsByTagName('w:tr')).map(tr=>Array.from(tr.getElementsByTagName('w:tc')).map(tc=>Array.from(tc.getElementsByTagName('w:t')).map(t=>t.textContent||'').join(''))).filter(r=>r.length);
 }
 document.addEventListener('click',e=>{
  const card=e.target.closest('[data-go]');
  if(card){location.hash='#/'+card.dataset.go;return;}
  const imp=e.target.closest('[data-rh-import]');
  if(imp){
   const id=imp.dataset.rhImport;
   let input=document.getElementById('rh-import-file');
   if(!input){input=document.createElement('input');input.type='file';input.id='rh-import-file';input.accept='.xlsx,.xls,.csv,.docx,.pdf,.png,.jpg,.jpeg,.webp';input.hidden=true;document.body.appendChild(input);}
   input.dataset.table=id;input.click();
  }
 });
 document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('[data-go]')){e.preventDefault();location.hash='#/'+e.target.dataset.go;}});
 document.addEventListener('change',async e=>{
  if(e.target.id!=='rh-import-file'||!e.target.files?.length)return;
  const file=e.target.files[0],id=e.target.dataset.table;e.target.value='';
  try{
   if(!A.readImportFile)throw new Error('Akıllı belge aktarım modülü yüklenemedi.');
   const rows=await A.readImportFile(file);
   if(!rows.length)throw new Error('Dosyada aktarılabilir satır bulunamadı.');
   const cols=A.cfg[id], heads=rows[0].map(x=>String(x||'').toLocaleLowerCase('tr-TR'));
   const norm=x=>String(x||'').toLocaleLowerCase('tr-TR').replace(/[^a-z0-9çğıöşü]/g,'');
   const aliases={no:['okulno','ogrencino','numara'],tani:['tanisi','ozelgereksinim','engel'],tc:['tcno','kimlikno','tckimlikno'],ad:['adsoyad','ogrenciadi','ogrencininad soyadi','adi soyadi','adsoyadi'],sinif:['sinif','sube'],tur:['tedbirturu','tur'],tarih:['tedbir tarihi','tarihvesayisi','karartarihi'],mahkeme:['mahkeme','karariverenmahkeme'],gorev:['gorev','gorevkim everildi'],ogr:['ogretmen','ogretmeninismi'],acik:['aciklama','not']};
   const mapping=cols.map(c=>{const h=norm(c.l),key=c.k;let ix=heads.findIndex(v=>norm(v)===h||norm(v)===norm(key)||(aliases[key]||[]).some(a=>norm(v).includes(norm(a))));return ix;});
   const hasHeader=rows[0].some(v=>{const n=norm(v);return cols.some(c=>n===norm(c.l)||n===norm(c.k)||(aliases[c.k]||[]).some(a=>n.includes(norm(a))))});
   if(!hasHeader)mapping.forEach((_,i)=>mapping[i]=i);
   const data=rows.slice(hasHeader?1:0).filter(r=>r.some(v=>String(v??'').trim())).map(r=>cols.map((c,i)=>mapping[i]>=0?String(r[mapping[i]]??''):''));
   if(!data.length)throw new Error('Aktarılabilir veri bulunamadı. İlk satır başlık kabul edildi; dosyanın sütun başlıklarını kontrol edin.');
   if(!confirm(`${data.length} satır ${id==='rht'?'Eğitim ve Danışmanlık Tedbiri':'Kaynaştırma'} listesine eklenecek. Devam edilsin mi?`))return;
   const current=A.rows(id);current.push(...data);Store.save(id);A.render();A.toast(`${data.length} kayıt aktarıldı`);
  }catch(err){A.toast(err.message||'Dosya okunamadı');}
 });
})();

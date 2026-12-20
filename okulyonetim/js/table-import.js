/* Ortak tablo içe aktarma: App.tbl kullanan tüm modüllerde görünür. */
(()=>{
 const A=App;
 let activeTable='';
 const norm=s=>String(s??'').toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ı/g,'i').replace(/[^a-z0-9]/g,'');
 const esc=A.esc;
 async function docxRows(buffer){
  if(typeof DecompressionStream==='undefined')throw Error('Bu tarayıcı Word dosyası okumayı desteklemiyor.');
  const u=new Uint8Array(buffer),dv=new DataView(buffer);let end=-1;
  for(let i=u.length-22;i>=Math.max(0,u.length-65558);i--){if(dv.getUint32(i,true)===0x06054b50){end=i;break;}}
  if(end<0)throw Error('Geçerli bir DOCX dosyası değil.');
  const count=dv.getUint16(end+10,true),start=dv.getUint32(end+16,true);let pos=start,xml='';
  for(let i=0;i<count;i++){
   if(dv.getUint32(pos,true)!==0x02014b50)break;
   const method=dv.getUint16(pos+10,true),size=dv.getUint32(pos+20,true),nl=dv.getUint16(pos+28,true),el=dv.getUint16(pos+30,true),cl=dv.getUint16(pos+32,true),off=dv.getUint32(pos+42,true),name=new TextDecoder().decode(u.slice(pos+46,pos+46+nl));
   if(name==='word/document.xml'){
    const ln=dv.getUint16(off+26,true),le=dv.getUint16(off+28,true),data=u.slice(off+30+ln+le,off+30+ln+le+size);
    if(method===0)xml=new TextDecoder().decode(data);else if(method===8)xml=await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();else throw Error('Word sıkıştırma biçimi desteklenmiyor.');break;
   }pos+=46+nl+el+cl;
  }
  if(!xml)throw Error('Word belgesinin ana metin bölümü okunamadı.');
  const doc=new DOMParser().parseFromString(xml,'application/xml');
  if(doc.querySelector('parsererror'))throw Error('Word belgesinin XML içeriği okunamadı.');
  // Word XML'inde namespace öneki her dosyada aynı olmayabilir.
  const byLocal=(root,name)=>Array.from(root.getElementsByTagName('*')).filter(n=>n.localName===name);
  const tables=byLocal(doc,'tbl');
  if(tables.length){
   const table=tables[0];
   return byLocal(table,'tr').map(tr=>byLocal(tr,'tc').map(tc=>byLocal(tc,'t').map(t=>t.textContent||'').join(''))).filter(r=>r.some(x=>String(x).trim()));
  }
  // Bazı Word belgelerinde tablo görünümü sekmeler/boşluklarla hizalanmış
  // paragraf satırlarıdır; gerçek w:tbl düğümü bulunmaz. Bu satırları da oku.
  const paragraphs=byLocal(doc,'p');
  const lines=paragraphs.map(p=>{
   let out='';
   for(const n of Array.from(p.getElementsByTagName('*'))){
    if(n.localName==='t')out+=n.textContent||'';
    else if(n.localName==='tab')out+='\t';
    else if(n.localName==='br' || n.localName==='cr')out+=' ';
   }
   return out.replace(/\s+/g,' ').trim();
  }).filter(Boolean);
  if(!lines.length)throw Error('Word belgesinde okunabilir metin bulunamadı.');
  // Sekmeyle ayrılmış satırları doğrudan sütunlara ayır.
  const tabRows=paragraphs.map(p=>{
   const cells=[];let cur='';
   for(const n of Array.from(p.getElementsByTagName('*'))){
    if(n.localName==='t')cur+=n.textContent||'';
    else if(n.localName==='tab'){cells.push(cur.trim());cur='';}
    else if(n.localName==='br'||n.localName==='cr')cur+=' ';
   }
   cells.push(cur.trim());return cells;
  }).filter(r=>r.some(x=>x));
  if(tabRows.some(r=>r.length>1))return tabRows.filter(r=>r.some(x=>x));
  // Okul listelerinde sık görülen biçim: sınıf + öğrenci adı soyadı + son sütunda numara.
  const header=lines.find(x=>/s[iı]n[iı]f/i.test(x)&&/öğrenci|ogrenci/i.test(x)&&/ayakkab/i.test(x));
  if(header){
   const rows=[["SINIFI","ÖĞRENCİ ADI SOYADI","AYAKKABI NUMARASI"]];
   for(const line of lines){
    if(line===header)continue;
    const m=line.match(/^(\d{1,2}\s*[A-ZÇĞİÖŞÜ](?:\s*\/\s*[A-ZÇĞİÖŞÜ])?)\s+(.+?)\s+(\d{1,2})$/i);
    if(m)rows.push([m[1].replace(/\s+/g,''),m[2].trim(),m[3]]);
   }
   if(rows.length>1)return rows;
  }
  // Genel paragraf listesi: tab/çoklu boşluklarla ayrılmış içerik.
  const split=lines.map(x=>x.includes('\t')?x.split('\t').map(y=>y.trim()):x.split(/\s{2,}/).map(y=>y.trim()));
  const usable=split.filter(r=>r.length>1);
  if(usable.length)return usable;
  throw Error('Word belgesinde gerçek tablo veya aktarılabilir sütunlu liste bulunamadı. Verileri Word içinde tabloya dönüştürün ya da sütunları Tab tuşuyla ayırın.');
 }
 function parseFile(file){return file.arrayBuffer().then(async buf=>{
  if(/\.docx$/i.test(file.name))return docxRows(buf);
  if(!window.XLSX)throw Error('Excel aktarım bileşeni yüklenemedi.');
  const wb=/\.csv$/i.test(file.name)?XLSX.read(new TextDecoder().decode(buf),{type:'string'}):XLSX.read(buf,{type:'array'});
  const sheet=wb.Sheets[wb.SheetNames[0]];return XLSX.utils.sheet_to_json(sheet,{header:1,defval:'',raw:false});
 });}
 function doImport(rows,id){
  const cols=A.cfg[id];if(!cols)throw Error('Bu tablo için alan tanımı bulunamadı.');
  if(!rows?.length)throw Error('Dosyada aktarılabilir satır bulunamadı.');
  const heads=rows[0].map(norm), aliases={
   ad:['adi','adsoyadi','ogrenciadi','ogrenciadsoyadi','ogrencininadsoyadi','personeladi','aciklama'],sinif:['sinif','sube','sinifgrup'],no:['okulno','ogrencino','numara'],ayk:['ayakkabi','ayakkabino','ayakkabinumarasi'],beden:['beden','bedenolcusu'],mont:['montolcusu','montbedeni'],tc:['tcno','kimlikno'],tarih:['tarih','islemtarihi'],tel:['telefon','ceptel','velitel'],tutar:['miktar','tutar','ucret','toplam'],acik:['aciklama','not'],ogr:['ogrenci','ogrencininadi'],tur:['tur','tip','gelirturu','harcamaturu']
  };
  const map=cols.map(c=>{const key=norm(c.k),label=norm(c.l);let i=heads.findIndex(h=>h===key||h===label||(aliases[c.k]||[]).some(a=>h.includes(a)));return i;});
  const header=map.some(i=>i>=0);
  if(!header)map.forEach((_,i)=>map[i]=i);
  const data=rows.slice(header?1:0).filter(r=>r.some(v=>String(v??'').trim())).map(r=>cols.map((c,i)=>map[i]>=0?String(r[map[i]]??'').trim():''));
  if(!data.length)throw Error('Aktarılabilir satır bulunamadı. Dosya sütunlarını kontrol edin.');
  const privateTable=id==='ihy'||id==='ihd'||id.startsWith('syl_');const warning=privateTable?' Bu tablo öğrenci / veli bilgileri içerebilir ve cihazda yerel olarak saklanır. Erişimi yalnızca yetkili kişilerle sınırlandırın.':'';if(!confirm(`${data.length} satır bu tabloya eklenecek. Mevcut kayıtlar korunacak.${warning} Devam edilsin mi?`))return;
  const existing=A.rows(id),sig=r=>JSON.stringify(r.map(v=>String(v??'').trim().toLocaleLowerCase('tr-TR'))),seen=new Set(existing.map(sig)),fresh=data.filter(r=>{const k=sig(r);if(seen.has(k))return false;seen.add(k);return true;});
  if(!fresh.length){A.toast('Yeni kayıt yok; dosyadaki satırlar zaten kayıtlı.');return;}
  existing.push(...fresh);Store.save(id);A.render();A.toast(`${fresh.length} yeni kayıt aktarıldı${data.length-fresh.length?`, ${data.length-fresh.length} tekrar atlandı`:''}.`);
 }
 A.readImportFile=parseFile;
 document.addEventListener('click',e=>{
  const btn=e.target.closest('[data-table-import]');if(!btn)return;
  activeTable=btn.dataset.tableImport;
  let input=document.getElementById('global-table-import-file');
  if(!input){input=document.createElement('input');input.type='file';input.id='global-table-import-file';input.accept='.docx,.xlsx,.xls,.csv,.pdf,.png,.jpg,.jpeg,.webp';input.hidden=true;document.body.appendChild(input);
   input.addEventListener('change',async()=>{const file=input.files?.[0],id=activeTable;input.value='';if(!file)return;try{const rows=await A.readImportFile(file);doImport(rows,id);}catch(err){A.toast(err.message||'Dosya okunamadı.');}});
  }input.click();
 });
})();

/* Akıllı Belge Aktarıcı v21
   PDF metin katmanı + taranmış PDF/fotoğraf OCR + Word/Excel/CSV.
   Belge içeriği tarayıcıda işlenir; dosya herhangi bir sunucuya gönderilmez.
   PDF.js ve Tesseract ilk kullanımda CDN'den yüklenir; çevrimdışı kullanım için
   tarayıcının bu kaynakları önceden önbelleğe almış olması gerekir. */
(()=>{
 const A=window.App;if(!A)return;
 const PDFJS='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
 const PDFWORKER='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
 const TESS='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
 const TESSWORKER='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/worker.min.js';
 const TESSCORE='https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1';
 const TESSLANG='https://tessdata.projectnaptha.com/4.0.0';
 let pdfPromise=null,tessPromise=null,ocrWorker=null;
 const clean=s=>String(s??'').replace(/\u00a0/g,' ').trim();
 const loadScript=(src)=>new Promise((resolve,reject)=>{const old=[...document.scripts].find(x=>x.src===src);if(old){if(old.dataset.loaded==='1')return resolve();old.addEventListener('load',resolve,{once:true});old.addEventListener('error',reject,{once:true});return;}const s=document.createElement('script');s.src=src;s.async=true;s.onload=()=>{s.dataset.loaded='1';resolve()};s.onerror=()=>reject(new Error('Belge okuma bileşeni yüklenemedi. İlk kullanım için internet bağlantısı gerekir.'));document.head.appendChild(s)});
 async function pdfLib(){if(!pdfPromise)pdfPromise=(async()=>{await loadScript(PDFJS);if(!window.pdfjsLib)throw Error('PDF okuma motoru başlatılamadı.');pdfjsLib.GlobalWorkerOptions.workerSrc=PDFWORKER;return pdfjsLib})();return pdfPromise}
 async function tessLib(){if(!tessPromise)tessPromise=(async()=>{await loadScript(TESS);if(!window.Tesseract)throw Error('OCR motoru başlatılamadı.');return window.Tesseract})();return tessPromise}
 async function worker(){if(ocrWorker)return ocrWorker;const T=await tessLib();ocrWorker=await T.createWorker('tur+eng',1,{workerPath:TESSWORKER,corePath:TESSCORE,langPath:TESSLANG,logger:m=>{if(m.status==='recognizing text'&&window.App?.toast){} }});await ocrWorker.setParameters({tessedit_pageseg_mode:'4',preserve_interword_spaces:'1'});return ocrWorker}
 const groupBy=(a,fn)=>{const m=new Map();for(const x of a){const k=fn(x);if(!m.has(k))m.set(k,[]);m.get(k).push(x)}return [...m.values()]};
 function splitWords(words,threshold){const cells=[];let cur=[],last=null;for(const w of words.sort((a,b)=>a.x-b.x)){if(last&&w.x-(last.x+last.w)>threshold){cells.push(cur.map(x=>x.text).join(' ').trim());cur=[]}cur.push(w);last=w}if(cur.length)cells.push(cur.map(x=>x.text).join(' ').trim());for(let i=cells.length-1;i>=0;i--){cells[i]=cells[i].replace(/^[|]+/,'').trim();if(/^[|:;,.]+$/.test(cells[i])&&i>0){cells[i-1]=(cells[i-1]+' '+cells[i]).trim();cells.splice(i,1)}}return cells}
 function cleanRows(rows){return (rows||[]).map(r=>(r||[]).map(v=>clean(v))).filter(r=>r.some(Boolean)).map(r=>{while(r.length&& !r[r.length-1])r.pop();return r})}
 function bestTableRuns(rows){rows=cleanRows(rows);if(!rows.length)return [];const counts=rows.map(r=>r.length),max=Math.max(...counts);if(max<=1)return [];
  // En uzun ve tutarlı sütunlu tablo bloklarını koru; imza/alt bilgi gibi metinleri tabloya katma.
  const runs=[];let cur=[];for(let i=0;i<rows.length;i++){if(rows[i].length>=Math.max(2,max-1)){cur.push(rows[i])}else if(cur.length){if(cur.length>=2)runs.push(cur);cur=[]}}if(cur.length>=2)runs.push(cur);
  return runs.sort((a,b)=>b.length-a.length);
 }
 async function parseDocx(buffer){
  if(typeof DecompressionStream==='undefined')throw Error('Bu tarayıcı DOCX açmayı desteklemiyor. Güncel Chrome veya Edge kullanın.');
  const u=new Uint8Array(buffer),dv=new DataView(buffer);let eocd=-1;for(let i=u.length-22;i>=Math.max(0,u.length-65558);i--){if(dv.getUint32(i,true)===0x06054b50){eocd=i;break}}
  if(eocd<0)throw Error('Geçerli bir DOCX dosyası değil. Eski .doc dosyaları desteklenmiyor; .docx olarak kaydedin.');
  const count=dv.getUint16(eocd+10,true),start=dv.getUint32(eocd+16,true);let pos=start,xml='';
  for(let i=0;i<count;i++){if(dv.getUint32(pos,true)!==0x02014b50)break;const method=dv.getUint16(pos+10,true),size=dv.getUint32(pos+20,true),nl=dv.getUint16(pos+28,true),el=dv.getUint16(pos+30,true),cl=dv.getUint16(pos+32,true),off=dv.getUint32(pos+42,true),name=new TextDecoder().decode(u.slice(pos+46,pos+46+nl));if(name==='word/document.xml'){const ln=dv.getUint16(off+26,true),le=dv.getUint16(off+28,true),data=u.slice(off+30+ln+le,off+30+ln+le+size);if(method===0)xml=new TextDecoder().decode(data);else if(method===8)xml=await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();else throw Error('DOCX sıkıştırma biçimi desteklenmiyor.');break}pos+=46+nl+el+cl}
  if(!xml)throw Error('Word belgesinin metin bölümü okunamadı.');const doc=new DOMParser().parseFromString(xml,'application/xml');if(doc.querySelector('parsererror'))throw Error('Word belgesi bozuk veya okunamıyor.');const all=n=>Array.from(doc.getElementsByTagName('*')).filter(x=>x.localName===n);const tables=all('tbl');
  if(tables.length){return tables.map((t,i)=>({name:`Word tablosu ${i+1}`,rows:cleanRows(Array.from(t.getElementsByTagName('*')).filter(x=>x.localName==='tr').map(tr=>Array.from(tr.getElementsByTagName('*')).filter(x=>x.localName==='tc').map(tc=>Array.from(tc.getElementsByTagName('*')).filter(x=>x.localName==='t').map(x=>x.textContent||'').join(''))))})).filter(t=>t.rows.length)}
  // PDF'den Word'e dönüştürülmüş belgelerde tablo yerine paragraf/runs bulunabilir.
  const paragraphs=all('p').map(p=>{let out='';for(const n of Array.from(p.getElementsByTagName('*'))){if(n.localName==='t')out+=n.textContent||'';else if(n.localName==='tab')out+='\t';else if(n.localName==='br'||n.localName==='cr')out+=' | '}return out.trim()}).filter(Boolean);
  const tabRows=paragraphs.map(x=>x.includes('\t')?x.split('\t').map(clean):x.split(/\s{2,}/).map(clean)).filter(r=>r.length>1);
  if(tabRows.length>=2)return [{name:'Word metin tablosu',rows:cleanRows(tabRows)}];
  // Yaygın okul listelerinde sınıf + ad soyad + sayısal beden/numara.
  const parsed=[];for(const line of paragraphs){const m=line.match(/^((?:ANASINIFI\s*)?\d{1,2}\s*[-/]?\s*[A-ZÇĞİÖŞÜ])\s+(.+?)\s+(\d{1,2})$/i);if(m)parsed.push([m[1].replace(/\s+/g,''),m[2].trim(),m[3]])}
  if(parsed.length>=2)return [{name:'Word paragraf tablosu',rows:[['SINIF','ADI SOYADI','NUMARA'],...parsed]}];
  throw Error('Word dosyasında gerçek tablo bulunamadı. Bu dosya PDF’den dönüştürülmüş paragraflardan oluşuyor ve sütun konumları kaybolmuş. Mümkünse PDF’nin kendisini yükleyin; akıllı OCR doğrudan PDF’de daha doğru sonuç verir.');
 }
 function rowsFromTextItems(items){const a=items.filter(x=>clean(x.str)).map(x=>({text:clean(x.str),x:x.transform?.[4]||0,y:x.transform?.[5]||0,w:x.width||0,h:Math.abs(x.transform?.[3]||10)})).sort((a,b)=>b.y-a.y||a.x-b.x);const lines=[];for(const it of a){let line=lines.find(l=>Math.abs(l.y-it.y)<Math.max(2,it.h*.35));if(!line)lines.push(line={y:it.y,items:[]});line.items.push(it)}return cleanRows(lines.sort((a,b)=>b.y-a.y).map(l=>splitWords(l.items.map(x=>({...x})),Math.max(8,(l.items.reduce((s,x)=>s+x.h,0)/Math.max(1,l.items.length))*1.7))))}
 async function ocrCanvas(canvas){const w=await worker();const {data}=await w.recognize(canvas,{}, {tsv:true});const words=String(data.tsv||'').split(/\r?\n/).slice(1).map(line=>{const p=line.split('\t');if(p.length<12||p[0]!=='5'||!clean(p[11]))return null;return {block:p[2],para:p[3],line:p[4],x:+p[6],y:+p[7],w:+p[8],h:+p[9],conf:+p[10],text:clean(p.slice(11).join('\t'))}}).filter(x=>x&&x.conf>=10);
  const lines=groupBy(words,x=>`${x.block}:${x.para}:${x.line}`).map(g=>{g.sort((a,b)=>a.x-b.x);return {y:g.reduce((s,x)=>s+x.y+x.h/2,0)/g.length,words:g}}).sort((a,b)=>a.y-b.y);
  const rows=lines.map(l=>splitWords(l.words,Math.max(20,canvas.width*.012)));
  const runs=bestTableRuns(rows);const chosen=runs[0]||cleanRows(rows).filter(r=>r.length>1);
  const conf=words.length?Math.round(words.reduce((s,x)=>s+x.conf,0)/words.length):0,lowConfidence=words.filter(x=>x.conf<65).length;
  return {rows:chosen,confidence:conf,lowConfidence,wordCount:words.length};
 }
 async function parsePdf(buffer){const pdf=await pdfLib(),doc=await pdf.getDocument({data:new Uint8Array(buffer)}).promise,tables=[];let pageInfo=[];
  for(let p=1;p<=doc.numPages;p++){const page=await doc.getPage(p),tc=await page.getTextContent(),textItems=tc.items.filter(x=>clean(x.str));let rows=[];
   if(textItems.length>=8)rows=rowsFromTextItems(textItems);
   if(rows.length<2||Math.max(...rows.map(r=>r.length))<2){const viewport=page.getViewport({scale:2.1}),canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);await page.render({canvasContext:ctx,viewport}).promise;const o=await ocrCanvas(canvas);rows=o.rows;pageInfo.push({page:p,confidence:o.confidence,lowConfidence:o.lowConfidence,words:o.wordCount,mode:'OCR'});}
   else pageInfo.push({page:p,confidence:null,mode:'PDF metin katmanı'});
   const runs=bestTableRuns(rows);if(runs.length){runs.forEach((r,i)=>tables.push({name:`PDF sayfa ${p}${runs.length>1?' · Tablo '+(i+1):''}`,rows:r,meta:{page:p}}))}else if(rows.length>=2&&Math.max(...rows.map(r=>r.length))>=2){tables.push({name:`PDF sayfa ${p}`,rows:cleanRows(rows),meta:{page:p}})}
  }
  if(!tables.length)throw Error('PDF içinde tablo olarak algılanabilecek veri bulunamadı. Belge çok silik, eğik veya korumalı olabilir.');
  const merged=[];for(const t of tables){const prev=merged[merged.length-1];if(prev&&prev.meta?.page!==t.meta?.page&&prev.rows[0]?.length===t.rows[0]?.length){const sameHeader=prev.rows[0].map(x=>clean(x).toLocaleLowerCase('tr-TR')).join('|')===t.rows[0].map(x=>clean(x).toLocaleLowerCase('tr-TR')).join('|');prev.rows.push(...(sameHeader?t.rows.slice(1):t.rows));prev.meta.lastPage=t.meta.page;}else merged.push({...t,rows:t.rows.slice()})}
  merged.forEach(t=>{t.rows=cleanRows(t.rows);const info=pageInfo.find(x=>x.page===t.meta?.page);t.meta={...(t.meta||{}),pages:doc.numPages,ocr:pageInfo.some(x=>x.mode==='OCR'),confidence:info?.confidence??null,lowConfidence:info?.lowConfidence??0}});
  return merged;
 }
 async function parseImage(file){await tessLib();const w=await worker(),url=URL.createObjectURL(file);try{const img=new Image();img.src=url;await img.decode();const canvas=document.createElement('canvas'),scale=Math.min(3,2400/Math.max(img.width,img.height));canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);const o=await ocrCanvas(canvas);if(!o.rows.length)throw Error('Fotoğrafta tablo algılanamadı. Daha net, düz ve iyi ışıkta çekilmiş bir görüntü deneyin.');return [{name:'Fotoğraf tablosu',rows:o.rows,meta:{ocr:true,confidence:o.confidence,lowConfidence:o.lowConfidence}}]}finally{URL.revokeObjectURL(url)}}
 async function parseExcel(buffer,file){if(!window.XLSX)throw Error('Excel okuma bileşeni yüklenemedi.');const wb=/\.csv$/i.test(file.name)?XLSX.read(new TextDecoder().decode(buffer),{type:'string'}):XLSX.read(buffer,{type:'array',cellDates:true});return wb.SheetNames.map(n=>({name:n,rows:cleanRows(XLSX.utils.sheet_to_json(wb.Sheets[n],{header:1,defval:'',raw:false}))})).filter(t=>t.rows.length)}
 async function readTables(file){const ext=(file.name.match(/\.([^.]+)$/)||[])[1]?.toLowerCase();if(ext==='pdf')A.toast('PDF inceleniyor; taranmış sayfalarda OCR çalışacak. Dosya cihazınızda işlenir.');else if(['png','jpg','jpeg','webp','bmp'].includes(ext))A.toast('Fotoğraf OCR ile okunuyor. Dosya cihazınızda işlenir.');const buf=await file.arrayBuffer();let tables;
  if(['xlsx','xls','csv'].includes(ext))tables=await parseExcel(buf,file);
  else if(ext==='docx')tables=await parseDocx(buf);
  else if(ext==='pdf')tables=await parsePdf(buf);
  else if(['png','jpg','jpeg','webp','bmp'].includes(ext))tables=await parseImage(file);
  else throw Error('Desteklenen dosyalar: PDF, DOCX, XLSX, XLS, CSV, JPG, PNG ve WEBP. Eski DOC dosyalarını DOCX olarak kaydedin.');
  if(!tables.length)throw Error('Dosyada aktarılabilir tablo bulunamadı.');return tables.map((t,i)=>({...t,name:t.name||`Tablo ${i+1}`,rows:cleanRows(t.rows)}));
 }
 A.readImportTables=readTables;A.readImportFile=async file=>{const t=await readTables(file);const rows=t[0].rows;rows.importMeta={tables:t.length,tableName:t[0].name,meta:t[0].meta||{},source:file.name};return rows};
 A.imp=A.imp||{};A.imp.readDocx=async buffer=>parseDocx(buffer);
 // Basit, düzenlenebilir gerçek DOCX üretimi: ZIP STORE yöntemi; ek kütüphane gerekmez.
 const crcTable=(()=>{const t=[];for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
 const crc32=b=>{let c=0xffffffff;for(const x of b)c=crcTable[(c^x)&255]^(c>>>8);return (c^0xffffffff)>>>0};
 function zipStore(files){const enc=new TextEncoder(),chunks=[],central=[];let offset=0;for(const [name,content] of Object.entries(files)){const n=enc.encode(name),d=enc.encode(content),crc=crc32(d),h=new Uint8Array(30+n.length),v=new DataView(h.buffer);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x800,true);v.setUint16(8,0,true);v.setUint32(14,crc,true);v.setUint32(18,d.length,true);v.setUint32(22,d.length,true);v.setUint16(26,n.length,true);h.set(n,30);chunks.push(h,d);const c=new Uint8Array(46+n.length),cv=new DataView(c.buffer);cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint16(8,0x800,true);cv.setUint16(10,0,true);cv.setUint32(16,crc,true);cv.setUint32(20,d.length,true);cv.setUint32(24,d.length,true);cv.setUint16(28,n.length,true);cv.setUint32(42,offset,true);c.set(n,46);central.push(c);offset+=h.length+d.length}const centralSize=central.reduce((s,x)=>s+x.length,0),end=new Uint8Array(22),ev=new DataView(end.buffer);ev.setUint32(0,0x06054b50,true);ev.setUint16(8,central.length,true);ev.setUint16(10,central.length,true);ev.setUint32(12,centralSize,true);ev.setUint32(16,offset,true);return new Blob([...chunks,...central,end],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'})}
 const xmlEsc=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
 A.exportDocxTable=(name,headers,rows)=>{const cell=v=>`<w:tc><w:tcPr/><w:p><w:r><w:t xml:space="preserve">${xmlEsc(v)}</w:t></w:r></w:p></w:tc>`,tr=r=>`<w:tr>${r.map(cell).join('')}</w:tr>`,all=[headers,...rows],doc=`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:rPr><w:b/></w:rPr><w:t>${xmlEsc(name)}</w:t></w:r></w:p><w:tbl><w:tblPr><w:tblBorders><w:top w:val="single" w:sz="4"/><w:left w:val="single" w:sz="4"/><w:bottom w:val="single" w:sz="4"/><w:right w:val="single" w:sz="4"/><w:insideH w:val="single" w:sz="4"/><w:insideV w:val="single" w:sz="4"/></w:tblBorders></w:tblPr>${all.map(tr).join('')}</w:tbl><w:sectPr/></w:body></w:document>`;const blob=zipStore({'[Content_Types].xml':'<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>','_rels/.rels':'<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>','word/document.xml':doc});const a=document.createElement('a'),url=URL.createObjectURL(blob);a.href=url;a.download=(name||'aktarilan-tablo').replace(/[\\/:*?"<>|]/g,'_')+'.docx';a.click();setTimeout(()=>URL.revokeObjectURL(url),1500)};
 A.smartImport={readTables,readFile:A.readImportFile,ocrReady:()=>!!ocrWorker};
})();

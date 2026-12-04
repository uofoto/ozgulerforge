/* Dosyadan içe aktarma: Word (.docx), Excel (.xlsx/.xls) ve CSV → modüldeki tablo.
   Her şey cihazda yapılır, dosya hiçbir yere gönderilmez. Akış: dosya seç → tablo seç → sütunları eşleştir → önizle → ekle / değiştir. */
(()=>{const A=App;
const dec=new TextDecoder('utf-8');
const ent=s=>s.replace(/&#x([0-9a-f]+);/gi,(_,h)=>String.fromCodePoint(parseInt(h,16))).replace(/&#(\d+);/g,(_,d)=>String.fromCodePoint(+d)).replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&amp;/g,'&');

/* --- .docx = zip; word/document.xml dosyasını çıkar --- */
async function unzipFile(buf,want){
 const u=new Uint8Array(buf),dv=new DataView(u.buffer,u.byteOffset,u.byteLength);
 let e=u.length-22;while(e>=0&&dv.getUint32(e,true)!==0x06054b50)e--;
 if(e<0)throw new Error('zip');
 const n=dv.getUint16(e+10,true);let p=dv.getUint32(e+16,true);
 for(let i=0;i<n;i++){
  if(dv.getUint32(p,true)!==0x02014b50)break;
  const method=dv.getUint16(p+10,true),cs=dv.getUint32(p+20,true),nl=dv.getUint16(p+28,true),el=dv.getUint16(p+30,true),cl=dv.getUint16(p+32,true),lho=dv.getUint32(p+42,true);
  const name=dec.decode(u.subarray(p+46,p+46+nl));
  if(name===want){
   const st=lho+30+dv.getUint16(lho+26,true)+dv.getUint16(lho+28,true),data=u.subarray(st,st+cs);
   if(method===0)return data;
   return new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
  }
  p+=46+nl+el+cl;
 }
 throw new Error('yok');
}
const paraText=x=>{let s='';x.replace(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:tab\/>|<w:br\/>/g,(m,t)=>{s+=t!==undefined?ent(t):' ';return m});return s.replace(/\s+/g,' ').trim()};
const paras=x=>{const o=[];(x.match(/<w:p[ >][\s\S]*?<\/w:p>/g)||[]).forEach(p=>{const t=paraText(p);if(t)o.push(t)});return o};
function parseDocxXml(xml){
 const body=xml.replace(/^[\s\S]*?<w:body>/,''),tables=[],loose=[];
 let depth=0,start=0,last=0;const re=/<w:tbl>|<\/w:tbl>/g;let m;
 while((m=re.exec(body))){
  if(m[0]==='<w:tbl>'){if(depth===0){loose.push(...paras(body.slice(last,m.index)));start=m.index}depth++}
  else{depth--;if(depth===0){tables.push(body.slice(start,m.index+m[0].length));last=m.index+m[0].length}}
 }
 loose.push(...paras(body.slice(last)));
 const out=tables.map(t=>(t.match(/<w:tr[ >][\s\S]*?<\/w:tr>/g)||[]).map(tr=>{
  const row=[];(tr.match(/<w:tc[ >][\s\S]*?<\/w:tc>/g)||[]).forEach(tc=>{
   row.push(paras(tc).join(' '));
   const g=tc.match(/<w:gridSpan w:val="(\d+)"/);if(g)for(let i=1;i<+g[1];i++)row.push('');
  });return row}).filter(r=>r.some(c=>c)));
 const res=out.filter(t=>t.length).map((rows,i)=>({name:`Word tablosu ${i+1}`,rows}));
 if(loose.length)res.push({name:'Word paragrafları (her paragraf bir satır)',rows:loose.map(x=>[x])});
 return res;
}
async function readDocx(buf){return parseDocxXml(dec.decode(await unzipFile(buf,'word/document.xml')))}
async function readSheet(file,buf){
 const wb=/\.csv$/i.test(file.name)?XLSX.read(dec.decode(buf),{type:'string'}):XLSX.read(buf,{type:'array'});
 return wb.SheetNames.map(n=>({name:'Sayfa: '+n,rows:XLSX.utils.sheet_to_json(wb.Sheets[n],{header:1,defval:'',raw:false}).map(r=>r.map(c=>String(c).replace(/\s+/g,' ').trim())).filter(r=>r.some(c=>c))})).filter(t=>t.rows.length);
}
async function readFile(file){
 const buf=await file.arrayBuffer();
 if(/\.docx$/i.test(file.name))return readDocx(buf);
 if(/\.(xlsx|xls|csv)$/i.test(file.name)){if(!window.XLSX)throw new Error('xlsx');return readSheet(file,buf)}
 if(/\.doc$/i.test(file.name))throw new Error('doc');
 throw new Error('tur');
}

/* --- eşleştirme --- */
const norm=s=>String(s||'').toLocaleLowerCase('tr').replace(/ı/g,'i').replace(/[^a-z0-9çğöşü]/g,'');
const colName=i=>{let s='';i++;while(i){const m=(i-1)%26;s=String.fromCharCode(65+m)+s;i=Math.floor((i-1)/26)}return s};
function automap(cfg,head){
 const used=new Set(),map=cfg.map(()=>-1);
 const pass=ok=>cfg.forEach((c,ci)=>{if(map[ci]>=0)return;const a=norm(c.l.replace(/\(.*?\)/g,''));
  for(let j=0;j<head.length;j++){if(used.has(j))continue;const b=norm(String(head[j]).replace(/\(.*?\)/g,''));if(a&&b&&ok(a,b)){map[ci]=j;used.add(j);break}}});
 pass((a,b)=>a===b);pass((a,b)=>a.length>3&&b.length>3&&(a.includes(b)||b.includes(a)));
 return map;
}
let S=null;
const esc=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const tbl=()=>S.tables[S.ti];
const data=()=>tbl().rows.slice(S.hdr?1:0);
const head=()=>{const r=tbl().rows[0]||[],w=Math.max(...tbl().rows.slice(0,50).map(x=>x.length));return Array.from({length:w},(_,i)=>S.hdr?(r[i]||('Sütun '+colName(i))):('Sütun '+colName(i)))};
const mapped=()=>data().map(r=>S.cfg.map((c,ci)=>S.map[ci]>=0?(r[S.map[ci]]??''):''));
function openDlg(){
 let d=document.getElementById('impdlg');if(!d){d=document.createElement('div');d.id='impdlg';d.className='imp-ov';document.body.appendChild(d)}
 const H=head(),pv=mapped().slice(0,5),n=data().length;
 d.innerHTML=`<div class="imp-box"><div class="imp-hd"><b>Dosyadan aktar</b><span>${esc(S.file)}</span></div>
 <div class="imp-bd">
 <label class="imp-l">Dosyadaki tablo<select id="imp-t">${S.tables.map((t,i)=>`<option value="${i}"${i===S.ti?' selected':''}>${esc(t.name)} · ${t.rows.length} satır</option>`).join('')}</select></label>
 <label class="imp-c"><input type="checkbox" id="imp-h"${S.hdr?' checked':''}> İlk satır başlık satırı</label>
 <div class="imp-m"><div class="imp-mh">Modül sütunu ← Dosyadaki sütun</div>${S.cfg.map((c,ci)=>`<div class="imp-r"><span>${esc(c.l)}</span><select data-im="${ci}"><option value="-1">— boş bırak —</option>${H.map((h,j)=>`<option value="${j}"${S.map[ci]===j?' selected':''}>${esc(String(h).slice(0,40))}</option>`).join('')}</select></div>`).join('')}</div>
 <p class="imp-s">Önizleme (ilk ${pv.length} satır, toplam ${n} satır aktarılacak)</p>
 <div class="imp-pv"><table><thead><tr>${S.cfg.map(c=>`<th>${esc(c.l)}</th>`).join('')}</tr></thead><tbody>${pv.map(r=>`<tr>${r.map(x=>`<td>${esc(String(x).slice(0,60))}</td>`).join('')}</tr>`).join('')||`<tr><td colspan="${S.cfg.length}">Aktarılacak satır yok</td></tr>`}</tbody></table></div>
 <div class="imp-mode"><label><input type="radio" name="imp-mode" value="add"${S.mode==='add'?' checked':''}> Mevcut listeye ekle</label><label><input type="radio" name="imp-mode" value="rep"${S.mode==='rep'?' checked':''}> Listeyi bu dosyayla değiştir</label></div>
 </div><div class="imp-ft"><button type="button" class="imp-no" data-imp-x="1">Vazgeç</button><button type="button" class="imp-ok" data-imp-go="1"${n?'':' disabled'}>${n} satırı aktar</button></div></div>`;
}
function setTable(i){S.ti=i;const t=tbl();const h=automap(S.cfg,t.rows[0]||[]);S.hdr=h.some(x=>x>=0)||t.rows.length>1&&t.rows[0].every(c=>c&&isNaN(String(c).replace(',','.')));S.map=S.hdr?h:automap(S.cfg,[]).map(()=>-1);
 if(!S.hdr){const w=head().length;S.map=S.cfg.map((_,ci)=>ci<w?ci:-1)}}
const closeDlg=()=>{const d=document.getElementById('impdlg');if(d)d.remove();S=null};

/* --- düğmeleri sayfaya yerleştir --- */
const inject=()=>{const v=document.getElementById('view');if(!v)return;
 v.querySelectorAll('button[data-add]:not([hidden])').forEach(b=>{const id=b.dataset.add;if(!A.cfg[id]||b.nextElementSibling&&b.nextElementSibling.dataset&&b.nextElementSibling.dataset.imp)return;
  const x=document.createElement('button');x.type='button';x.dataset.imp=id;x.className='mt-2 ml-2 text-xs bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg';x.innerHTML='<i class="fas fa-file-import mr-1"></i>Dosyadan aktar (Word / Excel)';b.after(x)})};
const old=A.render;A.render=()=>{old();inject()};
let target=null;
const fin=()=>{let f=document.getElementById('impfile');if(!f){f=document.createElement('input');f.type='file';f.id='impfile';f.accept='.docx,.xlsx,.xls,.csv';f.className='hidden';document.body.appendChild(f)}return f};
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-imp]');if(b){target=b.dataset.imp;const f=fin();f.value='';f.click();return}
 if(e.target.closest('[data-imp-x]')){closeDlg();return}
 if(e.target.closest('[data-imp-go]')&&S){
  const R=A.rows(S.id),rows=mapped().filter(r=>r.some(x=>String(x).trim()));
  if(S.mode==='rep'){if(!confirm('Listedeki mevcut kayıtlar silinip dosyadaki '+rows.length+' satırla değiştirilecek. Emin misiniz?'))return;R.length=0}
  else for(let i=R.length-1;i>=0;i--)if(R[i].every(x=>!String(x||'').trim()))R.splice(i,1);
  rows.forEach(r=>R.push(r));Store.save(S.id);const n=rows.length;closeDlg();A.render();A.toast(n+' satır aktarıldı')}
});
document.addEventListener('change',async e=>{
 if(e.target.id==='impfile'){const f=e.target.files[0];if(!f||!target)return;
  try{const t=await readFile(f);if(!t.length){A.toast('Dosyada aktarılacak tablo bulunamadı');return}
   S={id:target,file:f.name,cfg:A.cfg[target],tables:t,ti:0,mode:'add'};setTable(0);openDlg()}
  catch(x){A.toast(x.message==='doc'?'.doc desteklenmiyor: dosyayı .docx olarak kaydedin':x.message==='tur'?'Desteklenen türler: .docx, .xlsx, .xls, .csv':'Dosya okunamadı')}
  return}
 if(!S||!document.getElementById('impdlg')||!document.getElementById('impdlg').contains(e.target))return;
 const t=e.target;
 if(t.id==='imp-t'){setTable(+t.value)}
 else if(t.id==='imp-h'){S.hdr=t.checked;S.map=S.hdr?automap(S.cfg,tbl().rows[0]||[]):S.cfg.map((_,ci)=>ci<head().length?ci:-1)}
 else if(t.dataset.im!==undefined){S.map[+t.dataset.im]=+t.value}
 else if(t.name==='imp-mode'){S.mode=t.value;return}
 openDlg();
});
A.imp={parseDocxXml,readDocx,automap,norm};
})();

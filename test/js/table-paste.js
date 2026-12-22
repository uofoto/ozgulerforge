/* Google E-Tablolar / Excel'den kopyalanan hücreleri tablolara yapıştırır (odaklı hücreden itibaren). */
(()=>{
const parse=t=>{const rows=[];let r=[],c='',q=false;
  for(let i=0;i<t.length;i++){const ch=t[i];
    if(q){if(ch==='"'){if(t[i+1]==='"'){c+='"';i++}else q=false}else c+=ch}
    else if(ch==='"'&&c==='')q=true;
    else if(ch==='\t'){r.push(c);c=''}
    else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&t[i+1]==='\n')i++;r.push(c);rows.push(r);r=[];c=''}
    else c+=ch}
  if(c!==''||r.length){r.push(c);rows.push(r)}return rows};
const ctrls=tr=>[...tr.querySelectorAll('input,select,textarea')].filter(x=>!['hidden','checkbox','radio','file','button','submit'].includes(x.type));
const grid=table=>[...table.querySelectorAll('tbody tr')].map(tr=>({tr,c:ctrls(tr)})).filter(r=>r.c.length);
const fix=(el,v)=>{v=v.trim();
  if(el.tagName==='SELECT'){const o=[...el.options].find(o=>o.value.toLowerCase()===v.toLowerCase()||o.text.toLowerCase()===v.toLowerCase());if(!o&&v)return false;el.value=o?o.value:'';return true}
  if(el.type==='date'){if(!v){el.value='';return true}let m=v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/),d,mo,y;
    if(m)[,y,mo,d]=m;else if(m=v.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})$/)){[,d,mo,y]=m;if(y.length===2)y='20'+y}else return false;
    el.value=`${y}-${mo.padStart(2,'0')}-${d.padStart(2,'0')}`;return true}
  if(el.type==='number'){if(!v){el.value='';return true}let n=v.replace(/\s/g,'');n=n.includes(',')?n.replace(/\./g,'').replace(',','.'):n;if(isNaN(+n))return false;el.value=n;return true}
  el.value=v;return true};
App.parseTSV=parse;App.pasteFix=fix;
document.addEventListener('paste',e=>{
  const el=e.target;if(!el.closest||!/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))return;
  const table=el.closest('#view table');if(!table)return;
  const text=(e.clipboardData||window.clipboardData).getData('text');
  if(!/[\t\n\r]/.test(text.replace(/[\r\n]+$/,'')))return;
  const data=parse(text.replace(/[\r\n]+$/,''));if(!data.length)return;
  e.preventDefault();
  let g=grid(table),ri=g.findIndex(r=>r.c.includes(el)),ci=ri<0?-1:g[ri].c.indexOf(el);if(ri<0)return;
  const block=table.closest('[data-table-block]'),id=block&&block.dataset.tableBlock;let added=0,set=0,bad=0,over=0;
  data.forEach((row,k)=>{
    if(ri+k>=g.length&&id&&App.addDraftRow){if(!App.addDraftRow(id))return;added++;g=grid(table)}
    const target=g[ri+k];if(!target)return;over=Math.max(over,row.length-(target.c.length-ci));
    row.forEach((v,j)=>{const x=target.c[ci+j];if(!x||x.readOnly||x.disabled)return;
      if(fix(x,v)){set++;x.dispatchEvent(new Event('input',{bubbles:true}));x.dispatchEvent(new Event('change',{bubbles:true}))}else bad++})});
  el.focus&&el.focus();
  App.toast(`${set} hücre yapıştırıldı${added?`, ${added} yeni satır açıldı`:''}${over>0&&id?`, ${over} sütun tabloya sığmadı (Sütunlar veya Toplu yapıştır düğmesini kullanın)`:''}${bad?`, ${bad} hücre biçimi tanınmadığı için atlandı`:''}.${block?' Kaydet’e basmayı unutmayın.':''}`);
});
})();

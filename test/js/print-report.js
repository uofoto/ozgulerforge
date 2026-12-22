/* Yazdırma/PDF: yalnızca rapor içeriği (başlık + tablolar) çıkar; form, kart, arama ve butonlar çıkmaz. */
(()=>{
let hid=[],head=null;
const hide=e=>{if(!e.classList.contains('rp-hide')){e.classList.add('rp-hide');hid.push(e)}};
const KEEP='.committee-top,.print-committee,.print-roster,.aid-print-report,.dp-print-title,.hd,.pv';
const walk=(el)=>{[...el.children].forEach(c=>{
  if(c.matches(KEEP)||c.querySelector(KEEP.replace(',.hd','').replace(',.pv','')))return;
  if(c.tagName==='TABLE'||c.querySelector('table')){
    if(c.tagName==='FORM'||c.querySelector(':scope > form'))return;
    // tablo içeren kapsayıcıda: tablodan önce gelen başlık kalsın, diğer kardeşler gizlensin
    if(c.tagName!=='TABLE')walk(c);return}
  if(/^H[1-6]$/.test(c.tagName)&&c.nextElementSibling&&(c.nextElementSibling.tagName==='TABLE'||c.nextElementSibling.querySelector('table')))return;
  hide(c)})};
const lastCol=t=>{const rows=[...t.querySelectorAll('tr')];const cells=rows.map(r=>r.lastElementChild).filter(Boolean);
  if(!cells.length)return;
  const onlyBtn=c=>!c.textContent.trim()&&!c.querySelector('input,select,textarea')||(c.children.length&&[...c.children].every(x=>x.tagName==='BUTTON'||x.tagName==='A'));
  if(cells.every(onlyBtn))cells.forEach(hide)};
window.addEventListener('beforeprint',()=>{
  const v=document.getElementById('view');if(!v||document.body.dataset.dpPrinting||(App.cur||'home')==='home')return;
  if(!v.querySelector('table'))return;
  if(v.querySelector(':scope > .aid-print-report'))return;
  document.body.dataset.rp='1';walk(v);
  v.querySelectorAll('table').forEach(lastCol);
  head=document.createElement('div');head.className='rp-head';
  head.innerHTML=`<b>${App.schoolName?App.schoolName():''}</b><span>Yazdırma tarihi: ${new Date().toLocaleDateString('tr-TR')}</span>`;
  v.prepend(head)});
window.addEventListener('afterprint',()=>{hid.forEach(e=>e.classList.remove('rp-hide'));hid=[];head&&head.remove();head=null;delete document.body.dataset.rp});
})();

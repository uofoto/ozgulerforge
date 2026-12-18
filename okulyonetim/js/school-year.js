/* Eğitim-öğretim yılı: Temel Veriler'deki seçim bütün modül başlıklarına otomatik uygulanır. */
(()=>{
const A=App,DEFY='2026-2027',YR=/20\d\d(\s*[–-]\s*)(?:20)?\d\d/g;
A.schoolYear=()=>{const y=String((A.baseData?A.baseData().schoolYear:'')||'').replace(/\s/g,'').replace('–','-');return /^\d{4}-\d{4}$/.test(y)?y:DEFY};
A.nextYear=y=>y.split('-').map(n=>+n+1).join('-');
const SKIP=['oab','arsiv'];
const stamp=()=>{const v=document.getElementById('view');if(!v||SKIP.includes(A.cur))return;
  const [a,b]=A.schoolYear().split('-');
  v.querySelectorAll('h1,h2,h3,h4,legend,th,.committee-top p').forEach(el=>{if(el.closest('.arc-view'))return;
    const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let t;
    while(t=w.nextNode()){const s=t.nodeValue.replace(YR,(m,sep)=>a+sep.replace(/\s/g,'')+(/\d{4}$/.test(m)?b:b.slice(2)));if(s!==t.nodeValue)t.nodeValue=s}})};
const yearSelect=()=>{const el=document.querySelector('#view [data-base-year]');if(!el||el.tagName==='SELECT')return;
  const now=new Date().getFullYear(),cur=A.schoolYear(),ys=new Set([cur]);for(let y=now-3;y<=now+2;y++)ys.add(`${y}-${y+1}`);
  const s=document.createElement('select');s.className=el.className;s.setAttribute('data-base-year','');s.name=el.name||'';
  s.innerHTML=[...ys].sort().map(y=>`<option value="${y}"${y===cur?' selected':''}>${y} Eğitim Öğretim Yılı</option>`).join('');
  s.addEventListener('change',()=>{const o=A.baseData();Store.cache()['mni_base_data']={...o,schoolYear:s.value,updatedAt:new Date().toISOString()};Store.save('mni_base_data');stamp();A.toast(`Eğitim-öğretim yılı ${s.value} olarak uygulandı.`)});
  el.replaceWith(s)};
const r0=A.render;A.render=function(){const x=r0.apply(this,arguments);if(A.cur==='temel-veriler')yearSelect();stamp();return x};
})();

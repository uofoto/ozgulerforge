/* Modern liste görünümü: uzun listelerde arama kutusu + kayıt sayacı (tüm tablo sayfalarında) */
(()=>{const A=App,low=s=>String(s||'').toLocaleLowerCase('tr');
const inject=()=>{const v=document.getElementById('view');if(!v)return;
 v.querySelectorAll('.overflow-x-auto').forEach(w=>{const t=w.querySelector('table:not(.print-roster):not(.print-committee)');if(!t||w.previousElementSibling&&w.previousElementSibling.classList.contains('tq'))return;
  const n=t.querySelectorAll('tbody tr').length;if(n<8)return;
  const d=document.createElement('div');d.className='tq';d.innerHTML=`<div class="tq-b"><i class="fas fa-search"></i><input type="search" class="tq-i" placeholder="Listede ara…" autocomplete="off"></div><span class="tq-c">${n} kayıt</span>`;w.before(d)})};
const old=A.render;A.render=()=>{old();inject()};
document.addEventListener('input',e=>{if(!e.target.classList||!e.target.classList.contains('tq-i'))return;
 const d=e.target.closest('.tq'),t=d.nextElementSibling.querySelector('table'),q=low(e.target.value.trim());let k=0;const rows=t.querySelectorAll('tbody tr');
 rows.forEach(tr=>{const s=low(tr.textContent+' '+[...tr.querySelectorAll('input,select,textarea')].map(x=>x.value).join(' '));const ok=!q||s.includes(q);tr.style.display=ok?'':'none';if(ok)k++});
 d.querySelector('.tq-c').textContent=q?`${k} / ${rows.length} kayıt`:`${rows.length} kayıt`});
})();

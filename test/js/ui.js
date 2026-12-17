/* Tablo ve sayfa görünümleri için ortak yardımcı katman */
(()=>{const A=App;
 // Standart A.tbl() bloklarında her satırın üzerine ikinci bir .tq arama çubuğu enjekte edilmez;
 // tek ve senkron .tbl-toolbar (arama + kayıt sayacı + satır ekle + aktar) kullanılır.
 const refreshCounts=()=>{
   document.querySelectorAll('[data-table-block]').forEach(block=>{
     const rows=[...block.querySelectorAll('tbody tr')].filter(tr=>!tr.hasAttribute('data-draft-row')&&tr.style.display!=='none');
     const total=[...block.querySelectorAll('tbody tr')].filter(tr=>!tr.hasAttribute('data-draft-row')).length;
     const badge=block.querySelector('[data-tbl-count]');
     if(badge&&!block.querySelector('[data-tbl-filter]')?.value?.trim()){
       badge.textContent=`${total} kayıt`;
     }
   });
 };
 const old=A.render;
 if(typeof old==='function'){
   A.render=()=>{old();setTimeout(refreshCounts,0)};
 }
})();

/* Her tabloya: sütun ekle/adlandır/sil + Excel/Word'den toplu yapıştır. Sütunlar kalıcıdır (yedek ve arşive dahil). */
(()=>{
const A=App,KEY='mni_table_columns',esc=s=>A.esc(String(s??''));
const extra=()=>Store.get(KEY,{});
const merge=()=>{const ex=extra();Object.keys(ex).forEach(id=>{let h=A.cfg&&A.cfg[id];if(!h)return;
  if(!h.__own){const n=h.slice();n.__own=1;A.cfg[id]=h=n}
  ex[id].forEach(c=>{if(!h.some(x=>x.k===c.k))h.push({k:c.k,l:c.l,t:'text',custom:true});else{const x=h.find(x=>x.k===c.k);x.l=c.l}})})};
const own=id=>{let h=A.cfg[id];if(!h.__own){const n=h.slice();n.__own=1;A.cfg[id]=h=n}return h};
const modal=(html,ok,label='Uygula')=>{const d=document.createElement('div');d.style.cssText='position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:80;display:flex;align-items:center;justify-content:center;padding:1rem';
  d.innerHTML=`<div role="dialog" style="background:#fff;border-radius:1rem;padding:1.25rem;width:100%;max-width:36rem;max-height:90vh;overflow:auto">${html}<div style="display:flex;gap:.5rem;justify-content:flex-end;margin-top:1rem"><button type="button" class="ui-btn ui-btn-ghost" data-x>Vazgeç</button><button type="button" class="ui-btn ui-btn-primary" data-ok>${label}</button></div></div>`;
  document.body.appendChild(d);d.querySelector('[data-x]').onclick=()=>d.remove();
  d.querySelector('[data-ok]').onclick=()=>{if(ok(d)!==false)d.remove()};return d};
const guard=()=>{if(A.hasUnsavedTables&&A.hasUnsavedTables()){A.toast('Önce tablodaki kaydedilmemiş değişiklikleri kaydedin.');return false}return true};
const addCols=(id,labels)=>{const ex=extra();(ex[id]??=[]);labels.forEach((l,i)=>ex[id].push({k:'c'+Date.now().toString(36)+i,l:String(l||'').trim()||'Sütun'}));Store.save(KEY);merge()};
const colsDialog=id=>{if(!guard())return;const h=own(id),cs=h.filter(x=>x.custom);
  modal(`<h3 style="font-weight:700;margin-bottom:.25rem">Tablo sütunları</h3><p class="text-xs text-gray-500 mb-3">Mevcut sütunlar korunur; yeni sütunlar sağa eklenir. Sütun silinirse o sütundaki bilgiler de silinir.</p>
   <p class="text-xs font-semibold mb-1">Hazır sütunlar</p><p class="text-xs text-gray-600 mb-3">${h.filter(x=>!x.custom).map(x=>esc(x.l)).join(' · ')}</p>
   ${cs.length?`<p class="text-xs font-semibold mb-1">Eklediğiniz sütunlar</p>${cs.map(c=>`<div style="display:flex;gap:.5rem;align-items:center;margin-bottom:.4rem" data-col="${esc(c.k)}"><input value="${esc(c.l)}" style="flex:1;border:1px solid #cbd5e1;border-radius:.5rem;padding:.35rem .6rem"><label class="text-xs" style="display:flex;gap:.25rem"><input type="checkbox" data-del> sil</label></div>`).join('')}`:''}
   <p class="text-xs font-semibold mt-3 mb-1">Yeni sütun (birden fazla için virgülle ayırın)</p><input id="tt-new" placeholder="Örn: Telefon, Açıklama" style="width:100%;border:1px solid #cbd5e1;border-radius:.5rem;padding:.4rem .6rem">`,
   d=>{const ex=extra(),list=(ex[id]??=[]);
    const dels=[...d.querySelectorAll('[data-col]')].filter(r=>r.querySelector('[data-del]').checked).map(r=>r.dataset.col);
    d.querySelectorAll('[data-col]').forEach(r=>{const c=list.find(x=>x.k===r.dataset.col);if(c)c.l=r.querySelector('input').value.trim()||c.l});
    dels.map(k=>h.findIndex(x=>x.k===k)).sort((a,b)=>b-a).forEach(i=>{if(i<0)return;A.rows(id).forEach(r=>{if(Array.isArray(r))r.splice(i,1)});h.splice(i,1)});
    ex[id]=list.filter(x=>!dels.includes(x.k));Store.save(id);Store.save(KEY);
    const names=d.querySelector('#tt-new').value.split(',').map(s=>s.trim()).filter(Boolean);if(names.length)addCols(id,names);
    merge();A.render();A.toast('Tablo sütunları güncellendi.')},'Kaydet')};
const bulk=(id,pre)=>{if(!guard())return;const h=own(id);
  const dlg=modal(`<h3 style="font-weight:700;margin-bottom:.25rem">Toplu yapıştır</h3><p class="text-xs text-gray-500 mb-2">Excel, Google E-Tablolar veya Word tablosundan hücreleri kopyalayıp aşağıya yapıştırın (Ctrl+V). Veriler tablonun sonuna taslak satır olarak eklenir; <b>Kaydet</b>'e basana kadar kaydedilmez.</p>
   <textarea id="tt-text" rows="9" placeholder="Verileri buraya yapıştırın…" style="width:100%;border:1px solid #cbd5e1;border-radius:.6rem;padding:.5rem;font-size:.8rem;white-space:pre"></textarea>
   <label class="text-xs" style="display:flex;gap:.4rem;margin-top:.5rem"><input id="tt-head" type="checkbox"> İlk satır sütun başlıklarıdır (tabloda olmayan sütunlar bu adlarla eklenir)</label>
   <p class="text-xs text-gray-500 mt-2">Tablodaki sütun sırası: ${h.map(x=>esc(x.l)).join(' · ')}</p>`,
   d=>{const raw=d.querySelector('#tt-text').value.replace(/[\r\n]+$/,'');if(!raw.trim()){A.toast('Yapıştırılacak veri yok.');return false}
    const rows=A.parseTSV(raw),hd=d.querySelector('#tt-head').checked?rows.shift():null;if(!rows.length){A.toast('Başlıktan başka satır yok.');return false}
    const n=Math.max(...rows.map(r=>r.length),hd?hd.length:0),have=own(id).length;
    if(n>have){const names=[];for(let j=have;j<n;j++)names.push(hd&&hd[j]?hd[j]:'Sütun '+(j+1));addCols(id,names);A.render()}
    let ok=0,bad=0;rows.forEach(r=>{const tr=A.addDraftRow(id);if(!tr)return;const cs=[...tr.querySelectorAll('[data-t]')];
      r.forEach((v,j)=>{const x=cs[j];if(!x||x.readOnly||x.disabled)return;if(A.pasteFix(x,v)){ok++;x.dispatchEvent(new Event('input',{bubbles:true}));x.dispatchEvent(new Event('change',{bubbles:true}))}else bad++})});
    A.toast(`${rows.length} satır taslak olarak eklendi${n>have?`, ${n-have} yeni sütun açıldı`:''}${bad?`, ${bad} hücre biçimi tanınmadığı için atlandı`:''}. Kontrol edip Kaydet'e basın.`)},'Tabloya ekle');if(pre){const ta=dlg.querySelector('#tt-text');if(ta)ta.value=pre}};
A.bulkPaste=bulk;
const enhance=()=>document.querySelectorAll('#view [data-table-block]').forEach(b=>{const bar=b.querySelector('.tbl-actions');if(!bar||bar.querySelector('[data-tt]'))return;const id=b.dataset.tableBlock;
  bar.insertAdjacentHTML('beforeend',`<button type="button" data-tt="bulk" data-id="${esc(id)}" class="ui-btn ui-btn-ghost"><i class="fas fa-paste"></i> Toplu yapıştır</button><button type="button" data-tt="cols" data-id="${esc(id)}" class="ui-btn ui-btn-ghost"><i class="fas fa-table-columns"></i> Sütunlar</button>`)});
const r0=A.render;A.render=function(){merge();const x=r0.apply(this,arguments);enhance();return x};
document.addEventListener('click',e=>{const b=e.target.closest('[data-tt]');if(!b)return;b.dataset.tt==='cols'?colsDialog(b.dataset.id):bulk(b.dataset.id)});
})();

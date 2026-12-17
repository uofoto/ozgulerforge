const App=(()=>{
  const TR=n=>n.toLocaleString('tr-TR',{minimumFractionDigits:2,maximumFractionDigits:2})+' ₺';
  const P=s=>{s=String(s||'').replace(/[^\d,.\-]/g,'');if(s.includes(','))s=s.replace(/\./g,'').replace(',','.');else if((s.match(/\./g)||[]).length>1||/\.\d{3}$/.test(s))s=s.replace(/\./g,'');return parseFloat(s)||0};
  const M=v=>v===''||v==null?'':TR(P(v));
  const C=(k,l,t,s)=>({k,l,t:t||'text',s});
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const A={TR,P,M,C,cfg:{},seed:{},fx:{},mods:{},cur:'home'};
  A.esc=esc;
  A.defTable=(id,cols,seed)=>{A.cfg[id]=cols;A.seed[id]=seed||[]};
  A.rows=id=>Store.get(id,A.seed[id]);
  A.idx=(id,k)=>A.cfg[id].findIndex(c=>c.k===k);
  A.sum=(id,k)=>{const i=A.idx(id,k);return A.rows(id).reduce((a,r)=>a+P(r[i]),0)};
  A.toast=m=>{const t=document.getElementById('toast');if(!t)return;t.textContent=m;t.classList.remove('hidden');setTimeout(()=>t.classList.add('hidden'),2400)};
  A.upd=()=>document.querySelectorAll('[data-f]').forEach(e=>{const f=e.dataset.f;let v;
    if(f.startsWith('t:')){const[,id,k]=f.split(':');v=A.sum(id,k);e.textContent=A.cfg[id][A.idx(id,k)].t==='num'?v:TR(v)}
    else{v=A.fx[f]();e.textContent=f.endsWith('_n')?v:TR(v);if(/fark|kalan/.test(f))e.style.color=v<0?'#dc2626':'#059669'}});

  A.filterTable=(block,q)=>{
    if(!block)return;
    const term=String(q||'').toLocaleLowerCase('tr-TR').trim();
    let shown=0,total=0;
    block.querySelectorAll('tbody tr').forEach(tr=>{
      if(tr.hasAttribute('data-draft-row')){tr.style.display='';return}
      total++;
      const text=[...tr.querySelectorAll('input,select,textarea')].map(el=>el.value||'').join(' ').toLocaleLowerCase('tr-TR');
      const match=!term||text.includes(term);
      tr.style.display=match?'':'none';
      if(match)shown++;
    });
    const badge=block.querySelector('[data-tbl-count]');
    if(badge)badge.textContent=term?`${shown} / ${total} kayıt`:`${total} kayıt`;
  };
  A.sortTable=(block,colIdx,dir)=>{
    if(!block)return;
    const id=block.dataset.tableBlock;
    const rows=A.rows(id);
    if(!Array.isArray(rows)||!rows.length)return;
    const colCfg=(A.cfg[id]||[])[colIdx]||{};
    const isNum=colCfg.t==='num'||colCfg.t==='money';
    const d=dir==='desc'?-1:1;
    rows.sort((a,b)=>{
      const va=String(a[colIdx]??'').trim();
      const vb=String(b[colIdx]??'').trim();
      if(!va&&!vb)return 0;
      if(!va)return 1;
      if(!vb)return -1;
      if(isNum){
        const na=parseFloat(va.replace(/\./g,'').replace(',','.'))||0;
        const nb=parseFloat(vb.replace(/\./g,'').replace(',','.'))||0;
        return (na-nb)*d;
      }
      return va.localeCompare(vb,'tr-TR',{numeric:true})*d;
    });
    Store.save(id);
    redraw();
    App.toast('Tablo sıralandı');
  };

  A.saveBar=id=>`<div class="tbl-save-bar" data-save-bar="${esc(id)}" hidden role="region" aria-live="polite"><span data-save-status="${esc(id)}">Kaydedilmemiş değişiklikler var.</span><button type="button" data-cancel-table="${esc(id)}" class="tbl-cancel-btn">Vazgeç</button><button type="button" data-save-table="${esc(id)}" class="tbl-save-btn"><i class="fas fa-save"></i> Kaydet</button></div>`;
  A.syncTableSave=(block,notify=false)=>{
    if(!block)return false;
    const draftRows=[...block.querySelectorAll('tbody tr[data-draft-row]')];
    let dirty=draftRows.length>0;
    block.querySelectorAll('tbody [data-t][data-c]').forEach(input=>{
      const isNew=!!input.closest('tr[data-draft-row]');
      const changed=isNew||input.value!==(input.dataset.original??'');
      input.classList.toggle('tbl-cell-dirty',changed);
      if(changed)dirty=true;
    });
    const bar=block.querySelector('.tbl-save-bar');
    if(!bar)return dirty;
    bar.hidden=!dirty;
    const status=bar.querySelector('[data-save-status]');
    if(status)status.textContent=draftRows.length?'Yeni satır taslakta. Kaydet’e basınca eklenecek.':'Değişiklikler henüz kaydedilmedi. Kaydet’e basınca uygulanacak.';
    if(notify&&dirty&&!block.dataset.saveWarned){block.dataset.saveWarned='1';A.toast('Değişiklikler henüz kaydedilmedi. Veriyi eklemek için Kaydet’e basın.');}
    if(!dirty)delete block.dataset.saveWarned;
    return dirty;
  };
  A.hasUnsavedTables=()=>[...document.querySelectorAll('[data-table-block]')].some(block=>A.syncTableSave(block));
  A.addDraftRow=(id,defaults={})=>{
    const block=[...document.querySelectorAll('[data-table-block]')].find(x=>x.dataset.tableBlock===id);
    const body=block?.querySelector('tbody');if(!block||!body||!A.cfg[id]){A.toast('Bu tabloya yeni satır eklenemedi.');return null;}
    const h=A.cfg[id],tr=document.createElement('tr'),draftId=`draft-${Date.now()}-${Math.random().toString(36).slice(2,7)}`;
    tr.dataset.draftRow=draftId;
    const index=body.querySelectorAll('tr').length+1;
    const cells=h.map((x,ci)=>{
      const value=String(defaults[ci]??'');
      const at=`data-t="${esc(id)}" data-r="new" data-c="${ci}" data-m="${esc(x.t)}" data-original="${esc(value)}"`;
      let control;
      if(x.o)control=`<select ${at} class="w-full min-w-[70px] px-2 py-1.5 bg-white outline-none">${['',...x.o].map(option=>`<option value="${esc(option)}"${option===value?' selected':''}>${esc(option)}</option>`).join('')}</select>`;
      else if(x.ta)control=`<textarea ${at} rows="1" class="w-full min-w-[70px] px-2 py-1.5 bg-white outline-none">${esc(value)}</textarea>`;
      else{const type=x.t==='date'?'date':x.t==='num'?'number':'text';control=`<input type="${type}" ${x.t==='num'?'step="1"':''} ${at} value="${esc(value)}" class="w-full min-w-[70px] px-2 py-1.5 bg-white outline-none ${x.t!=='text'?'text-right':''}">`}
      return `<td class="border p-0" data-label="${esc(x.l)}">${control}</td>`;
    }).join('');
    tr.innerHTML=`<td class="sn border p-1 text-center font-semibold" data-label="S.NO">${index}</td>${cells}<td class="dl border text-center"><button type="button" data-remove-draft aria-label="Taslak satırı kaldır" class="text-rose-500 hover:text-rose-700"><i class="fas fa-times"></i></button></td>`;
    body.appendChild(tr);A.syncTableSave(block);A.toast('Yeni satır taslak olarak açıldı. Bilgileri girip Kaydet’e basın.');
    const first=tr.querySelector('[data-t]');first?.focus();return tr;
  };
  A.tbl=(id,th='bg-sky-100')=>{
    const h=A.cfg[id];let o=`<div class="tbl-block" data-table-block="${esc(id)}"><div class="overflow-x-auto"><table class="rt w-full text-xs border-collapse"><thead><tr class="ui-thead"><th class="border p-2 w-10">S.NO</th>${h.map((x,ci)=>`<th class="border p-2 tbl-th-sort" data-sort-col="${ci}" title="Sıralamak için tıklayın"><span>${esc(x.l)}</span> <i class="fas fa-sort tbl-sort-ico"></i></th>`).join('')}<th class="border p-2 w-8"></th></tr></thead><tbody>`;
    A.rows(id).forEach((r,ri)=>{h.forEach((x,ci)=>{if(x.calc)r[ci]=x.calc(r)});o+=`<tr data-row-index="${ri}"><td class="sn border p-1 text-center font-semibold" data-label="S.NO">${ri+1}</td>${h.map((x,ci)=>{const typ=x.t==='date'?'date':x.t==='num'?'number':'text';const val=x.t==='money'?M(r[ci]):(r[ci]??'');return `<td class="border p-0" data-label="${esc(x.l)}"><input type="${typ}" ${x.t==='num'?'step="1"':''} data-t="${esc(id)}" data-r="${ri}" data-c="${ci}" data-m="${esc(x.t)}" data-original="${esc(val)}"${x.calc?' readonly':''} value="${esc(val)}" class="w-full min-w-[70px] px-2 py-1.5 bg-transparent focus:bg-sky-50 outline-none ${x.t!=='text'?'text-right':''}"></td>`}).join('')}<td class="dl border text-center"><button type="button" data-del="${esc(id)}:${ri}" aria-label="Satırı sil" class="text-rose-400 hover:text-rose-600"><i class="fas fa-times"></i></button></td></tr>`});
    const rowCount=A.rows(id).length;return o+`</tbody><tfoot><tr class="bg-amber-100 font-bold"><td class="border p-2 text-right">TOPLAM</td>${h.map(x=>`<td class="border p-2 text-right" data-label="${esc(x.l)}" ${x.s?`data-f="t:${esc(id)}:${esc(x.k)}"`:''}></td>`).join('')}<td class="border"></td></tr></tfoot></table></div><div class="tbl-toolbar"><div class="tbl-filter-wrap"><i class="fas fa-search"></i><input type="search" data-tbl-filter placeholder="Bu tabloda ara…" aria-label="Bu tabloda filtrele"><span class="tbl-count" data-tbl-count>${rowCount} kayıt</span></div><div class="tbl-actions"><button type="button" data-add="${esc(id)}" class="tb-m"><i class="fas fa-plus"></i> Satır Ekle</button><button type="button" data-table-import="${esc(id)}" class="table-import-btn"><i class="fas fa-file-import"></i> Dosyadan aktar (Word / Excel)</button></div></div>${A.saveBar(id)}</div>`;
  };
  A.box=(t,b)=>`<section class="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 mb-6"><h4 class="font-bold text-slate-800 mb-3 text-sm">${t}</h4>${b}</section>`;
  A.stat=(l,f,c)=>`<div class="ui-stat ${c}"><p class="text-[11px] font-semibold opacity-70">${l}</p><p class="text-xl font-bold mt-1" data-f="${f}"></p></div>`;
  A.head=(t,ref,back)=>UI.pageHeader(t,back||'home',A.bar?A.bar():'');
  A.render=()=>{const requested=location.hash.replace('#/','')||'home';const v=requested==='ders'?'ders-plan':requested;if(v!==A.cur&&A.hasUnsavedTables()&&!confirm('Kaydedilmemiş tablo değişiklikleri var. Kaydetmeden başka sayfaya geçilsin mi?')){location.hash=`#/${A.cur}`;return}if(requested==='ders')history.replaceState(null,'',`#/${v}`);A.cur=v;const el=document.getElementById('view');
    el.innerHTML=v==='home'?A.homeHTML():A.mods[v]?A.mods[v]():'';el.scrollTop=0;A.upd();A.nav&&A.nav();
    document.getElementById('side').classList.remove('open')};
  const redraw=()=>{const view=document.getElementById('view'),scroll=view?.scrollTop||0;A.render();if(view)view.scrollTop=scroll};
  A.saveTable=(id,block)=>{
    if(!block||block.dataset.tableBlock!==id)return;
    const rows=A.rows(id),cols=A.cfg[id],newCount=0,dirtyRows=[...block.querySelectorAll('tbody tr[data-draft-row]')];
    let savedNew=0,skippedNew=0;
    block.querySelectorAll('tbody tr').forEach(tr=>{
      const fields=[...tr.querySelectorAll('[data-t][data-c]')];
      if(tr.hasAttribute('data-draft-row')){
        const row=Array(cols.length).fill('');fields.forEach(input=>{row[+input.dataset.c]=input.value});
        if(row.some(value=>String(value??'').trim())){rows.push(row);savedNew++}else skippedNew++;
      }else{
        const ri=Number(tr.dataset.rowIndex);if(Number.isInteger(ri)&&rows[ri])fields.forEach(input=>{rows[ri][+input.dataset.c]=input.value});
      }
    });
    if(!savedNew&&!dirtyRows.length&&!A.syncTableSave(block)){A.toast('Kaydedilecek değişiklik bulunmuyor.');return}
    if(!savedNew&&dirtyRows.length&&block.querySelectorAll('tbody tr:not([data-draft-row]) .tbl-cell-dirty').length===0){A.toast('Yeni satır boş. Önce en az bir bilgi girin.');return}
    Store.save(id);redraw();A.toast(`Değişiklikler kaydedildi.${savedNew?` ${savedNew} yeni satır eklendi.`:''}${skippedNew?` ${skippedNew} boş satır eklenmedi.`:''}`);
  };
  document.addEventListener('click',e=>{
    const a=e.target.closest('[data-add]'),d=e.target.closest('[data-del]'),s=e.target.closest('[data-soon]'),save=e.target.closest('[data-save-table]'),cancel=e.target.closest('[data-cancel-table]'),remove=e.target.closest('[data-remove-draft]');
    
    const sortTh=e.target.closest('[data-sort-col]');
    if(sortTh){
      const block=sortTh.closest('[data-table-block]');
      const colIdx=Number(sortTh.dataset.sortCol);
      const curDir=sortTh.dataset.sortDir==='asc'?'desc':'asc';
      sortTh.dataset.sortDir=curDir;
      A.sortTable(block,colIdx,curDir);
      return;
    }

    if(save){A.saveTable(save.dataset.saveTable,save.closest('[data-table-block]'));return}
    if(cancel){redraw();A.toast('Kaydedilmemiş değişiklikler iptal edildi.');return}
    if(remove){const block=remove.closest('[data-table-block]');remove.closest('tr')?.remove();A.syncTableSave(block);return}
    if(a){const defaults=a.dataset.monthDefault==='1'?{0:document.getElementById('dd-ay')?.value||''}:{};A.addDraftRow(a.dataset.add,defaults);return}
    if(d){const[id,i]=d.dataset.del.split(':');if(confirm('Bu satır silinsin mi?')){A.rows(id).splice(+i,1);Store.save(id);redraw()}}
    else if(s){e.preventDefault();A.toast('Bu modül yakında eklenecek')}
  });
  document.addEventListener('input',e=>{
    const t=e.target.dataset||{};if(!t.t)return;
    const block=e.target.closest('[data-table-block]');A.syncTableSave(block,true);
  });
  document.addEventListener('change',e=>{
    const t=e.target.dataset||{};if(!t.t)return;
    A.syncTableSave(e.target.closest('[data-table-block]'),true);
  });

  document.addEventListener('input',e=>{
    const f=e.target.closest('[data-tbl-filter]');
    if(f){A.filterTable(f.closest('[data-table-block]'),f.value)}
  });

  document.addEventListener('focusout',e=>{const t=e.target.dataset||{};if(t.m==='money'){e.target.value=M(e.target.value);A.syncTableSave(e.target.closest('[data-table-block]'))}});
  return A})();

const App=(()=>{
  const TR=n=>n.toLocaleString('tr-TR',{minimumFractionDigits:2,maximumFractionDigits:2})+' ₺';
  const P=s=>{s=String(s||'').replace(/[^\d,.\-]/g,'');if(s.includes(','))s=s.replace(/\./g,'').replace(',','.');else if((s.match(/\./g)||[]).length>1||/\.\d{3}$/.test(s))s=s.replace(/\./g,'');return parseFloat(s)||0};
  const M=v=>v===''||v==null?'':TR(P(v));
  const C=(k,l,t,s)=>({k,l,t:t||'text',s});
  const A={TR,P,M,C,cfg:{},seed:{},fx:{},mods:{},cur:'home'};
  A.defTable=(id,cols,seed)=>{A.cfg[id]=cols;A.seed[id]=seed||[]};
  A.rows=id=>Store.get(id,A.seed[id]);
  A.idx=(id,k)=>A.cfg[id].findIndex(c=>c.k===k);
  A.sum=(id,k)=>{const i=A.idx(id,k);return A.rows(id).reduce((a,r)=>a+P(r[i]),0)};
  A.toast=m=>{const t=document.getElementById('toast');t.textContent=m;t.classList.remove('hidden');setTimeout(()=>t.classList.add('hidden'),2200)};
  A.upd=()=>document.querySelectorAll('[data-f]').forEach(e=>{const f=e.dataset.f;let v;
    if(f.startsWith('t:')){const[,id,k]=f.split(':');v=A.sum(id,k);e.textContent=A.cfg[id][A.idx(id,k)].t==='num'?v:TR(v)}
    else{v=A.fx[f]();e.textContent=f.endsWith('_n')?v:TR(v);if(/fark|kalan/.test(f))e.style.color=v<0?'#dc2626':'#059669'}});
  A.tbl=(id,th='bg-sky-100')=>{const h=A.cfg[id];
    let o=`<div class="overflow-x-auto"><table class="w-full text-xs border-collapse"><thead><tr class="${th}"><th class="border p-2 w-10">S.NO</th>${h.map(x=>`<th class="border p-2">${x.l}</th>`).join('')}<th class="border p-2 w-8"></th></tr></thead><tbody>`;
    A.rows(id).forEach((r,ri)=>{o+=`<tr><td class="border p-1 text-center font-semibold">${ri+1}</td>${h.map((x,ci)=>`<td class="border p-0"><input data-t="${id}" data-r="${ri}" data-c="${ci}" data-m="${x.t}" value="${(x.t==='money'?M(r[ci]):(r[ci]??'')).toString().replace(/"/g,'&quot;')}" class="w-full min-w-[70px] px-2 py-1.5 bg-transparent focus:bg-sky-50 outline-none ${x.t!=='text'?'text-right':''}"></td>`).join('')}<td class="border text-center"><button data-del="${id}:${ri}" class="text-rose-400 hover:text-rose-600"><i class="fas fa-times"></i></button></td></tr>`});
    return o+`</tbody><tfoot><tr class="bg-amber-100 font-bold"><td class="border p-2 text-right">TOPLAM</td>${h.map(x=>`<td class="border p-2 text-right" ${x.s?`data-f="t:${id}:${x.k}"`:''}></td>`).join('')}<td class="border"></td></tr></tfoot></table></div><button data-add="${id}" class="mt-2 text-xs bg-sky-500 hover:bg-sky-600 text-white px-3 py-1.5 rounded-lg"><i class="fas fa-plus mr-1"></i>Satır Ekle</button>`};
  A.box=(t,b)=>`<section class="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 mb-6"><h4 class="font-bold text-gray-800 mb-3 text-sm">${t}</h4>${b}</section>`;
  A.stat=(l,f,c)=>`<div class="rounded-2xl p-4 border ${c}"><p class="text-[11px] font-semibold opacity-70">${l}</p><p class="text-xl font-bold mt-1" data-f="${f}"></p></div>`;
  A.head=(t,ref,back)=>`<div class="flex items-center justify-between mb-6"><div><a href="#/${back||'home'}" class="text-xs text-sky-600 hover:underline"><i class="fas fa-arrow-left mr-1"></i>Geri</a><h3 class="text-xl font-bold text-gray-800">${t}</h3></div><div class="flex flex-wrap gap-2 justify-end"><button data-exp="xlsx" class="text-xs bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg"><i class="fas fa-file-excel mr-1"></i>Excel indir</button><button data-exp="pdf" class="text-xs bg-rose-600 hover:bg-rose-700 text-white px-3 py-1.5 rounded-lg"><i class="fas fa-file-pdf mr-1"></i>PDF indir</button><button data-ref="${ref}" class="text-xs border border-gray-300 hover:bg-gray-50 px-3 py-1.5 rounded-lg"><i class="far fa-image mr-1"></i>Excel görüntüsü</button></div></div><div id="refbox" class="hidden mb-6 bg-white p-2 rounded-xl border overflow-auto"></div>`;
  A.render=()=>{const v=location.hash.replace('#/','')||'home';A.cur=v;const el=document.getElementById('view');
    el.innerHTML=v==='home'?A.homeHTML():A.mods[v]?A.mods[v]():'';el.scrollTop=0;A.upd();A.nav&&A.nav();
    const s=document.getElementById('side');s.classList.add('hidden');s.classList.remove('fixed','inset-y-0','left-0','z-40')};
  document.addEventListener('click',e=>{const a=e.target.closest('[data-add]'),d=e.target.closest('[data-del]'),r=e.target.closest('[data-ref]'),s=e.target.closest('[data-soon]');
    if(a){const id=a.dataset.add;A.rows(id).push(A.cfg[id].map(()=>''));Store.save(id);A.render()}
    else if(d){const[id,i]=d.dataset.del.split(':');if(confirm('Bu satır silinsin mi?')){A.rows(id).splice(+i,1);Store.save(id);A.render()}}
    else if(r){const b=document.getElementById('refbox');b.classList.toggle('hidden');b.innerHTML=`<img src="assets/ref/${r.dataset.ref}.webp" style="width:1400px;max-width:none" loading="lazy">`}
    else if(s){e.preventDefault();A.toast('Bu modül yakında eklenecek')}});
  document.addEventListener('input',e=>{const t=e.target.dataset;if(t.t){A.rows(t.t)[+t.r][+t.c]=e.target.value;Store.save(t.t);A.upd()}});
  document.addEventListener('focusout',e=>{const t=e.target.dataset;if(t.m==='money'){e.target.value=M(e.target.value);A.rows(t.t)[+t.r][+t.c]=e.target.value;Store.save(t.t);A.upd()}});
  return A})();

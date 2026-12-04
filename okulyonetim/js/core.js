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
  A.def={};A.names=()=>Store.get('names',{});
  A.name=(id,d)=>{A.def[id]=d;return A.names()[id]||d};
  A.rn=id=>`<button type="button" class="rn" data-ren="${id}" title="Adı değiştir"><i class="fas fa-pen"></i></button>`;
  A.toast=m=>{const t=document.getElementById('toast');t.textContent=m;t.classList.remove('hidden');setTimeout(()=>t.classList.add('hidden'),2200)};
  A.upd=()=>document.querySelectorAll('[data-f]').forEach(e=>{const f=e.dataset.f;let v;
    if(f.startsWith('t:')){const[,id,k]=f.split(':');v=A.sum(id,k);e.textContent=A.cfg[id][A.idx(id,k)].t==='num'?v:TR(v)}
    else{v=A.fx[f]();e.textContent=f.endsWith('_n')?v:TR(v);if(/fark|kalan/.test(f))e.style.color=v<0?'#dc2626':'#059669'}});
  A.tbl=(id,th='bg-sky-100')=>{const h=A.cfg[id];
    let o=`<div class="overflow-x-auto"><table class="rt w-full text-xs border-collapse"><thead><tr class="${th}"><th class="border p-2 w-10">S.NO</th>${h.map(x=>`<th class="border p-2">${x.l}</th>`).join('')}<th class="border p-2 w-8"></th></tr></thead><tbody>`;
    A.rows(id).forEach((r,ri)=>{o+=`<tr><td class="sn border p-1 text-center font-semibold" data-label="S.NO">${ri+1}</td>${h.map((x,ci)=>`<td class="border p-0" data-label="${x.l}"><input data-t="${id}" data-r="${ri}" data-c="${ci}" data-m="${x.t}" value="${(x.t==='money'?M(r[ci]):(r[ci]??'')).toString().replace(/"/g,'&quot;')}" class="w-full min-w-[70px] px-2 py-1.5 bg-transparent focus:bg-sky-50 outline-none ${x.t!=='text'?'text-right':''}"></td>`).join('')}<td class="dl border text-center"><button data-del="${id}:${ri}" class="text-rose-400 hover:text-rose-600"><i class="fas fa-times"></i></button></td></tr>`});
    return o+`</tbody><tfoot><tr class="bg-amber-100 font-bold"><td class="border p-2 text-right">TOPLAM</td>${h.map(x=>`<td class="border p-2 text-right" data-label="${x.l}" ${x.s?`data-f="t:${id}:${x.k}"`:''}></td>`).join('')}<td class="border"></td></tr></tfoot></table></div><button data-add="${id}" class="mt-2 text-xs bg-sky-500 hover:bg-sky-600 text-white px-3 py-1.5 rounded-lg"><i class="fas fa-plus mr-1"></i>Satır Ekle</button>`};
  A.box=(t,b)=>`<section class="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 mb-6"><h4 class="font-bold text-gray-800 mb-3 text-sm">${t}</h4>${b}</section>`;
  A.stat=(l,f,c)=>`<div class="rounded-2xl p-4 border ${c}"><p class="text-[11px] font-semibold opacity-70">${l}</p><p class="text-xl font-bold mt-1" data-f="${f}"></p></div>`;
  A.head=(t,ref,back)=>`<div class="hd flex items-center justify-between mb-6"><div><a href="#/${back||'home'}" class="text-xs text-sky-600 hover:underline"><i class="fas fa-arrow-left mr-1"></i>Geri</a><h3 class="text-xl font-bold text-gray-800">${A.name(A.cur,t)}${A.rn(A.cur)}</h3></div>${A.bar?A.bar():''}</div>`;
  A.render=()=>{const v=location.hash.replace('#/','')||'home';A.cur=v;const el=document.getElementById('view');
    el.innerHTML=v==='home'?A.homeHTML():A.mods[v]?A.mods[v]():'';el.scrollTop=0;A.upd();A.nav&&A.nav();
    document.getElementById('side').classList.remove('open')};
  document.addEventListener('click',e=>{const b=e.target.closest('[data-ren]');if(!b)return;e.preventDefault();e.stopPropagation();
    const id=b.dataset.ren,d=A.def[id]||'',cur=A.names()[id]||d,v=prompt('Modül adı (boş bırakırsanız varsayılan ad gelir):',cur);
    if(v===null)return;const t=v.trim(),n=A.names();if(!t||t===d)delete n[id];else n[id]=t;Store.save('names');
    const el=document.getElementById('view'),y=el.scrollTop;A.render();el.scrollTop=y;A.toast('Ad güncellendi')},true);
  document.addEventListener('click',e=>{const a=e.target.closest('[data-add]'),d=e.target.closest('[data-del]'),s=e.target.closest('[data-soon]');
    if(a){const id=a.dataset.add;A.rows(id).push(A.cfg[id].map(()=>''));Store.save(id);A.render()}
    else if(d){const[id,i]=d.dataset.del.split(':');if(confirm('Bu satır silinsin mi?')){A.rows(id).splice(+i,1);Store.save(id);A.render()}}
    else if(s){e.preventDefault();A.toast('Bu modül yakında eklenecek')}});
  document.addEventListener('input',e=>{const t=e.target.dataset;if(t.t){A.rows(t.t)[+t.r][+t.c]=e.target.value;Store.save(t.t);A.upd()}});
  document.addEventListener('focusout',e=>{const t=e.target.dataset;if(t.m==='money'){e.target.value=M(e.target.value);A.rows(t.t)[+t.r][+t.c]=e.target.value;Store.save(t.t);A.upd()}});
  return A})();

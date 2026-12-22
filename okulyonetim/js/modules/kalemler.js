/* Harcama kalemleri: liste kodda değil, veride (JSON yedeğine dahil). Her yeni kalem aynı şablonla açılır. */
(()=>{
const A=App,C=A.C,esc=A.esc,KEY='mni_kalemler';
const HAZIR=['acik5','album','karakalem','halk','hasan'];
const list=()=>{const l=Store.cache()[KEY];return Array.isArray(l)?l:[]};
const write=l=>{Store.cache()[KEY]=l;Store.save(KEY);A.render()};
const valid=x=>x&&typeof x.ad==='string'&&x.ad.trim()&&/^[a-z0-9]+$/.test(x.id||'');
const route=x=>HAZIR.includes(x.modul)?x.modul:'kalem_'+x.id;
const find=m=>list().find(x=>x.modul===m);
A.kalem={has:m=>!!find(m),ad:(m,d)=>find(m)?.ad||d,not:m=>find(m)?.not||''};
function register(){
  list().filter(x=>valid(x)&&!HAZIR.includes(x.modul)).forEach(x=>{
    const t='km_'+x.id,f='k_'+x.id;
    if(!A.cfg[t])A.defTable(t,[C('tarih','TARİH'),C('acik','AÇIKLAMA'),C('gelir','GELİR (TL)','money',1),C('gider','GİDER (TL)','money',1),C('belge','BELGE / KARAR NO')],[]);
    A.fx[f+'_in']=()=>A.sum(t,'gelir');A.fx[f+'_out']=()=>A.sum(t,'gider');A.fx[f+'_kalan']=()=>A.sum(t,'gelir')-A.sum(t,'gider');
    A.mods['kalem_'+x.id]=()=>{const k=list().find(y=>y.id===x.id);if(!k)return A.head('Bu kalem listede yok','kalem','parasal');
      return A.head(esc(k.ad),'kalem','parasal')+`<div class="ui-stats">${A.stat('Toplam Gelir',f+'_in','bg-emerald-50 border-emerald-200 text-emerald-800')}${A.stat('Toplam Gider',f+'_out','bg-rose-50 border-rose-200 text-rose-800')}${A.stat('Kalan',f+'_kalan','bg-amber-50 border-amber-200')}</div>`+A.box(esc(k.ad),A.tbl(t,'bg-yellow-200'))};
  });
}
/* Genel parasal durumda yeni kalemler */
A.kalemKaynak=()=>{register();return list().filter(x=>valid(x)&&!HAZIR.includes(x.modul)).map(x=>({k:'km_'+x.id,t:esc(x.ad),i:'k_'+x.id+'_in',o:'k_'+x.id+'_out',d:1}))};
const btn='text-xs px-3 py-2 rounded-lg';
A.kalemKutusu=()=>{const l=list().filter(valid);return A.box('Kalemler',
  (l.length?`<div class="grid md:grid-cols-2 gap-2">${l.map((x,i)=>`<div class="flex items-center rounded-lg border ${i%2?'bg-white':'bg-yellow-50'} hover:border-sky-400"><a href="#/${route(x)}" class="flex items-center flex-1 p-3"><span class="w-8 font-bold text-gray-700">${i+1}</span><span class="font-semibold text-sm flex-1">${esc(x.ad)}</span><i class="fas fa-chevron-right text-sky-400"></i></a><button type="button" data-kalem-ad="${x.id}" title="Adını değiştir" class="p-2 text-gray-400"><i class="fas fa-pen"></i></button><button type="button" data-kalem-sil="${x.id}" title="Listeden kaldır" class="p-2 text-rose-500"><i class="fas fa-times"></i></button></div>`).join('')}</div>`
  :'<p class="text-sm text-gray-500">Henüz harcama kalemi yok. Yeni kalem ekleyin ya da daha önce aldığınız listeyi yükleyin.</p>')
  +`<div class="flex flex-wrap gap-2 mt-3"><button type="button" data-kalem-ekle class="${btn} bg-sky-500 text-white"><i class="fas fa-plus mr-1"></i>Yeni harcama modülü ekle</button><label class="${btn} border cursor-pointer"><i class="fas fa-upload mr-1"></i>Liste yükle (JSON)<input type="file" accept=".json" data-kalem-yukle class="hidden"></label>${l.length?`<button type="button" data-kalem-indir class="${btn} border"><i class="fas fa-download mr-1"></i>Listeyi indir</button>`:''}</div>`)};
const newId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-kalem-ekle],[data-kalem-ad],[data-kalem-sil],[data-kalem-indir]');if(!b)return;
  const d=b.dataset;
  if('kalemEkle' in d){const ad=(prompt('Yeni harcama modülünün adı:')||'').trim().slice(0,80);if(ad){write([...list(),{id:newId(),ad}]);A.toast('Modül eklendi.')}}
  else if(d.kalemAd){const k=list().find(x=>x.id===d.kalemAd),ad=(prompt('Yeni ad:',k?.ad)||'').trim().slice(0,80);if(k&&ad)write(list().map(x=>x===k?{...x,ad}:x))}
  else if(d.kalemSil){if(confirm('Kalem listeden kaldırılsın mı? İçindeki kayıtlar silinmez.'))write(list().filter(x=>x.id!==d.kalemSil))}
  else{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({tur:'okulforge-kalemler',kalemler:list()},null,2)],{type:'application/json'}));a.download='harcama-kalemleri.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
});
document.addEventListener('change',async e=>{
  if(!e.target.matches('[data-kalem-yukle]'))return;const f=e.target.files[0];e.target.value='';if(!f)return;
  try{const j=JSON.parse(await f.text());if(j.tur!=='okulforge-kalemler'||!Array.isArray(j.kalemler))throw 0;
    const have=new Set(list().map(x=>x.id)),yeni=j.kalemler.filter(x=>valid(x)&&!have.has(x.id));
    write([...list(),...yeni]);A.toast(`${yeni.length} kalem yüklendi.`)}
  catch(_){A.toast('Bu dosya bir harcama kalemi listesi değil.')}
});
const r0=A.render;A.render=function(){register();return r0.apply(this,arguments)};
})();

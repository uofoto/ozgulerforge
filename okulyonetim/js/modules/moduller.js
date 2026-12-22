/* Kullanıcı modülleri: her kategoriye yeni modül eklenir; modüller yeniden adlandırılır veya gizlenir. Ayarlar veride durur. */
(()=>{
const A=App,C=A.C,esc=A.esc,KEY='mni_moduller';
const KORUNAN=['veri','temel-veriler'];
const G=A.HOME_GROUPS,ORJ=Object.fromEntries(G.map(g=>[g.id,[...g.modules]]));
const HEPSI=()=>[...A.CARDS,...A.SPECIAL];
const ADLAR=Object.fromEntries(HEPSI().map(x=>[x.id,x.t]));
const data=()=>{const d=Store.cache()[KEY]||{};return{ekli:(d.ekli||[]).filter(m=>/^[a-z0-9]+$/.test(m.id||'')&&m.ad),gizli:d.gizli||[],ad:d.ad||{}}};
const write=d=>{Store.cache()[KEY]=d;Store.save(KEY);const v=document.getElementById('view'),y=v.scrollTop;A.render();v.scrollTop=y};
function apply(){
  const d=data();
  for(let i=A.CARDS.length-1;i>=0;i--)if(A.CARDS[i].id.startsWith('ozel_'))A.CARDS.splice(i,1);
  HEPSI().forEach(x=>{x.t=d.ad[x.id]?esc(d.ad[x.id]):ADLAR[x.id]});
  d.ekli.forEach(m=>{
    const id='ozel_'+m.id,t='oz_'+m.id;
    if(!A.cfg[t])A.defTable(t,(m.sutun||['AÇIKLAMA']).map((l,i)=>/\bTL\b|₺/i.test(l)?C('s'+i,l,'money',1):/tarih/i.test(l)?C('s'+i,l,'date'):C('s'+i,l)),[]);
    A.CARDS.push({id,t:esc(m.ad),d:'Sizin eklediğiniz modül',i:'table',c:'bg-sky-100 text-sky-700'});
    A.mods[id]=()=>{const k=data().ekli.find(y=>y.id===m.id);return A.head(esc(k?k.ad:'Modül bulunamadı'),'ozel')+(k?A.box(esc(k.ad),A.tbl(t,'bg-yellow-200')):'')};
  });
  G.forEach(g=>{g.modules=[...ORJ[g.id],...d.ekli.filter(m=>m.grup===g.id).map(m=>'ozel_'+m.id)].filter(x=>!d.gizli.includes(x))});
}
A.modAd=r=>HEPSI().find(x=>x.id===r)?.t;
let duzenle=false;
const btn='class="text-xs px-3 py-2 rounded-lg border bg-white hover:border-sky-400"';
function araclar(){
  if(A.cur!=='home')return;
  const d=data();
  G.forEach(g=>{
    const s=document.getElementById('home-group-'+g.id);if(!s)return;
    const all=[...ORJ[g.id],...d.ekli.filter(m=>m.grup===g.id).map(m=>'ozel_'+m.id)];
    const satir=duzenle?all.map(id=>{const x=HEPSI().find(y=>y.id===id);if(!x)return'';const gz=d.gizli.includes(id);
      return`<div class="flex items-center gap-2 text-xs py-1"><span class="flex-1 ${gz?'opacity-50':''}">${x.t}${gz?' (gizli)':''}</span><button type="button" ${btn} data-mod="ad" data-id="${id}">Adını değiştir</button>${KORUNAN.includes(id)?'':`<button type="button" ${btn} data-mod="gizle" data-id="${id}">${gz?'Göster':'Gizle'}</button>`}${id.startsWith('ozel_')?`<button type="button" ${btn} data-mod="sil" data-id="${id}">Kaldır</button>`:''}</div>`}).join(''):'';
    s.insertAdjacentHTML('beforeend',`<div class="mt-3">${satir}<div class="flex flex-wrap gap-2 mt-2"><button type="button" ${btn} data-mod="ekle" data-id="${g.id}"><i class="fas fa-plus mr-1"></i>Yeni modül ekle</button><button type="button" ${btn} data-mod="duzenle">${duzenle?'Düzenlemeyi bitir':'Modülleri düzenle'}</button></div></div>`);
  });
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-mod]');if(!b)return;
  const{mod,id}=b.dataset,d=data();
  if(mod==='duzenle'){duzenle=!duzenle;write(d)}
  else if(mod==='ekle'){
    const ad=(prompt('Yeni modülün adı:')||'').trim().slice(0,80);if(!ad)return;
    const s=prompt('Tablo sütunları (virgülle ayırın). Para sütununa TL yazın, toplamı alınır.','TARİH, AÇIKLAMA, TUTAR (TL)');if(s===null)return;
    const sutun=s.split(',').map(x=>x.trim()).filter(Boolean);
    d.ekli.push({id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),ad,grup:id,sutun:sutun.length?sutun:['AÇIKLAMA']});write(d);A.toast('Modül eklendi.');
  }
  else if(mod==='ad'){const ozel=d.ekli.find(m=>'ozel_'+m.id===id),yeni=prompt('Yeni ad:',ozel?ozel.ad:d.ad[id]||ADLAR[id]);if(yeni===null)return;const v=yeni.trim().slice(0,80);
    if(ozel){if(v)ozel.ad=v}else if(v&&v!==ADLAR[id])d.ad[id]=v;else delete d.ad[id];write(d)}
  else if(mod==='gizle'){d.gizli=d.gizli.includes(id)?d.gizli.filter(x=>x!==id):[...d.gizli,id];write(d)}
  else if(confirm('Modül kaldırılsın mı? Tablodaki kayıtlar silinmez ama ekrandan erişemezsiniz.')){d.ekli=d.ekli.filter(m=>'ozel_'+m.id!==id);write(d)}
});
const r0=A.render;A.render=function(){apply();const x=r0.apply(this,arguments);araclar();return x};
})();

/* Okul verisi dosyası (JSON): yükleme, indirme ve boş şablon.
   Yedekten farkı: yalnızca dosyada bulunan alanları değiştirir, diğer kayıtlara dokunmaz. Biçim: OKUL_VERI.md */
(()=>{
const A=App,TUR='okulforge-okul',DUTY='mni_deputy_duty_pdf_2026_27',PLAN='mni_admin_annual_plan',HALK='halk_groups';
const AYAR=['okulAdi','il','ilce','siniflar','ucretler','servisSayisi','dersProgrami'];
const DIGER=['mudurYardimcisiGorev','calismaProgrami','halkGruplari'];
const str=v=>String(v??'').trim(),isObj=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const isText=v=>typeof v==='string',texts=v=>Array.isArray(v)&&v.every(isText),grid=(v,n)=>Array.isArray(v)&&v.every(r=>texts(r)&&r.length===n);
const fail=m=>{throw Error(m)};

const validate=j=>{
  if(!isObj(j)||j.tur!==TUR)fail('Bu dosya bir okul verisi dosyası değil ("tur": "okulforge-okul" olmalı).');
  const has=k=>j[k]!==undefined;
  if(![...AYAR,...DIGER].some(has))fail('Dosyada yüklenecek bilgi yok.');
  ['okulAdi','il','ilce'].forEach(k=>{if(has(k)&&!isText(j[k]))fail(`"${k}" metin olmalı.`)});
  if(has('siniflar')){if(!isObj(j.siniflar))fail('"siniflar" bölümü hatalı.');
    Object.entries(j.siniflar).forEach(([k,v])=>{if(!texts(v))fail(`"siniflar.${k}" bir metin listesi olmalı.`)})}
  if(has('ucretler')&&(!isObj(j.ucretler)||Object.values(j.ucretler).some(v=>typeof v!=='number'||!(v>=0))))fail('"ucretler" değerleri sayı olmalı (örn. 750).');
  if(has('servisSayisi')&&!(Number.isInteger(j.servisSayisi)&&j.servisSayisi>=1&&j.servisSayisi<=20))fail('"servisSayisi" 1 ile 20 arasında olmalı.');
  if(has('dersProgrami')&&!isObj(j.dersProgrami))fail('"dersProgrami" bölümü hatalı.');
  if(has('halkGruplari')&&!texts(j.halkGruplari))fail('"halkGruplari" bir metin listesi olmalı.');
  if(has('calismaProgrami')&&!(Array.isArray(j.calismaProgrami)&&j.calismaProgrami.every(x=>isObj(x)&&str(x.title))))fail('"calismaProgrami" maddelerinin her birinde "title" olmalı.');
  if(has('mudurYardimcisiGorev')){const g=j.mudurYardimcisiGorev;if(!isObj(g))fail('"mudurYardimcisiGorev" bölümü hatalı.');
    const rule={title:isText,section1:isText,legal:isText,purpose:isText,section2:isText,rules:texts,section3:isText,headers:v=>texts(v)&&v.length===3,duties:v=>grid(v,3),section4:isText,receipt:isText,signHeaders:v=>texts(v)&&v.length===4,signatures:v=>grid(v,4),approval:texts};
    Object.entries(g).forEach(([k,v])=>{if(!rule[k]||!rule[k](v))fail(`"mudurYardimcisiGorev.${k}" alanı tanınmıyor veya biçimi hatalı.`)})}
  return j;
};

/* Sınıf listesine göre satır üretilen tablolar: dolu satırlar korunur, listede olmayan boş satırlar kaldırılır. */
const syncAlbum=list=>{const old=Store.cache().fa;if(!Array.isArray(old))return;
  const full=old.filter(r=>r.slice(1).some(v=>str(v))),have=new Set(full.map(r=>str(r[0])));
  Store.cache().fa=[...full,...list.filter(s=>!have.has(s)).map(s=>[s,'','','','','',''])];Store.save('fa',{audit:false})};

const apply=async j=>{
  const cache=Store.cache(),put=(k,v)=>{cache[k]=v;Store.save(k,{audit:false})};
  const ayar={...OKUL.raw};
  AYAR.forEach(k=>{if(j[k]===undefined)return;ayar[k]=isObj(j[k])?{...(isObj(ayar[k])?ayar[k]:{}),...j[k]}:j[k]});
  localStorage.setItem(OKUL.KEY,JSON.stringify(ayar));
  if(str(j.okulAdi))put('mni_school_id',{name:str(j.okulAdi).slice(0,120)});
  const s=j.siniflar||{};
  if(s.karakalem)put('kk_classes',s.karakalem.map(str).filter(Boolean));
  if(s.album)syncAlbum(s.album.map(str).filter(Boolean));
  if(j.halkGruplari)put(HALK,j.halkGruplari.slice(0,8).map(str));
  if(j.mudurYardimcisiGorev)put(DUTY,{...A.mergeDefaults[DUTY](),...(cache[DUTY]||{}),...j.mudurYardimcisiGorev});
  if(j.calismaProgrami){
    const cur=Array.isArray(cache[PLAN])?cache[PLAN]:[],have=new Set(cur.map(x=>str(x.title)));
    put(PLAN,[...cur,...j.calismaProgrami.filter(x=>!have.has(str(x.title))).map((x,i)=>({id:`okul-${Date.now()}-${i}`,title:str(x.title),owner:str(x.owner),area:str(x.area)||'Diğer',period:str(x.period)||'Yıl Boyunca',date:str(x.date),status:str(x.status)||'Planlandı',note:str(x.note),created:new Date().toISOString()}))]);
  }
  /* Henüz ders girilmemiş program, yeni sınıf listesiyle yeniden kurulsun; dolu programa dokunulmaz. */
  let kept=false;
  if(j.dersProgrami||s.dersProgrami){
    let d=null;try{d=JSON.parse(localStorage.getItem('dersplan-data-v1'))}catch(e){}
    if(!d||!d.classes?.length||!d.lessons?.length)localStorage.removeItem('dersplan-data-v1');else kept=true;
  }
  await Store.flush();
  return kept;
};

const reload=()=>{A.backupFresh=true;location.reload()};
const download=(o,name)=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(o,null,2)],{type:'application/json'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)};

const current=()=>{
  const cache=Store.cache(),o={tur:TUR,...OKUL.raw};
  if(cache.mni_school_id?.name)o.okulAdi=cache.mni_school_id.name;
  if(cache.kk_classes)o.siniflar={...o.siniflar,karakalem:cache.kk_classes};
  if(cache[HALK])o.halkGruplari=cache[HALK];
  if(cache[DUTY])o.mudurYardimcisiGorev=cache[DUTY];
  if(cache[PLAN]?.length)o.calismaProgrami=cache[PLAN].map(({id,created,...x})=>x);
  return o;
};
const SABLON={tur:TUR,okulAdi:'',il:'',ilce:'',
  siniflar:{aidat:[],karakalem:[],album:[],dersProgrami:[]},
  ucretler:{aidatDonemlik:0,halkOyunu:0},servisSayisi:1,
  dersProgrami:{ilkDers:'09:00',dersSuresi:40,teneffus:10,dersSayisi:6,dinGunleri:[],ogretmenler:{}},
  halkGruplari:[],
  mudurYardimcisiGorev:{legal:'',purpose:'',rules:[],headers:['Görev Alanı','MÜDÜR YARDIMCISI 1','MÜDÜR YARDIMCISI 2'],duties:[]},
  calismaProgrami:[]};

const box=()=>`<section class="base-section" id="okul-dosyasi"><div class="base-section-heading"><div><span class="base-eyebrow">OKULA ÖZEL BİLGİLER</span><h4>Okul verisi dosyası (JSON)</h4></div><span class="base-icon"><i class="fas fa-file-import"></i></span></div>
<p class="text-xs text-gray-500 mb-3">Okul adı, il/ilçe, şubeler, ücretler, ders saatleri, görev metni ve çalışma programı bu dosyadan yüklenir. Yalnızca dosyada bulunan bölümler değişir.</p>
<div class="flex flex-wrap gap-2"><label class="ui-btn ui-btn-primary" style="cursor:pointer"><i class="fas fa-upload"></i> Okul verisi yükle<input type="file" accept=".json" data-okul-yukle class="hidden"></label><button type="button" class="ui-btn ui-btn-ghost" data-okul-indir>Mevcut bilgileri indir</button><button type="button" class="ui-btn ui-btn-ghost" data-okul-sablon>Boş şablon indir</button></div></section>`;
const base=A.mods['temel-veriler'];
A.mods['temel-veriler']=()=>base().replace('<section class="base-section" id="school-id-box">',()=>box()+'<section class="base-section" id="school-id-box">');

document.addEventListener('click',e=>{
  if(e.target.closest('[data-okul-indir]'))download(current(),'okul-verisi.json');
  if(e.target.closest('[data-okul-sablon]'))download(SABLON,'okul-verisi-ornek.json');
});
const parse=async f=>JSON.parse((await f.text()).replace(/^\uFEFF/,''));
const yukle=async f=>{
  try{
    if(f.size>2*1024*1024)fail('Dosya çok büyük.');
    let j;try{j=await parse(f)}catch(x){fail('Dosya geçerli bir JSON değil (virgül veya tırnak hatası olabilir).')}
    validate(j);
    const n=[...AYAR,...DIGER].filter(k=>j[k]!==undefined);
    if(!confirm(`Şu bölümler yüklenecek:\n${n.join(', ')}\n\nAynı bölümlerdeki mevcut bilgiler değişir. Devam edilsin mi?`))return;
    if(await apply(j))alert('Okul verisi yüklendi. Ders programında kayıtlı dersler olduğu için program yeniden kurulmadı; gerekirse Ders Programı ayarlarından sınıfları güncelleyin.');
    reload();
  }catch(x){A.toast(x.message||'Dosya okunamadı')}
};
document.addEventListener('change',e=>{
  if(!e.target.matches('[data-okul-yukle]'))return;const f=e.target.files[0];e.target.value='';if(f)yukle(f);
});

/* Yedek geri yükleme/tamamlama sonrası ayarlar açılışta okunduğu için sayfa yenilenir.
   Eski yedeklerde okul ayarı bulunmaz; mevcut ayar silinmesin. */
const restore=Store.restore;
Store.restore=async function(obj){
  const before=localStorage.getItem(OKUL.KEY),r=await restore.apply(this,arguments);
  if(before&&!obj?.__mni_local_storage__?.[OKUL.KEY])localStorage.setItem(OKUL.KEY,before);
  return r;
};
/* Okul verisi dosyası yanlışlıkla yedek düğmelerinden seçilirse de doğru yere gitsin. */
['restoreBackup','mergeBackup'].forEach(name=>{const fn=A[name];if(!fn)return;
  A[name]=async function(file){let j;if(file&&file.size<=2*1024*1024){try{j=await parse(file)}catch(e){}}
    return j?.tur===TUR?yukle(file):fn.apply(this,arguments)}});
['restoreBackup','mergeBackup'].forEach(name=>{const fn=A[name];if(!fn)return;
  A[name]=async function(){const before=localStorage.getItem(OKUL.KEY),r=await fn.apply(this,arguments);
    if(localStorage.getItem(OKUL.KEY)!==before){await Store.flush();reload()}return r}});
})();

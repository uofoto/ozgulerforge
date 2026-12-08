/* Sınıf ziyaretleri: "Öğretmen İzleme ve Değerlendirme" (denetim) uygulaması modül olarak gömülüdür.
   Uygulama kendi klasöründe (js/modules/ziyaret/) çalışır; stil ve betikleri ana uygulamayla çakışmaz.
   Denetim kayıtları tarayıcıda "mni:" önekli localStorage anahtarlarında durur. Aşağıdaki köprü,
   bu kayıtları ana sistemin tek JSON yedeğine ("Yedek Al (JSON)" / "Yedeği Yükle") dahil eder. */
(()=>{
 const PFX='mni:',KEY='mni_denetim_verisi';
 const read=()=>{const o={};try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.startsWith(PFX))o[k]=localStorage.getItem(k)}}catch(e){}return o};
 const write=o=>{try{Object.keys(o||{}).forEach(k=>{if(k.startsWith(PFX)&&typeof o[k]==='string')localStorage.setItem(k,o[k])})}catch(e){}};
 App.mods.ziyaret=()=>App.head('Sınıf Ziyaretleri','ziyaret')+
  `<iframe src="js/modules/ziyaret/index.html" title="Öğretmen İzleme ve Değerlendirme" style="width:100%;height:calc(100vh - 13rem);min-height:640px;border:0;border-radius:12px;background:#fff" loading="eager"></iframe>`;
 /* Diğer modüller yüklendikten sonra yedekleme işlevlerine bağlan */
 window.addEventListener('DOMContentLoaded',()=>{
  const cb=App.createBackup;
  if(cb)App.createBackup=function(){Store.cache()[KEY]=read();return cb.apply(this,arguments)};
  const rs=Store.restore;
  Store.restore=async function(obj){const r=await rs.apply(this,arguments);if(obj&&obj[KEY])write(obj[KEY]);return r};
 });
})();

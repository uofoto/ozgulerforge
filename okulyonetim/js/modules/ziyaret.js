/* Sınıf ziyaretleri: "Öğretmen İzleme ve Değerlendirme" (denetim) uygulaması modül olarak gömülüdür.
   Uygulama kendi klasöründe (js/modules/ziyaret/) çalışır; stil ve betikleri ana uygulamayla çakışmaz.
   Denetim kayıtları tarayıcıda "mni:" önekli localStorage anahtarlarında durur. Aşağıdaki köprü,
   bu kayıtları ana sistemin tek JSON yedeğine ("Yedek Al (JSON)" / "Yedeği Yükle") dahil eder. */
(()=>{
 const PFX='mni:',KEY='mni_denetim_verisi';
 const read=()=>{const o={};try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.startsWith(PFX)&&k!==OKUL.KEY)o[k]=localStorage.getItem(k)}}catch(e){}return o};
 const write=o=>{try{Object.keys(o||{}).forEach(k=>{if(k.startsWith(PFX)&&typeof o[k]==='string')localStorage.setItem(k,o[k])})}catch(e){}};
 App.mods.ziyaret=()=>{
  /* Denetim ekranı iç kaydırma çubuğu olmadan, içeriği kadar yükseklikte gösterilir; sayfa ana uygulamayla birlikte kayar. */
  setTimeout(()=>{
   const f=document.getElementById('ziyaretFrame');if(!f)return;
   const fit=()=>{try{const d=f.contentDocument;if(!d||!d.body)return;f.style.height=Math.max(d.documentElement.scrollHeight,d.body.scrollHeight,400)+'px'}catch(e){}};
   const on=()=>{fit();try{const d=f.contentDocument;if(window.ResizeObserver){const ro=new ResizeObserver(fit);ro.observe(d.documentElement);ro.observe(d.body)}else setInterval(fit,700)}catch(e){}};
   f.addEventListener('load',on);
  },0);
  return App.head('Sınıf Ziyaretleri','ziyaret')+
  `<iframe id="ziyaretFrame" src="js/modules/ziyaret/index.html" title="Öğretmen İzleme ve Değerlendirme" scrolling="no" style="display:block;width:100%;height:700px;min-height:400px;border:0;background:transparent" loading="eager"></iframe>`;
 };
 /* Diğer modüller yüklendikten sonra yedekleme işlevlerine bağlan */
 window.addEventListener('DOMContentLoaded',()=>{
  const cb=App.createBackup;
  if(cb)App.createBackup=function(){Store.cache()[KEY]=read();return cb.apply(this,arguments)};
  const rs=Store.restore;
  Store.restore=async function(obj){const r=await rs.apply(this,arguments);if(obj&&obj[KEY])write(obj[KEY]);return r};
 });
})();

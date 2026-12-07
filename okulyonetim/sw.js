const V='mni-v31';
const ASSETS=['./','css/app.css','css/fa.css','css/tailwind.css','icons/icon-192.png','icons/icon-512.png','index.html','js/core.js','js/export.js','js/import.js','js/table-import.js','js/page-import.js','js/page-table-archive.js','js/vendor/xlsx.mini.min.js','js/main.js','js/menu.js','js/modules/acik5.js','js/modules/etkinlik.js','js/modules/rehberlik.js','js/modules/halk.js','js/modules/servis.js','js/modules/album.js','js/modules/hasan.js','js/modules/karakalem.js','js/modules/parasal.js','js/modules/genel.js','js/modules/gorev.js','js/modules/projeler.js','js/modules/kadro.js','js/modules/izin.js','js/modules/ziyaret.js','js/modules/planlama.js','js/modules/belgeler.js','js/modules/kurul.js','js/modules/raporlar.js','js/modules/kurumsal.js','js/modules/rehberlik.js','js/modules/demirbas.js','js/modules/veri.js','js/modules/dagitim.js','js/store.js','js/search.js','js/unified-add-menu.js','manifest.webmanifest','webfonts/fa-regular-400.woff2','webfonts/fa-solid-900.woff2'];
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(V);
    await Promise.all(ASSETS.map(async asset=>{
      try{await cache.add(asset)}catch(error){console.warn('Önbelleğe alınamadı:',asset,error)}
    }));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key!==V).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  event.respondWith(caches.match(event.request,{ignoreSearch:true}).then(cached=>cached||fetch(event.request).then(response=>{
    if(response&&response.ok){const copy=response.clone();caches.open(V).then(cache=>cache.put(event.request,copy));}
    return response;
  }).catch(()=>caches.match('index.html'))));
});

const V='mni-v4';
const ASSETS=['./', 'assets/logo.png', 'assets/ref/acik.webp', 'assets/ref/etk.webp', 'assets/ref/halk.webp', 'assets/ref/karakalem.webp', 'assets/ref/par.webp', 'css/app.css', 'css/fa.css', 'css/tailwind.css', 'icons/icon-192.png', 'icons/icon-512.png', 'index.html', 'js/core.js', 'js/export.js', 'js/vendor/xlsx.mini.min.js', 'js/main.js', 'js/menu.js', 'js/modules/acik5.js', 'js/modules/etkinlik.js', 'js/modules/halk.js', 'js/modules/karakalem.js', 'js/modules/parasal.js', 'js/store.js', 'manifest.webmanifest', 'webfonts/fa-regular-400.woff2', 'webfonts/fa-solid-900.woff2'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;
  e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request).then(n=>{const c=n.clone();caches.open(V).then(x=>x.put(e.request,c));return n}).catch(()=>caches.match('index.html'))))});

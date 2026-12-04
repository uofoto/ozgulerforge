(async()=>{
  document.getElementById('current-date').textContent=new Date().toLocaleDateString('tr-TR',{day:'numeric',month:'long',year:'numeric'});
  try{await Store.init()}catch(e){App.toast('Depolama açılamadı')}
  App.checkTaskReminders&&App.checkTaskReminders();
  window.addEventListener('focus',()=>App.checkTaskReminders&&App.checkTaskReminders());
  window.addEventListener('hashchange',App.render);App.render();
  const side=document.getElementById('side');
  document.getElementById('menu').onclick=()=>side.classList.toggle('open');
  document.getElementById('scrim').onclick=()=>side.classList.remove('open');
  document.getElementById('nav').addEventListener('click',()=>side.classList.remove('open'));
  document.getElementById('bk').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(Store.cache())],{type:'application/json'}));a.download='mni-yedek-'+new Date().toISOString().slice(0,10)+'.json';a.click()};
  document.getElementById('rs').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{await Store.restore(JSON.parse(await f.text()));App.render();App.toast('Yedek yüklendi')}catch(x){App.toast('Geçersiz yedek dosyası')}};
  if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js');
})();

(async()=>{
  // Tarayıcılar özel kapanış penceresine izin vermez; yalnızca kendi standart onayını gösterebilir.
  App.dataRevision=0;
  App.backupFresh=false;
  window.addEventListener('beforeunload',event=>{
    if(App.backupFresh===true)return;
    event.preventDefault();
    event.returnValue='';
  });
  // Store dışındaki modüllerin doğrudan localStorage yazımlarında da yedek iste.
  try{
    const markLocalChange=()=>{App.dataRevision=(App.dataRevision||0)+1;App.backupFresh=false};
    const originalSet=Storage.prototype.setItem;
    const originalRemove=Storage.prototype.removeItem;
    const originalClear=Storage.prototype.clear;
    Storage.prototype.setItem=function(key,value){const result=originalSet.call(this,key,value);if(this===window.localStorage)markLocalChange();return result};
    Storage.prototype.removeItem=function(key){const result=originalRemove.call(this,key);if(this===window.localStorage)markLocalChange();return result};
    Storage.prototype.clear=function(){const result=originalClear.call(this);if(this===window.localStorage)markLocalChange();return result};
  }catch(_){/* Bazı kısıtlı tarayıcı ortamlarında depolama prototipi değiştirilemeyebilir. */}
  document.getElementById('current-date').textContent=new Date().toLocaleDateString('tr-TR',{day:'numeric',month:'long',year:'numeric'});
  try{await Store.init()}catch(e){App.toast('Depolama açılamadı')}
  App.initTitleEditor&&App.initTitleEditor();
  App.checkTaskReminders&&App.checkTaskReminders();
  window.addEventListener('focus',()=>App.checkTaskReminders&&App.checkTaskReminders());
  window.addEventListener('hashchange',App.render);App.render();
  const side=document.getElementById('side');
  document.getElementById('menu').onclick=()=>side.classList.toggle('open');
  document.getElementById('scrim').onclick=()=>side.classList.remove('open');
  document.getElementById('nav').addEventListener('click',()=>side.classList.remove('open'));
  document.getElementById('logo-home').addEventListener('click',()=>side.classList.remove('open'));
  document.getElementById('bk').onclick=()=>App.createBackup?App.createBackup():App.toast('Yedek modülü yüklenemedi');
  document.getElementById('rs').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{if(App.restoreBackup)await App.restoreBackup(f);else App.toast('Geri yükleme modülü yüklenemedi')}catch(x){App.toast(x?.message||'Geçersiz yedek dosyası')}};
  if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js');
})();

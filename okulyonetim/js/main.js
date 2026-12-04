(async () => {
  const appShell = document.getElementById('appShell');
  document.getElementById('current-date').textContent = new Date().toLocaleDateString('tr-TR', {
    day: 'numeric', month: 'long', year: 'numeric'
  });
  window.addEventListener('pagehide', () => {
    appShell.classList.add('hidden');
    document.getElementById('authGate').classList.remove('hidden');
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) location.reload();
  });
  try {
    const auth = await AuthGate.begin();
    try {
      await Store.init(auth.vaultPassword, { useExisting: auth.useExistingVault });
    } catch (error) {
      console.error(error);
      alert(`Şifreli yerel kasa açılamadı. Veriler silinmedi.\n\n${error.message}\n\nVeri kasası parolasını kontrol edip yeniden deneyin. Yeni cihazda mevcut Drive kasasını açıyorsanız “Var olan veri kasasını açıyorum” seçeneğini işaretleyin. Parolayı değiştirmeyin veya IndexedDB'yi silmeyin.`);
      await AuthGate.lock();
      return;
    }

    document.getElementById('authGate').classList.add('hidden');
    appShell.classList.remove('hidden');
    window.addEventListener('hashchange', App.render);
    App.render();
    document.getElementById('menu').onclick = () => {
      const side = document.getElementById('side');
      side.classList.toggle('hidden');
      side.classList.add('fixed', 'inset-y-0', 'left-0', 'z-40');
    };
    document.getElementById('bk').onclick = () => Store.downloadBackup().catch(error => alert(`Şifreli yedek alınamadı: ${error.message}`));
    document.getElementById('rs').onchange = async event => {
      const file = event.target.files[0];
      if (!file) return;
      try {
        const result = await Store.importFile(file);
        App.render();
        alert(result);
      } catch (error) {
        if (error.message !== 'İçe aktarma iptal edildi.') alert(`Yedek açılamadı: ${error.message}`);
      } finally {
        event.target.value = '';
      }
    };
    document.getElementById('driveSyncBtn').onclick = () => DriveSync.sync();
    document.getElementById('secureLockBtn').onclick = () => {
      if (confirm('Oturumu kapatıp uygulamayı kilitlemek istiyor musunuz?')) {
        Store.lock();
        AuthGate.lock();
      }
    };
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('sw.js').catch(error => console.warn('Service Worker kurulamadı', error));
    }
  } catch (error) {
    console.error(error);
    alert(`Güvenli oturum başlatılamadı: ${error.message}`);
  }
})();

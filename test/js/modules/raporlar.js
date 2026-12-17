(() => {
  App.mods.raporlar = () => {
    const staff = App.store.rows('staff').length;
    const aidat = App.store.rows('aidat');
    const aidatSum = aidat.reduce((a,r) => a + (Number(r.tutar)||0), 0);
    const events = App.store.rows('etkinlik').length;
    const leaves = App.store.rows('izin').length;
    const tasks = App.store.rows('gorev');
    const openTasks = tasks.filter(r => r.durum !== 'Tamamlandı').length;
    const proj = App.store.rows('projeler').length;
    const dem = App.store.rows('demirbas').length;
    return `<div class="hd"><h2>Raporlar</h2></div>
      <div class="stats">
        <div class="stat pri"><p>Personel</p><b>${staff}</b></div>
        <div class="stat ok"><p>Aidat Toplamı</p><b>${App.TR(aidatSum)} ₺</b></div>
        <div class="stat pri"><p>Etkinlik</p><b>${events}</b></div>
        <div class="stat warn"><p>İzin Kaydı</p><b>${leaves}</b></div>
        <div class="stat pri"><p>Açık Görev</p><b>${openTasks}</b></div>
        <div class="stat pri"><p>Proje</p><b>${proj}</b></div>
        <div class="stat pri"><p>Demirbaş</p><b>${dem}</b></div>
      </div>
      <div class="card">
        <h3>Özet</h3>
        <p>Bu rapor uygulamada kayıtlı verilerin özetidir. Resmî belge yerine geçmez. Verileri kontrol ederek kullanın.</p>
      </div>`;
  };
})();

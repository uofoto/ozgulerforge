(() => {
  App.mods.home = () => {
    const tasks = App.store.rows('gorev');
    const open = tasks.filter(r => r.durum !== 'Tamamlandı').length;
    const leaves = App.store.rows('izin');
    const today = new Date().toISOString().slice(0,10);
    const activeLeaves = leaves.filter(r => r.bitis >= today).length;
    const events = App.store.rows('etkinlik').length;
    return `<div class="hd"><h2>Ana Sayfa</h2></div>
      <div class="stats">
        <div class="stat pri"><p>Açık Görev</p><b>${open}</b></div>
        <div class="stat warn"><p>Devam Eden İzin</p><b>${activeLeaves}</b></div>
        <div class="stat ok"><p>Etkinlik</p><b>${events}</b></div>
      </div>
      <div class="card">
        <h3>Hızlı Erişim</h3>
        <div class="grid-2">
          <a class="btn" href="#/kadro"><i class="fas fa-user-tie"></i> Personel</a>
          <a class="btn" href="#/aidat"><i class="fas fa-lira-sign"></i> Aidat</a>
          <a class="btn" href="#/etkinlik"><i class="fas fa-calendar"></i> Etkinlikler</a>
          <a class="btn" href="#/gorev"><i class="fas fa-tasks"></i> Görevler</a>
        </div>
      </div>
      <div class="card">
        <h3>Hatırlatma</h3>
        <div class="note warn"><i class="fas fa-exclamation-triangle"></i><span>Verileriniz bu cihazda saklanır. Düzenli yedek alın.</span></div>
      </div>`;
  };
})();

(() => {
  const KEY = 'aidat';
  const rows = () => App.store.rows(KEY);
  const save = r => App.store.saveRows(KEY, r);
  const sum = () => rows().reduce((a, r) => a + (Number(r.tutar) || 0), 0);
  App.mods.aidat = () => {
    const list = rows();
    return `<div class="hd"><h2>Aidat-Bağış</h2></div>
      <div class="stats">
        <div class="stat ok"><p>Toplam</p><b>${App.TR(sum())} ₺</b></div>
        <div class="stat pri"><p>Kayıt</p><b>${list.length}</b></div>
      </div>
      <div class="card">
        <h3>Yeni Kayıt</h3>
        <form class="form" id="aidat-form">
          <label>Öğrenci / Veli<input name="ad" required></label>
          <label>Sınıf<input name="sinif" maxlength="10"></label>
          <label>Tutar (₺)<input name="tutar" type="number" step="0.01" required></label>
          <label>Tarih<input name="tarih" type="date" required value="${new Date().toISOString().slice(0,10)}"></label>
          <div class="form-actions"><button class="btn pri" type="submit">Kaydet</button></div>
        </form>
      </div>
      <div class="card">
        <h3>Kayıtlar</h3>
        ${list.length ? `<table><thead><tr><th>Ad</th><th>Sınıf</th><th>Tutar</th><th>Tarih</th><th></th></tr></thead><tbody>
          ${list.map((r,i) => `<tr><td>${App.esc(r.ad)}</td><td>${App.esc(r.sinif||'')}</td><td>${App.TR(r.tutar)}</td><td>${r.tarih||''}</td><td><button class="btn err" data-del="${i}">Sil</button></td></tr>`).join('')}
        </tbody></table>` : '<div class="empty"><i class="fas fa-lira-sign"></i><p>Henüz kayıt yok.</p></div>'}
      </div>`;
  };
  document.addEventListener('submit', e => {
    if (e.target.id !== 'aidat-form') return;
    e.preventDefault();
    const f = new FormData(e.target);
    const r = rows();
    r.push({ ad: f.get('ad'), sinif: f.get('sinif'), tutar: f.get('tutar'), tarih: f.get('tarih') });
    save(r); App.toast('Kaydedildi'); App.render();
  });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-del]'); if (!b || !e.target.closest('#view')) return;
    if (!confirm('Silinsin mi?')) return;
    const r = rows(); r.splice(+b.dataset.del, 1); save(r); App.render();
  });
})();

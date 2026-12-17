(() => {
  const KEY = 'staff';
  const rows = () => App.store.rows(KEY);
  const save = r => App.store.saveRows(KEY, r);
  App.mods.kadro = () => {
    const list = rows();
    return `<div class="hd"><h2>Öğretmen ve Personel</h2></div>
      <div class="note info"><i class="fas fa-info-circle"></i><span>Hassas özlük veya sağlık verisi kaydetmeyin.</span></div>
      <div class="stats">
        <div class="stat pri"><p>Kayıtlı</p><b>${list.length}</b></div>
      </div>
      <div class="card">
        <h3>Yeni Kayıt</h3>
        <form class="form" id="staff-form">
          <label>Ad Soyad<input name="ad" required maxlength="80"></label>
          <label>Görev<input name="gorev" maxlength="60"></label>
          <label>Branş<input name="brans" maxlength="40"></label>
          <label>Telefon<input name="tel" maxlength="20"></label>
          <div class="form-actions"><button class="btn pri" type="submit">Kaydet</button></div>
        </form>
      </div>
      <div class="card">
        <h3>Liste (${list.length})</h3>
        ${list.length ? `<table><thead><tr><th>Ad Soyad</th><th>Görev</th><th>Branş</th><th>Telefon</th><th></th></tr></thead><tbody>
          ${list.map((r,i) => `<tr><td>${App.esc(r.ad)}</td><td>${App.esc(r.gorev||'')}</td><td>${App.esc(r.brans||'')}</td><td>${App.esc(r.tel||'')}</td><td><button class="btn err" data-del="${i}">Sil</button></td></tr>`).join('')}
        </tbody></table>` : '<div class="empty"><i class="fas fa-users"></i><p>Henüz personel yok.</p></div>'}
      </div>`;
  };
  document.addEventListener('submit', e => {
    if (e.target.id !== 'staff-form') return;
    e.preventDefault();
    const f = new FormData(e.target);
    const r = rows();
    r.push({ ad: f.get('ad'), gorev: f.get('gorev'), brans: f.get('brans'), tel: f.get('tel') });
    save(r); App.toast('Kaydedildi'); App.render();
  });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-del]'); if (!b) return;
    if (!confirm('Silinsin mi?')) return;
    const r = rows(); r.splice(+b.dataset.del, 1); save(r); App.render();
  });
})();

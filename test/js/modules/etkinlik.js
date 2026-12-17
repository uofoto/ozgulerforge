(() => {
  const KEY = 'etkinlik';
  const rows = () => App.store.rows(KEY);
  const save = r => App.store.saveRows(KEY, r);
  App.mods.etkinlik = () => {
    const list = rows().sort((a,b) => (b.tarih||'').localeCompare(a.tarih||''));
    return `<div class="hd"><h2>Etkinlikler</h2></div>
      <div class="card">
        <h3>Yeni Etkinlik</h3>
        <form class="form" id="etk-form">
          <label>Etkinlik Adı<input name="ad" required></label>
          <label>Tarih<input name="tarih" type="date" required></label>
          <label>Katılan Öğrenci<input name="katilan" type="number"></label>
          <label>Sorumlu<input name="sorumlu"></label>
          <div class="form-actions"><button class="btn pri" type="submit">Kaydet</button></div>
        </form>
      </div>
      <div class="card">
        <h3>Liste</h3>
        ${list.length ? `<table><thead><tr><th>Tarih</th><th>Etkinlik</th><th>Katılan</th><th>Sorumlu</th><th></th></tr></thead><tbody>
          ${list.map((r,i) => `<tr><td>${r.tarih||''}</td><td>${App.esc(r.ad)}</td><td>${r.katilan||''}</td><td>${App.esc(r.sorumlu||'')}</td><td><button class="btn err" data-del="${i}">Sil</button></td></tr>`).join('')}
        </tbody></table>` : '<div class="empty"><i class="fas fa-calendar"></i><p>Henüz etkinlik yok.</p></div>'}
      </div>`;
  };
  document.addEventListener('submit', e => {
    if (e.target.id !== 'etk-form') return;
    e.preventDefault();
    const f = new FormData(e.target);
    const r = rows();
    r.push({ ad: f.get('ad'), tarih: f.get('tarih'), katilan: f.get('katilan'), sorumlu: f.get('sorumlu') });
    save(r); App.toast('Kaydedildi'); App.render();
  });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-del]'); if (!b || location.hash !== '#/etkinlik') return;
    if (!confirm('Silinsin mi?')) return;
    const r = rows(); r.splice(+b.dataset.del, 1); save(r); App.render();
  });
})();

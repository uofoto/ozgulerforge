(() => {
  const KEY = 'rehberlik';
  const rows = () => App.store.rows(KEY);
  const save = r => App.store.saveRows(KEY, r);
  App.mods.rehberlik = () => {
    const list = rows();
    return `<div class="hd"><h2>Rehberlik</h2></div>
      <div class="note info"><i class="fas fa-info-circle"></i><span>Hassas öğrenci verisi kaydetmeyin. Yalnızca idari takip.</span></div>
      <div class="card">
        <h3>Yeni Kayıt</h3>
        <form class="form" id="reh-form">
          <label>Öğrenci Adı<input name="ad" required></label>
          <label>Sınıf<input name="sinif"></label>
          <label>Konu<input name="konu" required></label>
          <label>Tarih<input name="tarih" type="date" value="${new Date().toISOString().slice(0,10)}"></label>
          <div class="form-actions"><button class="btn pri" type="submit">Kaydet</button></div>
        </form>
      </div>
      <div class="card">
        <h3>Kayıtlar</h3>
        ${list.length ? `<table><thead><tr><th>Öğrenci</th><th>Sınıf</th><th>Konu</th><th>Tarih</th><th></th></tr></thead><tbody>
          ${list.map((r,i) => `<tr><td>${App.esc(r.ad)}</td><td>${App.esc(r.sinif||'')}</td><td>${App.esc(r.konu)}</td><td>${r.tarih||''}</td><td><button class="btn err" data-del="${i}">Sil</button></td></tr>`).join('')}
        </tbody></table>` : '<div class="empty"><i class="fas fa-heart"></i><p>Kayıt yok.</p></div>'}
      </div>`;
  };
  document.addEventListener('submit', e => {
    if (e.target.id !== 'reh-form') return;
    e.preventDefault();
    const f = new FormData(e.target);
    const r = rows();
    r.push({ ad: f.get('ad'), sinif: f.get('sinif'), konu: f.get('konu'), tarih: f.get('tarih') });
    save(r); App.toast('Kaydedildi'); App.render();
  });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-del]'); if (!b || location.hash !== '#/rehberlik') return;
    if (!confirm('Silinsin mi?')) return;
    const r = rows(); r.splice(+b.dataset.del, 1); save(r); App.render();
  });
})();

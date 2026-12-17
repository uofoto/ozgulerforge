(() => {
  const KEY = 'izin';
  const rows = () => App.store.rows(KEY);
  const save = r => App.store.saveRows(KEY, r);
  const today = () => new Date().toISOString().slice(0,10);
  const active = () => rows().filter(r => r.bitis >= today()).length;
  App.mods.izin = () => {
    const list = rows().sort((a,b) => (b.baslangic||'').localeCompare(a.baslangic||''));
    return `<div class="hd"><h2>İzin Takibi</h2></div>
      <div class="note warn"><i class="fas fa-shield-alt"></i><span>Hastalık tanısı veya sağlık detayı kaydetmeyin.</span></div>
      <div class="stats"><div class="stat warn"><p>Devam Eden</p><b>${active()}</b></div></div>
      <div class="card">
        <h3>Yeni İzin</h3>
        <form class="form" id="izin-form">
          <label>Personel<input name="person" required></label>
          <label>Tür<select name="tur"><option>Yıllık</option><option>Mazeret</option><option>Rapor</option><option>Diğer</option></select></label>
          <label>Başlangıç<input name="baslangic" type="date" required value="${today()}"></label>
          <label>Bitiş<input name="bitis" type="date" required value="${today()}"></label>
          <div class="form-actions"><button class="btn pri" type="submit">Kaydet</button></div>
        </form>
      </div>
      <div class="card">
        <h3>Kayıtlar</h3>
        ${list.length ? `<table><thead><tr><th>Personel</th><th>Tür</th><th>Başlangıç</th><th>Bitiş</th><th></th></tr></thead><tbody>
          ${list.map((r,i) => `<tr><td>${App.esc(r.person)}</td><td>${r.tur}</td><td>${r.baslangic}</td><td>${r.bitis}</td><td><button class="btn err" data-del="${i}">Sil</button></td></tr>`).join('')}
        </tbody></table>` : '<div class="empty"><i class="fas fa-user-check"></i><p>İzin kaydı yok.</p></div>'}
      </div>`;
  };
  document.addEventListener('submit', e => {
    if (e.target.id !== 'izin-form') return;
    e.preventDefault();
    const f = new FormData(e.target);
    const r = rows();
    r.push({ person: f.get('person'), tur: f.get('tur'), baslangic: f.get('baslangic'), bitis: f.get('bitis') });
    save(r); App.toast('Kaydedildi'); App.render();
  });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-del]'); if (!b || location.hash !== '#/izin') return;
    if (!confirm('Silinsin mi?')) return;
    const r = rows(); r.splice(+b.dataset.del, 1); save(r); App.render();
  });
})();

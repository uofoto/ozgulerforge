(() => {
  const KEY = 'gorev';
  const rows = () => App.store.rows(KEY);
  const save = r => App.store.saveRows(KEY, r);
  const open = () => rows().filter(r => r.durum !== 'Tamamlandı').length;
  App.mods.gorev = () => {
    const list = rows();
    return `<div class="hd"><h2>Görevler</h2></div>
      <div class="stats"><div class="stat pri"><p>Açık</p><b>${open()}</b></div></div>
      <div class="card">
        <h3>Yeni Görev</h3>
        <form class="form" id="gorev-form">
          <label>Başlık<input name="baslik" required></label>
          <label>Sorumlu<input name="sorumlu"></label>
          <label>Son Tarih<input name="tarih" type="date"></label>
          <label>Öncelik<select name="oncelik"><option>Normal</option><option>Yüksek</option><option>Düşük</option></select></label>
          <div class="form-actions"><button class="btn pri" type="submit">Kaydet</button></div>
        </form>
      </div>
      <div class="card">
        <h3>Liste</h3>
        ${list.length ? `<table><thead><tr><th>Başlık</th><th>Sorumlu</th><th>Tarih</th><th>Durum</th><th></th></tr></thead><tbody>
          ${list.map((r,i) => `<tr><td>${App.esc(r.baslik)}</td><td>${App.esc(r.sorumlu||'')}</td><td>${r.tarih||''}</td><td>${r.durum||'Bekliyor'}</td><td><button class="btn" data-toggle="${i}">${r.durum==='Tamamlandı'?'Geri Al':'Tamamla'}</button> <button class="btn err" data-del="${i}">Sil</button></td></tr>`).join('')}
        </tbody></table>` : '<div class="empty"><i class="fas fa-tasks"></i><p>Görev yok.</p></div>'}
      </div>`;
  };
  document.addEventListener('submit', e => {
    if (e.target.id !== 'gorev-form') return;
    e.preventDefault();
    const f = new FormData(e.target);
    const r = rows();
    r.push({ baslik: f.get('baslik'), sorumlu: f.get('sorumlu'), tarih: f.get('tarih'), oncelik: f.get('oncelik'), durum: 'Bekliyor' });
    save(r); App.toast('Kaydedildi'); App.render();
  });
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-toggle]'); if (t && location.hash === '#/gorev') {
      const r = rows(); r[+t.dataset.toggle].durum = r[+t.dataset.toggle].durum === 'Tamamlandı' ? 'Bekliyor' : 'Tamamlandı';
      save(r); App.render(); return;
    }
    const b = e.target.closest('[data-del]'); if (b && location.hash === '#/gorev') {
      if (!confirm('Silinsin mi?')) return;
      const r = rows(); r.splice(+b.dataset.del, 1); save(r); App.render();
    }
  });
})();

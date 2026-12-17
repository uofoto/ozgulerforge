/* Okul Yönetim Sistemi — Çekirdek */
window.App = (() => {
  const store = {
    get(k, d = null) { try { const v = localStorage.getItem('mni_' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem('mni_' + k, JSON.stringify(v)); return true; } catch { return false; } },
    rows(id) { return this.get('tbl_' + id, []); },
    saveRows(id, rows) { return this.set('tbl_' + id, rows); }
  };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&','<':'<','>':'>','"':'"',"'":'&#39;'}[c]));
  const TR = n => Number(n || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const toast = msg => { const t = document.getElementById('toast'); t.textContent = msg; t.classList.add('show'); setTimeout(() => t.classList.remove('show'), 2400); };
  const mods = {};
  const render = () => {
    const h = location.hash.slice(2) || 'home';
    const el = document.getElementById('view');
    el.innerHTML = mods[h] ? mods[h]() : mods.home();
    document.querySelectorAll('.nav a').forEach(a => a.classList.toggle('on', a.dataset.id === h));
  };
  const go = id => { location.hash = '#/' + id; };
  window.addEventListener('hashchange', render);
  return { store, esc, TR, toast, mods, render, go };
})();

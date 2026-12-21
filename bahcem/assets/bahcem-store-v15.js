// Kayıtlar IndexedDB'de tutulur (localStorage'ın küçük sınırı yerine) ve yedek durumu izlenir.
(() => {
  'use strict';
  const KEY = 'bahcem-local-data-v1';
  const FLAG = 'bahcem-idb';
  const INFO = 'bahcem-backup-info';
  const DAY = 86400000;
  let db = null;
  let mode = 'idb';

  const open = () => new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('zaman aşımı')), 8000);
    const request = indexedDB.open('bahcem', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('kv');
    request.onsuccess = () => { clearTimeout(timer); resolve(request.result); };
    request.onerror = () => { clearTimeout(timer); reject(request.error); };
  });
  const run = (type, action) => new Promise((resolve, reject) => {
    const tx = db.transaction('kv', type);
    const request = action(tx.objectStore('kv'));
    tx.oncomplete = () => resolve(request.result);
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
  const legacy = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (_) { return null; } };

  const store = window.bahcemStore = { data: null };

  store.ready = (async () => {
    try {
      db = await open();
      const saved = await run('readonly', (s) => s.get('data'));
      if (saved) {
        store.data = saved;
        // Taşıma bir önceki açılışta doğrulandı; eski kopya artık silinebilir.
        if (localStorage.getItem(FLAG)) localStorage.removeItem(KEY);
      } else {
        store.data = legacy();
        if (store.data) {
          await run('readwrite', (s) => s.put(store.data, 'data'));
          if (!(await run('readonly', (s) => s.get('data')))) throw new Error('taşınamadı');
        }
      }
      localStorage.setItem(FLAG, '1');
    } catch (_) {
      if (localStorage.getItem(FLAG)) {
        // Kayıtlar IndexedDB'de ama açılamıyor: boş veriyi üstlerine yazma.
        mode = 'locked';
        setTimeout(() => window.alert('Kayıtlar şu an açılamadı. Hiçbir şey silinmedi. Uygulamayı kapatıp yeniden aç; bu haldeyken yeni kayıt ekleme.'), 500);
      } else {
        mode = 'local';
        store.data = legacy();
      }
    }
    navigator.storage?.persist?.().catch(() => {});
  })();

  store.save = async (data) => {
    if (mode === 'locked') throw new Error('kilitli');
    if (mode === 'local') localStorage.setItem(KEY, JSON.stringify(data));
    else await run('readwrite', (s) => s.put(data, 'data'));
    store.data = data;
    window.dispatchEvent(new Event('bahcem-saved'));
  };

  // Yedeğe giren kayıtların parmak izi: görev, günlük, harcama ve fotoğraf kimlikleri.
  // Bunlardan biri yedekten sonra değiştiyse "yeni veri var" sayılır.
  store.signature = (data) => {
    const text = JSON.stringify([data.tasks, data.entries, data.expenses, data.photos.map((p) => p.id)]);
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(36) + ':' + text.length;
  };

  store.markBackup = (data) => {
    try { localStorage.setItem(INFO, JSON.stringify({ at: Date.now(), ids: data.photos.map((p) => p.id), sig: store.signature(data) })); } catch (_) {}
    window.dispatchEvent(new Event('bahcem-backup'));
  };

  store.backupStatus = (data) => {
    let info = null;
    try { info = JSON.parse(localStorage.getItem(INFO) || 'null'); } catch (_) {}
    const total = data.photos.length + data.tasks.length + data.entries.length + data.expenses.length;
    if (!total) return null;
    if (!info) return { due: true, changed: true, text: 'Henüz hiç yedek almadın.' };
    const days = Math.floor((Date.now() - info.at) / DAY);
    const known = new Set(info.ids);
    const fresh = data.photos.filter((p) => !known.has(p.id)).length;
    // Eski yedek kaydında parmak izi yoksa yalnızca yeni fotoğraflara bakılır.
    const changed = info.sig ? info.sig !== store.signature(data) : fresh > 0;
    const when = days < 1 ? 'bugün' : `${days} gün önce`;
    return { due: days >= 14 || changed, changed, text: `Son yedek: ${when}${fresh ? ` · ${fresh} yeni fotoğraf yedeklenmedi` : ''}` };
  };

  // Paylaşım ekranı açılabiliyorsa Drive'a kaydedilebilir. Tarayıcılar .json paylaştırmadığı için .txt gönderilir.
  store.share = async (json, name) => {
    // Bilgisayarda paylaşım penceresi Drive'a kaydetmeye yaramıyor: dosyayı doğrudan indir.
    const mobile = navigator.userAgentData?.mobile || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
      || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (!mobile) return 'unsupported';
    const file = new File([json], name.replace(/\.json$/, '.txt'), { type: 'text/plain' });
    if (!navigator.canShare?.({ files: [file] })) return 'unsupported';
    try { await navigator.share({ files: [file], title: 'Bahçem yedeği' }); return 'shared'; }
    catch (error) { return error.name === 'AbortError' ? 'cancelled' : 'unsupported'; }
  };
})();

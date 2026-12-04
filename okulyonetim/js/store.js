/* Yerel kasa: IndexedDB'ye yalnızca AES-GCM şifreli paket yazılır. */
const Store = (() => {
  const DB_NAME = 'mni-okul';
  const DB_VERSION = 1;
  const VAULT_KEY = '__mni_encrypted_v1';
  const REMOTE_HASH_KEY = 'mni-okul-drive-md5-v1';
  let db = null;
  let cache = {};
  let timers = {};
  let password = '';
  let dirty = false;
  let hasVault = false;
  let writeQueue = Promise.resolve();
  let revision = 0;

  const clone = value => JSON.parse(JSON.stringify(value));
  const say = text => {
    const node = document.getElementById('sync');
    if (node) node.textContent = text;
  };
  const tx = mode => db.transaction('kv', mode).objectStore('kv');
  const vaultPayload = () => ({ format: 'mni-okul-vault', version: 1, data: cache });

  function openDB() {
    if (db) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains('kv')) req.result.createObjectStore('kv');
      };
      req.onerror = () => reject(req.error || new Error('Yerel kasa açılamadı.'));
      req.onsuccess = () => { db = req.result; resolve(); };
    });
  }

  function readAll() {
    return new Promise((resolve, reject) => {
      const out = {};
      const request = tx('readonly').openCursor();
      request.onerror = () => reject(request.error || new Error('Yerel kayıtlar okunamadı.'));
      request.onsuccess = event => {
        const cursor = event.target.result;
        if (!cursor) return resolve(out);
        out[String(cursor.key)] = cursor.value;
        cursor.continue();
      };
    });
  }

  async function writeEncrypted(clean = false) {
    if (!db || !password) throw new Error('Kasa kilitli.');
    const writtenRevision = revision;
    const envelope = await VaultCrypto.encryptData(vaultPayload(), password);
    const keys = await new Promise((resolve, reject) => {
      const request = tx('readonly').getAllKeys();
      request.onsuccess = () => resolve(request.result.map(String));
      request.onerror = () => reject(request.error);
    });
    await new Promise((resolve, reject) => {
      const transaction = db.transaction('kv', 'readwrite');
      const store = transaction.objectStore('kv');
      store.put(envelope, VAULT_KEY);
      keys.filter(key => key !== VAULT_KEY).forEach(key => store.delete(key));
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error || new Error('Şifreli kayıt yazılamadı.'));
      transaction.onabort = () => reject(transaction.error || new Error('Şifreli kayıt iptal edildi.'));
    });
    hasVault = true;
    if (clean && revision === writtenRevision) dirty = false;
  }

  function queueWrite() {
    writeQueue = writeQueue.catch(() => {}).then(() => writeEncrypted(false));
    return writeQueue;
  }

  async function localVaultPresent() {
    await openDB();
    return new Promise((resolve, reject) => {
      const request = tx('readonly').get(VAULT_KEY);
      request.onsuccess = () => resolve(Boolean(request.result));
      request.onerror = () => reject(request.error || new Error('Yerel kasa denetlenemedi.'));
    });
  }

  async function init(pass, options = {}) {
    password = String(pass || '');
    if (password.length < 8) throw new Error('Şifreleme için oturum parolası geçersiz.');
    await openDB();
    const all = await readAll();
    if (all[VAULT_KEY]) {
      const decoded = await VaultCrypto.decryptData(all[VAULT_KEY], password);
      if (!decoded || decoded.format !== 'mni-okul-vault' || decoded.version !== 1 ||
          !decoded.data || typeof decoded.data !== 'object' || Array.isArray(decoded.data)) {
        throw new Error('Yerel şifreli kasa biçimi geçersiz.');
      }
      cache = decoded.data;
      hasVault = true;
      dirty = false;
      say('Bu cihazdaki kasa açıldı');
      return;
    }

    // Önceki sürümlerde tablolar açık biçimde IndexedDB'ye yazılmış olabilir.
    const legacy = {};
    for (const [key, value] of Object.entries(all)) {
      if (key !== VAULT_KEY && !key.startsWith('__')) legacy[key] = value;
    }
    cache = { ...cache, ...legacy };
    hasVault = false;
    dirty = Object.keys(legacy).length > 0;
    if (dirty) revision += 1;
    if (options.useExisting && !Object.keys(legacy).length) {
      say('Drive kasası bağlanınca şifreli dosya bu cihaza alınacak');
      return;
    }
    await writeEncrypted(true);
    say(Object.keys(legacy).length ? 'Eski yerel kayıtlar şifrelenerek taşındı' : 'Şifreli yerel kasa hazır');
  }

  function get(key, seed) {
    if (!Object.prototype.hasOwnProperty.call(cache, key)) cache[key] = clone(seed ?? []);
    return cache[key];
  }

  function save(key) {
    clearTimeout(timers[key]);
    dirty = true;
    revision += 1;
    say('Bu cihazda şifreli kaydediliyor…');
    timers[key] = setTimeout(() => {
      queueWrite().then(() => say('Bu cihazda şifreli kaydedildi; Drive için eşitleyin'))
        .catch(error => { console.error(error); say('Şifreli yerel kayıt başarısız'); });
    }, 350);
  }

  async function flush() {
    Object.values(timers).forEach(clearTimeout);
    timers = {};
    await writeQueue;
    if (dirty || !hasVault) await queueWrite();
    await writeQueue;
  }

  async function restore(object) {
    if (!object || typeof object !== 'object' || Array.isArray(object)) {
      throw new Error('Yedek biçimi geçersiz.');
    }
    cache = clone(object);
    dirty = true;
    revision += 1;
    await queueWrite();
  }

  async function importFile(file) {
    const parsed = JSON.parse(await file.text());
    if (parsed && parsed.format === 'mni-okul-aesgcm-v1') {
      const decoded = await VaultCrypto.decryptData(parsed, password);
      if (!decoded || !['mni-okul-backup', 'mni-okul-drive', 'mni-okul-vault'].includes(decoded.format) ||
          !decoded.data || typeof decoded.data !== 'object' || Array.isArray(decoded.data)) {
        throw new Error('Şifreli yedek içeriği tanınmadı.');
      }
      await restore(decoded.data);
      return 'Şifreli yedek açıldı ve bu cihazda tekrar şifrelendi.';
    }
    if (!confirm('Bu eski JSON yedeği şifresiz. Dosya yalnızca bu tarayıcıda açılacak ve hemen şifreli yerel kasaya yazılacak. Devam edilsin mi?')) {
      throw new Error('İçe aktarma iptal edildi.');
    }
    await restore(parsed);
    return 'Eski JSON yedeği içe aktarıldı ve bu cihazda şifrelendi.';
  }

  async function downloadBackup() {
    await flush();
    const envelope = await VaultCrypto.encryptData({
      format: 'mni-okul-backup', version: 1, createdAt: new Date().toISOString(), data: cache
    }, password);
    const blob = new Blob([JSON.stringify(envelope)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `mni-sifreli-yedek-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    say('Şifreli yedek indirildi');
  }

  async function createDriveEnvelope() {
    await flush();
    const syncRevision = revision;
    const envelope = await VaultCrypto.encryptData({
      format: 'mni-okul-drive', version: 1, updatedAt: new Date().toISOString(), data: cache
    }, password);
    return { envelope, revision: syncRevision };
  }

  async function applyDriveEnvelope(envelope, expectedRevision) {
    const decoded = await VaultCrypto.decryptData(envelope, password);
    if (!decoded || decoded.format !== 'mni-okul-drive' || decoded.version !== 1 ||
        !decoded.data || typeof decoded.data !== 'object' || Array.isArray(decoded.data)) {
      throw new Error('Drive dosyası bu uygulamanın geçerli kasası değil.');
    }
    if (expectedRevision !== undefined && revision !== expectedRevision) {
      throw new Error('Eşitleme sırasında bu cihazda yeni değişiklik yapıldı. Veriler korunarak eşitleme durduruldu; yeniden deneyin.');
    }
    cache = decoded.data;
    dirty = false;
    revision += 1;
    const appliedRevision = revision;
    await writeEncrypted(true);
    return appliedRevision;
  }

  function isEmpty() {
    const values = Object.values(cache);
    return values.every(value => Array.isArray(value) && value.length === 0);
  }

  function markSynced(hash, syncedRevision) {
    if (syncedRevision === undefined || syncedRevision === revision) dirty = false;
    if (hash) {
      try { localStorage.setItem(REMOTE_HASH_KEY, hash); } catch (_) {}
    }
  }

  function lastRemoteHash() {
    try { return localStorage.getItem(REMOTE_HASH_KEY) || ''; } catch (_) { return ''; }
  }

  function lock() {
    Object.values(timers).forEach(clearTimeout);
    timers = {};
    cache = {};
    password = '';
    dirty = false;
    hasVault = false;
    revision += 1;
    if (db) db.close();
    db = null;
  }

  return {
    init, localVaultPresent, get, save, cache: () => cache, restore, importFile, downloadBackup,
    flush, createDriveEnvelope, applyDriveEnvelope, isEmpty,
    isDirty: () => dirty, hasVault: () => hasVault, revision: () => revision,
    markSynced, lastRemoteHash, lock
  };
})();

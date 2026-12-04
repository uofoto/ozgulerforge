/* Google Drive appDataFolder: OAuth token bellekte tutulur, yüklenen dosya AES-GCM şifrelidir. */
window.DriveSync = (() => {
  const API = 'https://www.googleapis.com/drive/v3';
  const UPLOAD = 'https://www.googleapis.com/upload/drive/v3';
  const USERINFO = 'https://www.googleapis.com/oauth2/v3/userinfo';
  const SCOPE = 'openid email https://www.googleapis.com/auth/drive.appdata';
  let accessToken = '';
  let expiresAt = 0;
  let running = false;
  let accountEmail = '';

  const $ = id => document.getElementById(id);
  const status = text => { const node = $('sync'); if (node) node.textContent = text; };
  const config = () => window.APP_CONFIG || {};

  function requestAccessToken() {
    const c = config();
    if (!c.googleClientId || c.googleClientId.includes('YOUR_GOOGLE')) {
      return Promise.reject(new Error('Drive kurulumu eksik: js/config.js içindeki Google OAuth Client ID değerini girin.'));
    }
    if (!window.google?.accounts?.oauth2) {
      return Promise.reject(new Error('Google kimlik doğrulama kütüphanesi yüklenmedi. İnternet bağlantısını kontrol edin.'));
    }
    return new Promise((resolve, reject) => {
      const client = google.accounts.oauth2.initTokenClient({
        client_id: c.googleClientId,
        scope: SCOPE,
        callback: response => {
          if (response.error || !response.access_token) {
            reject(new Error(response.error_description || response.error || 'Google Drive izni alınamadı.'));
            return;
          }
          accessToken = response.access_token;
          expiresAt = Date.now() + (Number(response.expires_in || 3600) * 1000) - 45000;
          resolve(accessToken);
        },
        error_callback: error => reject(new Error(error?.message || 'Google izin penceresi açılamadı.'))
      });
      client.requestAccessToken({ prompt: 'select_account' });
    });
  }

  async function ensureToken() {
    if (accessToken && Date.now() < expiresAt) return accessToken;
    const token = await requestAccessToken();
    const response = await fetch(USERINFO, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
    if (!response.ok) { accessToken = ''; throw new Error('Google hesabı doğrulanamadı.'); }
    const user = await response.json();
    const owner = String(config().ownerEmail || '').toLowerCase();
    if (!user.email_verified || String(user.email || '').toLowerCase() !== owner) {
      accessToken = '';
      expiresAt = 0;
      throw new Error(`Drive eşitlemesi yalnızca ${owner} Google hesabında kullanılabilir.`);
    }
    accountEmail = user.email;
    return token;
  }

  async function api(url, options = {}) {
    const token = accessToken;
    const response = await fetch(url, {
      ...options,
      cache: 'no-store',
      headers: { ...(options.headers || {}), Authorization: `Bearer ${token}` }
    });
    if (response.status === 401) {
      accessToken = '';
      expiresAt = 0;
      throw new Error('Google Drive oturumunun süresi doldu. Yeniden eşitle düğmesine basın.');
    }
    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Google Drive hatası (${response.status}): ${body.slice(0, 300)}`);
    }
    if (response.status === 204) return {};
    return response.json();
  }

  async function listVaults() {
    const params = new URLSearchParams({
      spaces: 'appDataFolder',
      q: `name = '${String(config().driveFileName || 'okulyonetim-secure-v1.json').replace(/'/g, "\\'")}' and trashed = false`,
      pageSize: '100',
      orderBy: 'modifiedTime desc',
      fields: 'files(id,name,modifiedTime,md5Checksum)'
    });
    const result = await api(`${API}/files?${params.toString()}`);
    return (result.files || []).sort((a, b) => String(b.modifiedTime).localeCompare(String(a.modifiedTime)));
  }

  async function metadata(fileId) {
    const params = new URLSearchParams({ fields: 'id,name,modifiedTime,md5Checksum' });
    return api(`${API}/files/${encodeURIComponent(fileId)}?${params}`);
  }

  async function readFile(fileId) {
    const response = await fetch(`${API}/files/${encodeURIComponent(fileId)}?alt=media`, {
      headers: { Authorization: `Bearer ${accessToken}` }, cache: 'no-store'
    });
    if (!response.ok) throw new Error(`Şifreli Drive dosyası okunamadı (${response.status}).`);
    return response.json();
  }

  async function uploadFile(fileId, envelope) {
    const body = JSON.stringify(envelope);
    let result;
    if (fileId) {
      const params = new URLSearchParams({ uploadType: 'media', fields: 'id,modifiedTime,md5Checksum' });
      result = await api(`${UPLOAD}/files/${encodeURIComponent(fileId)}?${params}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body
      });
    } else {
      const boundary = `mni_${crypto.randomUUID().replace(/-/g, '')}`;
      const metadataPart = JSON.stringify({
        name: config().driveFileName || 'okulyonetim-secure-v1.json',
        mimeType: 'application/json',
        parents: ['appDataFolder']
      });
      const multipart = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadataPart}\r\n--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${body}\r\n--${boundary}--`;
      const params = new URLSearchParams({ uploadType: 'multipart', fields: 'id,modifiedTime,md5Checksum' });
      result = await api(`${UPLOAD}/files?${params}`, {
        method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${boundary}` }, body: multipart
      });
    }
    if (!result.md5Checksum && result.id) result = await metadata(result.id);
    return result;
  }

  function chooseConflict(remoteName) {
    const modal = $('driveConflict');
    if (!modal) return Promise.resolve('cancel');
    $('driveConflictText').textContent = `Drive'daki şifreli dosya (${remoteName}) son eşitlemeden sonra değişmiş; bu cihazda da kaydedilmemiş değişiklik var. Hangisi korunsun?`;
    modal.classList.remove('hidden');
    return new Promise(resolve => {
      const finish = choice => {
        modal.classList.add('hidden');
        $('driveUseRemote').onclick = null;
        $('driveUseLocal').onclick = null;
        $('driveCancelConflict').onclick = null;
        resolve(choice);
      };
      $('driveUseRemote').onclick = () => finish('remote');
      $('driveUseLocal').onclick = () => finish('local');
      $('driveCancelConflict').onclick = () => finish('cancel');
    });
  }

  async function downloadRemote(file) {
    const expectedRevision = Store.revision();
    const envelope = await readFile(file.id);
    const appliedRevision = await Store.applyDriveEnvelope(envelope, expectedRevision);
    const fresh = await metadata(file.id);
    Store.markSynced(fresh.md5Checksum || file.md5Checksum || '', appliedRevision);
    status(`Drive'dan alındı · ${new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}`);
  }

  async function uploadLocal(file) {
    const snapshot = await Store.createDriveEnvelope();
    const result = await uploadFile(file?.id, snapshot.envelope);
    Store.markSynced(result.md5Checksum || '', snapshot.revision);
    status(`Drive'a şifreli kaydedildi · ${new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}`);
  }

  async function sync() {
    if (running) return;
    running = true;
    const button = $('driveSyncBtn');
    if (button) button.disabled = true;
    status('Google hesabı bekleniyor…');
    try {
      // İzin penceresini kullanıcı tıklaması bağlamında aç.
      await ensureToken();
      await Store.flush();
      const files = await listVaults();
      const remote = files[0] || null;
      const lastHash = Store.lastRemoteHash();

      if (!remote) {
        if (!Store.isEmpty() && !confirm('Drive’da henüz yedek yok. Bu cihazdaki kayıtlar şifrelenerek Drive’a yüklensin mi?')) {
          status('Eşitleme iptal edildi');
          return;
        }
        await uploadLocal(null);
        return;
      }

      if (Store.isEmpty()) {
        await downloadRemote(remote);
        return;
      }

      const remoteChanged = Boolean(lastHash && remote.md5Checksum && lastHash !== remote.md5Checksum);
      if (!lastHash) {
        const choice = await chooseConflict('ilk eşitleme');
        if (choice === 'remote') await downloadRemote(remote);
        else if (choice === 'local') await uploadLocal(remote);
        else status('Eşitleme iptal edildi; veriler değişmedi');
        return;
      }
      if (remoteChanged && Store.isDirty()) {
        const choice = await chooseConflict('başka cihaz');
        if (choice === 'remote') await downloadRemote(remote);
        else if (choice === 'local') await uploadLocal(remote);
        else status('Çakışma nedeniyle eşitleme durduruldu');
        return;
      }
      if (remoteChanged) {
        await downloadRemote(remote);
        return;
      }
      if (Store.isDirty()) {
        await uploadLocal(remote);
        return;
      }
      status(`Güncel · ${accountEmail}`);
    } catch (error) {
      console.error(error);
      status(`Eşitleme tamamlanmadı: ${error.message}`);
      alert(`Google Drive eşitlemesi tamamlanamadı.\n\n${error.message}`);
    } finally {
      running = false;
      if (button) button.disabled = false;
    }
  }

  return { sync };
})();

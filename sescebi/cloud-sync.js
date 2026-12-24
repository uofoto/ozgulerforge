// Ses Cebi - Otomatik Google Drive (appDataFolder) Yedekleme Modülü
// Tüm ses dosyalarını, klasörleri, çalma listelerini ve favorileri kullanıcının kendi Drive alanına yedekler.

const GOOGLE_CLIENT_ID = '737017356172-b9m6rbst8qk8iphlc257aj5jqbge6lg0.apps.googleusercontent.com';
const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.appdata https://www.googleapis.com/auth/userinfo.email';
const SESSION_KEY = 'sescebi-drive-session';
const LAST_SYNC_KEY = 'sescebi-drive-last-sync';
const PUSH_DELAY_MS = 8000; // Değişiklikten 8 saniye sonra otomatik buluta gönderir

export function songKey(song) {
  const name = String(song?.name || '').normalize('NFC').toLocaleLowerCase('tr').trim();
  const seconds = Math.round(Number(song?.duration) || 0);
  return `${name}|${seconds}`;
}

export function initCloudSync({
  getSongs,
  getStats,
  getFolders,
  getPlaylists,
  saveSong,
  deleteLocalSong,
  restoreMetadata,
  persistStats,
  refresh,
  toast,
}) {
  let session = loadSession();
  let tokenClient = null;
  let syncing = false;
  let timer = 0;
  let box = null;
  let consentGiven = !!session;

  function loadSession() {
    try {
      const raw = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
      if (raw && raw.accessToken && raw.exp > Date.now()) return raw;
    } catch { /* yoksay */ }
    return null;
  }

  function saveSession(value) {
    session = value;
    try {
      if (value) localStorage.setItem(SESSION_KEY, JSON.stringify(value));
      else localStorage.removeItem(SESSION_KEY);
    } catch { /* yoksay */ }
  }

  function loadGoogleScript() {
    if (window.google?.accounts?.oauth2) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const existing = document.querySelector('script[data-gsi]');
      if (existing) {
        existing.addEventListener('load', resolve);
        existing.addEventListener('error', reject);
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.dataset.gsi = '1';
      script.onload = resolve;
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }

  async function ensureToken(interactive = false) {
    if (session && session.exp > Date.now() + 30000) return session.accessToken;
    await loadGoogleScript();
    return new Promise((resolve, reject) => {
      if (!tokenClient) {
        tokenClient = window.google.accounts.oauth2.initTokenClient({
          client_id: GOOGLE_CLIENT_ID,
          scope: DRIVE_SCOPE,
          callback: () => {},
        });
      }
      tokenClient.callback = async (resp) => {
        if (resp.error) {
          saveSession(null);
          renderUi();
          reject(new Error('Google yetkilendirmesi tamamlanamadı.'));
          return;
        }
        let email = session?.email || '';
        if (!email) {
          try {
            const infoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
              headers: { Authorization: `Bearer ${resp.access_token}` },
            });
            const info = await infoRes.json();
            email = info.email || 'Google Hesabı';
          } catch {
            email = 'Google Hesabı';
          }
        }
        saveSession({
          accessToken: resp.access_token,
          email,
          exp: Date.now() + (Number(resp.expires_in) || 3500) * 1000,
        });
        renderUi();
        resolve(resp.access_token);
      };
      tokenClient.requestAccessToken({ prompt: interactive ? 'consent' : 'none' });
    });
  }

  async function driveFetch(url, options = {}, interactive = false) {
    const token = await ensureToken(interactive);
    const headers = new Headers(options.headers || {});
    headers.set('Authorization', `Bearer ${token}`);
    const res = await fetch(url, { ...options, headers });
    if (res.status === 401) {
      saveSession(null);
      renderUi();
      throw new Error('Oturum süresi doldu, lütfen tekrar giriş yapın.');
    }
    if (!res.ok) throw new Error(`Drive hatası (${res.status})`);
    return res;
  }

  // Gizli appDataFolder içindeki tüm dosyaları listeler
  async function listAppFiles(interactive = false) {
    const q = encodeURIComponent("'appDataFolder' in parents and trashed = false");
    const fields = encodeURIComponent('files(id, name, size, modifiedTime)');
    const res = await driveFetch(
      `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&fields=${fields}&pageSize=1000`,
      {},
      interactive
    );
    const data = await res.json();
    return data.files || [];
  }

  // Drive'a dosya yükler veya günceller (Multipart Upload)
  async function uploadDriveFile(name, blob, existingId = null, interactive = false) {
    const metadata = existingId ? { name } : { name, parents: ['appDataFolder'] };
    const form = new FormData();
    form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
    form.append('file', blob);

    const url = existingId
      ? `https://www.googleapis.com/upload/drive/v3/files/${existingId}?uploadType=multipart`
      : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart';

    const res = await driveFetch(url, { method: existingId ? 'PATCH' : 'POST', body: form }, interactive);
    return res.json();
  }

  async function deleteDriveFile(fileId) {
    await driveFetch(`https://www.googleapis.com/drive/v3/files/${fileId}`, { method: 'DELETE' });
  }

  // 1. BULUTA GÖNDER (Otomatik veya Manuel)
  async function pushToDrive({ quiet = true, interactive = false } = {}) {
    if (!session && !interactive) return;
    if (syncing) return;
    syncing = true;
    renderUi();

    try {
      const remoteFiles = await listAppFiles(interactive);
      const remoteByName = new Map(remoteFiles.map((f) => [f.name, f]));
      const songs = getSongs();
      const activeAudioNames = new Set();

      // Yeni veya güncellenmiş ses dosyalarını Drive'a yükle
      for (const song of songs) {
        const audioFileName = `audio_${song.id}.bin`;
        activeAudioNames.add(audioFileName);
        const existing = remoteByName.get(audioFileName);
        if (!existing || Number(existing.size) !== song.blob.size) {
          if (!quiet) toast(`Yükleniyor: ${song.name}…`);
          await uploadDriveFile(audioFileName, song.blob, existing?.id || null, interactive);
        }
      }

      // Yerelden silinmiş seslerin Drive kopyalarını temizle
      for (const file of remoteFiles) {
        if (file.name.startsWith('audio_') && !activeAudioNames.has(file.name)) {
          await deleteDriveFile(file.id);
        }
      }

      // Tüm üst verileri (liste, klasörler, çalma listeleri, favoriler, istatistikler) tek JSON olarak kaydet
      const manifest = {
        v: 2,
        updatedAt: Date.now(),
        folders: getFolders(),
        playlists: getPlaylists(),
        stats: getStats(),
        songs: songs.map((s) => ({
          id: s.id,
          name: s.name,
          type: s.type,
          size: s.size,
          duration: s.duration,
          createdAt: s.createdAt,
          source: s.source,
          favorite: !!s.favorite,
          category: s.category || '',
          note: s.note || '',
          tags: s.tags || [],
        })),
      };

      const manifestBlob = new Blob([JSON.stringify(manifest)], { type: 'application/json' });
      const existingManifest = remoteByName.get('sescebi-manifest.json');
      await uploadDriveFile('sescebi-manifest.json', manifestBlob, existingManifest?.id || null, interactive);

      try { localStorage.setItem(LAST_SYNC_KEY, String(Date.now())); } catch {}
      if (!quiet) toast(`Tüm arşiv (${songs.length} ses) Google Drive'a yedeklendi.`);
    } catch (error) {
      if (!quiet) toast(error instanceof Error ? error.message : 'Buluta gönderme başarısız.', true);
    } finally {
      syncing = false;
      renderUi();
    }
  }

  // 2. BULUTTAN İNDİR (Önbellek silindiğinde tek tıkla geri yükleme)
  async function pullFromDrive({ interactive = true } = {}) {
    if (syncing) return;
    syncing = true;
    renderUi();

    try {
      toast('Google Drive yedeği kontrol ediliyor…');
      const remoteFiles = await listAppFiles(interactive);
      const manifestFile = remoteFiles.find((f) => f.name === 'sescebi-manifest.json');
      if (!manifestFile) {
        toast('Google Drive hesabınızda kayıtlı bir Ses Cebi yedeği bulunamadı.', true);
        return;
      }

      const manifestRes = await driveFetch(
        `https://www.googleapis.com/drive/v3/files/${manifestFile.id}?alt=media`,
        {},
        interactive
      );
      const manifest = await manifestRes.json();
      if (!manifest || !Array.isArray(manifest.songs)) {
        throw new Error('Buluttaki yedek dosyası okunamadı.');
      }

      // Klasörleri, çalma listelerini ve dinleme istatistiklerini geri yükle
      restoreMetadata({
        folders: manifest.folders,
        playlists: manifest.playlists,
        stats: manifest.stats,
      });

      const localSongs = getSongs();
      const localMap = new Map(localSongs.map((s) => [s.id, s]));
      const remoteAudioMap = new Map(remoteFiles.map((f) => [f.name, f]));

      let downloaded = 0;
      let updated = 0;

      for (const item of manifest.songs) {
        const existingLocal = localMap.get(item.id);
        if (existingLocal) {
          // Ses zaten cihazda varsa sadece favori, ad, not, klasör gibi bilgileri güncelle
          Object.assign(existingLocal, {
            name: item.name,
            favorite: !!item.favorite,
            category: item.category || undefined,
            note: item.note || undefined,
            tags: item.tags?.length ? item.tags : undefined,
          });
          await saveSong(existingLocal);
          updated++;
        } else {
          // Ses cihazda yoksa Drive'dan indir ve IndexedDB'ye kaydet
          const remoteAudio = remoteAudioMap.get(`audio_${item.id}.bin`);
          if (!remoteAudio) continue;
          toast(`İndiriliyor (${downloaded + 1}): ${item.name}…`);
          const audioRes = await driveFetch(
            `https://www.googleapis.com/drive/v3/files/${remoteAudio.id}?alt=media`,
            {},
            interactive
          );
          const rawBlob = await audioRes.blob();
          const typedBlob = new Blob([rawBlob], { type: item.type || 'audio/mpeg' });
          await saveSong({
            ...item,
            blob: typedBlob,
            size: typedBlob.size,
          });
          downloaded++;
        }
      }

      refresh();
      toast(`Geri yükleme tamamlandı: ${downloaded} ses indirildi, ${updated} kayıt güncellendi.`);
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Buluttan indirme başarısız.', true);
    } finally {
      syncing = false;
      renderUi();
    }
  }

  function schedulePush() {
    if (!session) return;
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      timer = 0;
      void pushToDrive({ quiet: true, interactive: false });
    }, PUSH_DELAY_MS);
  }

  async function signIn() {
    try {
      await ensureToken(true);
      // Cihaz boşsa otomatik olarak buluttan geri yükle, doluysa buluta gönder
      if (getSongs().length === 0) {
        await pullFromDrive({ interactive: false });
      } else {
        await pushToDrive({ quiet: false, interactive: false });
      }
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Google girişi başarısız.', true);
    }
  }

  function signOut() {
    if (session?.accessToken && window.google?.accounts?.oauth2) {
      try { window.google.accounts.oauth2.revoke(session.accessToken); } catch {}
    }
    saveSession(null);
    consentGiven = false;
    renderUi();
    toast('Oturum kapatıldı. Drive yedeğiniz güvende.');
  }

  function ensureBox() {
    if (box && document.body.contains(box)) return box;
    const anchor = document.querySelector('.library-subtools');
    if (!anchor) return null;
    box = document.createElement('div');
    box.className = 'cloud-box';
    anchor.insertAdjacentElement('afterend', box);
    return box;
  }

  function renderUi() {
    const el = ensureBox();
    if (!el) return;
    el.textContent = '';

    if (!session) {
      const p = document.createElement('p');
      p.textContent = 'Google hesabınızla giriş yapın; tüm sesleriniz ve listeleriniz otomatik olarak kendi Google Drive alanınıza yedeklensin.';

      const label = document.createElement('label');
      label.className = 'consent';
      const check = document.createElement('input');
      check.type = 'checkbox';
      check.checked = consentGiven;
      check.addEventListener('change', () => { consentGiven = check.checked; renderUi(); });
      const text = document.createElement('span');
      text.textContent = 'Ses dosyalarımın ve uygulama verilerimin kendi Google Drive hesabımda yedeklenmesini onaylıyorum.';
      label.append(check, text);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'primary-button';
      btn.style.marginTop = '10px';
      btn.textContent = 'Google ile Bağlan';
      btn.disabled = !consentGiven;
      btn.addEventListener('click', () => void signIn());

      el.append(p, label, btn);
      return;
    }

    const last = Number(localStorage.getItem(LAST_SYNC_KEY)) || 0;
    const header = document.createElement('div');
    header.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;gap:8px;flex-wrap:wrap;';
    header.innerHTML = `<span><strong>Bağlı:</strong> ${session.email}${last ? ` · son yedek ${new Date(last).toLocaleTimeString('tr', { hour: '2-digit', minute: '2-digit' })}` : ''}</span>`;

    const outBtn = document.createElement('button');
    outBtn.type = 'button';
    outBtn.className = 'ghost-button';
    outBtn.style.padding = '4px 10px';
    outBtn.style.fontSize = '12px';
    outBtn.textContent = 'Çıkış yap';
    outBtn.addEventListener('click', signOut);
    header.append(outBtn);

    const actions = document.createElement('div');
    actions.className = 'cloud-actions';
    actions.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:10px;';

    const pushBtn = document.createElement('button');
    pushBtn.type = 'button';
    pushBtn.className = 'primary-button';
    pushBtn.disabled = syncing;
    pushBtn.textContent = syncing ? 'İşleniyor…' : '☁ Buluta gönder';
    pushBtn.addEventListener('click', () => void pushToDrive({ quiet: false, interactive: true }));

    const pullBtn = document.createElement('button');
    pullBtn.type = 'button';
    pullBtn.className = 'ghost-button';
    pullBtn.disabled = syncing;
    pullBtn.textContent = syncing ? 'İşleniyor…' : '⬇ Buluttan indir';
    pullBtn.addEventListener('click', () => void pullFromDrive({ interactive: true }));

    actions.append(pushBtn, pullBtn);

    const hint = document.createElement('small');
    hint.style.display = 'block';
    hint.style.marginTop = '8px';
    hint.textContent = 'Yeni ses eklediğinizde veya değişiklik yaptığınızda otomatik olarak Google Drive\'a yedeklenir. Tarayıcı verileri silinirse "Buluttan indir" ile tüm arşiviniz geri gelir.';

    el.append(header, actions, hint);
  }

  renderUi();

  return {
    notifyChange() { schedulePush(); },
    favoriteChanged() { schedulePush(); },
    libraryRendered() {},
  };
}

/* Supabase Auth + sunucu taraflı TOTP MFA. Oturum tarayıcıda kalıcı tutulmaz. */
window.AuthGate = (() => {
  let client = null;
  let factorId = '';
  let verifiedSession = null;
  let resolveLogin = null;
  let busy = false;

  const $ = id => document.getElementById(id);
  const config = () => window.APP_CONFIG || {};

  function message(text, kind = 'error') {
    const box = $('authMessage');
    if (!box) return;
    box.textContent = text;
    box.className = `mt-4 rounded-xl border px-4 py-3 text-sm ${kind === 'success' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-rose-200 bg-rose-50 text-rose-800'}`;
    box.classList.remove('hidden');
  }

  function clearMessage() {
    const box = $('authMessage');
    if (box) { box.textContent = ''; box.classList.add('hidden'); }
  }

  function showPanel(name) {
    ['authLoginPanel', 'authTotpPanel', 'authEnrollPanel', 'authVaultPanel'].forEach(id => $(id)?.classList.add('hidden'));
    $(name)?.classList.remove('hidden');
  }

  function setBusy(value, buttonId) {
    busy = value;
    ['authLoginBtn', 'authTotpBtn', 'authEnrollBtn'].forEach(id => {
      const button = $(id);
      if (button) button.disabled = value;
    });
    const button = buttonId && $(buttonId);
    if (button && value) button.dataset.oldText = button.textContent;
    if (button) button.textContent = value ? 'Doğrulanıyor…' : (button.dataset.oldText || button.textContent);
  }

  function configured() {
    const c = config();
    return typeof c.supabaseUrl === 'string' && /^https:\/\//.test(c.supabaseUrl) &&
      !c.supabaseUrl.includes('YOUR-PROJECT') &&
      typeof c.supabaseAnonKey === 'string' && c.supabaseAnonKey.length > 20 &&
      !c.supabaseAnonKey.includes('YOUR_SUPABASE');
  }

  function getClient() {
    if (client) return client;
    if (!configured()) throw new Error('Kurulum tamamlanmamış: js/config.js içindeki Supabase Project URL ve publishable/anon key değerlerini girin.');
    if (!window.supabase || typeof window.supabase.createClient !== 'function') {
      throw new Error('Supabase istemcisi yüklenemedi. Sayfayı yenileyip internet bağlantısını kontrol edin.');
    }
    client = window.supabase.createClient(config().supabaseUrl, config().supabaseAnonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false
      }
    });
    return client;
  }

  function handleError(error) {
    const text = String(error?.message || error || 'Bilinmeyen hata');
    if (/invalid login credentials/i.test(text)) return 'E-posta veya parola doğru değil.';
    if (/mfa|factor|totp|challenge/i.test(text)) return `Authenticator doğrulaması tamamlanamadı: ${text}`;
    if (/fetch|network/i.test(text)) return 'Supabase sunucusuna ulaşılamadı. İnternet bağlantısını ve proje ayarlarını kontrol edin.';
    return text;
  }

  async function signIn() {
    if (busy) return;
    clearMessage();
    const c = config();
    const email = String($('authEmail')?.value || '').trim().toLowerCase();
    const password = String($('authPassword')?.value || '');
    if (email !== String(c.ownerEmail || '').toLowerCase()) {
      message('Bu uygulama yalnızca tanımlı yönetici e-posta hesabına açıktır.');
      return;
    }
    if (!password) { message('Supabase hesap parolanızı girin.'); return; }

    setBusy(true, 'authLoginBtn');
    try {
      const supa = getClient();
      const { data, error } = await supa.auth.signInWithPassword({ email, password });
      if (error) throw error;
      if (!data.user || String(data.user.email || '').toLowerCase() !== String(c.ownerEmail).toLowerCase()) {
        await supa.auth.signOut({ scope: 'local' });
        throw new Error('Bu hesap uygulama yöneticisi olarak yetkilendirilmemiş.');
      }
      $('authPassword').value = '';
      const listed = await supa.auth.mfa.listFactors();
      if (listed.error) throw listed.error;
      const verified = (listed.data?.totp || []).find(f => f.status === 'verified');
      if (verified) {
        factorId = verified.id;
        showPanel('authTotpPanel');
        $('authTotpCode').value = '';
        $('authTotpCode').focus();
      } else {
        for (const pending of (listed.data?.all || listed.data?.totp || []).filter(f => f.status !== 'verified')) {
          try { await supa.auth.mfa.unenroll({ factorId: pending.id }); } catch (_) {}
        }
        await startEnrollment(supa);
      }
    } catch (error) {
      try { if (client) await client.auth.signOut({ scope: 'local' }); } catch (_) {}
      showPanel('authLoginPanel');
      message(handleError(error));
    } finally {
      setBusy(false, 'authLoginBtn');
    }
  }

  async function startEnrollment(supa) {
    const { data, error } = await supa.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Okul Yönetim Authenticator' });
    if (error) throw error;
    factorId = data.id;
    const qr = $('authQr');
    qr.src = data.totp.qr_code;
    qr.alt = 'Google Authenticator veya uyumlu uygulamayla taranacak TOTP QR kodu';
    $('authSecret').textContent = data.totp.secret;
    $('authEnrollCode').value = '';
    showPanel('authEnrollPanel');
    $('authEnrollCode').focus();
    message('İlk girişte Authenticator kaydı gerekli. QR kodu uygulamayla tarayın, ardından üretilen 6 haneli kodu girin.', 'success');
  }

  async function verifyCode(code, enrolling) {
    if (busy) return;
    clearMessage();
    const clean = String(code || '').replace(/\s/g, '');
    if (!/^\d{6}$/.test(clean)) { message('Authenticator kodu 6 rakam olmalıdır.'); return; }
    setBusy(true, enrolling ? 'authEnrollBtn' : 'authTotpBtn');
    try {
      const supa = getClient();
      const challenge = await supa.auth.mfa.challenge({ factorId });
      if (challenge.error) throw challenge.error;
      const verified = await supa.auth.mfa.verify({ factorId, challengeId: challenge.data.id, code: clean });
      if (verified.error) throw verified.error;
      const aal = await supa.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aal.error) throw aal.error;
      if (aal.data?.currentLevel !== 'aal2') throw new Error('Supabase oturumu AAL2 seviyesine yükselmedi; giriş reddedildi.');
      const { data: sessionData } = await supa.auth.getSession();
      if (!sessionData.session) throw new Error('Doğrulanmış Supabase oturumu bulunamadı.');
      verifiedSession = sessionData.session;
      $('authTotpCode').value = '';
      $('authEnrollCode').value = '';
      $('authSecret').textContent = '';
      const localVault = await Store.localVaultPresent().catch(() => false);
      $('authVaultExisting').checked = localVault;
      $('authVaultConfirmWrap').classList.toggle('hidden', localVault);
      $('authVaultPassword').value = '';
      $('authVaultConfirm').value = '';
      showPanel('authVaultPanel');
      message('TOTP doğrulandı. Şimdi şifreli veri kasanızı açın veya ilk kullanımda yeni bir kasa parolası belirleyin.', 'success');
    } catch (error) {
      message(handleError(error));
    } finally {
      setBusy(false, enrolling ? 'authEnrollBtn' : 'authTotpBtn');
    }
  }

  function submitVault(event) {
    event.preventDefault();
    clearMessage();
    const password = String($('authVaultPassword').value || '');
    const existing = $('authVaultExisting').checked;
    if (password.length < 12) { message('Veri kasası parolası en az 12 karakter olmalıdır.'); return; }
    if (!existing && password !== String($('authVaultConfirm').value || '')) {
      message('İki veri kasası parolası eşleşmiyor.');
      return;
    }
    if (!verifiedSession) { message('Önce Supabase ve Authenticator doğrulamasını tamamlayın.'); return; }
    const session = verifiedSession;
    verifiedSession = null;
    $('authVaultPassword').value = '';
    $('authVaultConfirm').value = '';
    resolveLogin?.({ client: getClient(), vaultPassword: password, useExistingVault: existing, session });
    resolveLogin = null;
  }

  async function backToLogin(cancelEnrollment = false) {
    verifiedSession = null;
    const pendingFactorId = factorId;
    if (cancelEnrollment && client && pendingFactorId) {
      try { await client.auth.mfa.unenroll({ factorId: pendingFactorId }); } catch (_) {}
    }
    factorId = '';
    try { if (client) await client.auth.signOut({ scope: 'local' }); } catch (_) {}
    showPanel('authLoginPanel');
    clearMessage();
  }

  function begin() {
    verifiedSession = null;
    showPanel('authLoginPanel');
    clearMessage();
    $('authEmail').value = config().ownerEmail || 'mektepidare@gmail.com';
    $('authEmail').readOnly = true;
    $('authLoginBtn').onclick = signIn;
    $('authTotpBtn').onclick = () => verifyCode($('authTotpCode').value, false);
    $('authEnrollBtn').onclick = () => verifyCode($('authEnrollCode').value, true);
    $('authLoginForm').onsubmit = event => { event.preventDefault(); signIn(); };
    $('authTotpForm').onsubmit = event => { event.preventDefault(); verifyCode($('authTotpCode').value, false); };
    $('authEnrollForm').onsubmit = event => { event.preventDefault(); verifyCode($('authEnrollCode').value, true); };
    $('authVaultForm').onsubmit = submitVault;
    $('authVaultExisting').onchange = event => $('authVaultConfirmWrap').classList.toggle('hidden', event.target.checked);
    $('authBackBtn').onclick = () => backToLogin(false);
    $('authEnrollBackBtn').onclick = () => backToLogin(true);
    $('authVaultBackBtn').onclick = () => backToLogin(false);

    return new Promise(resolve => {
      resolveLogin = resolve;
      if (!configured()) message('Henüz aktif değil: önce Kurulum Rehberi’ndeki Supabase ayarlarını js/config.js dosyasına girin.');
    });
  }

  async function lock() {
    factorId = '';
    try { if (client) await client.auth.signOut({ scope: 'local' }); } catch (_) {}
    location.reload();
  }

  return { begin, lock };
})();

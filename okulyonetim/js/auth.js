/**
 * Okul Yönetim Sistemi — Şifreli Giriş ve Google Authenticator (2FA) Kapısı
 */
const AuthGate = (() => {
  const VAULT_KEY = "mni_totp_auth_vault_v1";
  const SESSION_KEY = "mni_totp_session_unlocked_v1";

  let pendingSecret = null;
  let unlockResolver = null;

  function showMsg(text, type = "error") {
    const el = document.getElementById("authMsg");
    if (!el) return;
    el.textContent = text;
    el.className = "mb-4 text-xs px-3 py-2.5 rounded-lg border " + (
      type === "success"
        ? "bg-emerald-50 text-emerald-800 border-emerald-200"
        : "bg-rose-50 text-rose-800 border-rose-200"
    );
    el.classList.remove("hidden");
  }

  function hideMsg() {
    const el = document.getElementById("authMsg");
    if (el) el.classList.add("hidden");
  }

  function setGateVisible(visible) {
    const gate = document.getElementById("authGate");
    if (!gate) return;
    if (visible) {
      gate.classList.remove("hidden");
      syncViews();
    } else {
      gate.classList.add("hidden");
      hideMsg();
    }
  }

  function syncViews() {
    const setupView = document.getElementById("authSetupView");
    const loginView = document.getElementById("authLoginView");
    const raw = localStorage.getItem(VAULT_KEY);

    if (raw) {
      const parsed = JSON.parse(raw);
      setupView.classList.add("hidden");
      loginView.classList.remove("hidden");
      document.getElementById("authActiveAccount").textContent = parsed.account || "Yönetim Hesabı";
      document.getElementById("authLoginPass").value = "";
      document.getElementById("authLoginCode").value = "";
      document.getElementById("authLoginPass").focus();
    } else {
      loginView.classList.add("hidden");
      setupView.classList.remove("hidden");
      document.getElementById("authQrBox").classList.add("hidden");
      document.getElementById("authSetupPass").focus();
    }
  }

  function downloadAuthBackup() {
    const raw = localStorage.getItem(VAULT_KEY);
    if (!raw) {
      if (window.App && App.toast) App.toast("Henüz 2FA kasası oluşturulmamış");
      return;
    }
    const blob = new Blob([raw], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "mni-2fa-anahtar-yedegi.json";
    a.click();
    URL.revokeObjectURL(a.href);
    if (window.App && App.toast) App.toast("2FA anahtar yedeği indirildi");
  }

  function lockNow() {
    sessionStorage.removeItem(SESSION_KEY);
    setGateVisible(true);
  }

  function bindEvents() {
    // 30 sn geri sayım
    setInterval(() => {
      const secEl = document.getElementById("authTimerSec");
      if (secEl) {
        const rem = 30 - (Math.floor(Date.now() / 1000) % 30);
        secEl.textContent = rem;
      }
    }, 500);

    // Yeni anahtar ve QR kod üret
    document.getElementById("authGenBtn").addEventListener("click", () => {
      hideMsg();
      const pass = document.getElementById("authSetupPass").value;
      if (!pass || pass.length < 6) {
        showMsg("Lütfen en az 6 karakterli bir ana parola belirleyin.", "error");
        return;
      }

      const account = (document.getElementById("authAccountInput").value || "mudurluk@mustafanecati.meb").trim();
      pendingSecret = TOTPAuth.generateSecret(20);
      const uri = TOTPAuth.buildOtpAuthURI({
        secret: pendingSecret,
        accountName: account,
        issuer: "MustafaNecatiOkul"
      });

      document.getElementById("authSecretText").textContent = pendingSecret.match(/.{1,4}/g).join(" ");
      const qrCanvas = document.getElementById("authQrCanvas");
      const qrFallback = document.getElementById("authQrFallback");
      qrCanvas.innerHTML = "";

      if (typeof QRCode !== "undefined") {
        qrFallback.classList.add("hidden");
        new QRCode(qrCanvas, {
          text: uri,
          width: 176,
          height: 176,
          colorDark: "#0f172a",
          colorLight: "#ffffff",
          correctLevel: QRCode.CorrectLevel.M
        });
      } else {
        qrFallback.classList.remove("hidden");
      }

      document.getElementById("authQrBox").classList.remove("hidden");
      document.getElementById("authSetupCode").focus();
    });

    // Manuel anahtarı kopyala
    document.getElementById("authCopySecretBtn").addEventListener("click", async () => {
      if (!pendingSecret) return;
      try {
        await navigator.clipboard.writeText(pendingSecret);
        showMsg("Manuel kurulum anahtarı panoya kopyalandı.", "success");
      } catch (e) {
        showMsg("Anahtar: " + pendingSecret, "success");
      }
    });

    // Kurulum doğrulama ve şifreli kayıt
    document.getElementById("authConfirmBtn").addEventListener("click", async () => {
      hideMsg();
      if (!pendingSecret) return;

      const code = document.getElementById("authSetupCode").value;
      const pass = document.getElementById("authSetupPass").value;
      const account = (document.getElementById("authAccountInput").value || "mudurluk@mustafanecati.meb").trim();

      const valid = await TOTPAuth.verifyTOTP(pendingSecret, code);
      if (!valid) {
        showMsg("6 haneli kod eşleşmedi. Telefonunuzdaki Google Authenticator kodunu ve saat ayarını kontrol edin.", "error");
        return;
      }

      const encrypted = await TOTPAuth.encryptData({ secret: pendingSecret }, pass);
      localStorage.setItem(VAULT_KEY, JSON.stringify({
        account,
        createdAt: new Date().toISOString(),
        vault: encrypted
      }));

      pendingSecret = null;
      sessionStorage.setItem(SESSION_KEY, "1");
      setGateVisible(false);
      if (window.App && App.toast) {
        App.toast("2FA kuruldu! Başka bilgisayar için '2FA Anahtar Yedeği' almayı unutmayın.");
      }
      if (unlockResolver) {
        unlockResolver();
        unlockResolver = null;
      }
    });

    // Giriş doğrulama (Ana Parola + 6 Haneli TOTP Kodu)
    document.getElementById("authLoginBtn").addEventListener("click", async () => {
      hideMsg();
      const raw = localStorage.getItem(VAULT_KEY);
      if (!raw) return;

      const pass = document.getElementById("authLoginPass").value;
      const code = document.getElementById("authLoginCode").value;

      if (!pass) {
        showMsg("Lütfen ana parolanızı girin.", "error");
        return;
      }

      try {
        const parsed = JSON.parse(raw);
        const decrypted = await TOTPAuth.decryptData(parsed.vault, pass);
        const codeOk = await TOTPAuth.verifyTOTP(decrypted.secret, code);

        if (!codeOk) {
          showMsg("Parola doğru ancak Google Authenticator kodu hatalı veya süresi dolmuş.", "error");
          return;
        }

        sessionStorage.setItem(SESSION_KEY, "1");
        setGateVisible(false);
        if (window.App && App.toast) App.toast("Güvenli giriş yapıldı");
        if (unlockResolver) {
          unlockResolver();
          unlockResolver = null;
        }
      } catch (err) {
        showMsg("Ana parola hatalı! Şifreli kasa açılamadı.", "error");
      }
    });

    // Başka bilgisayardan 2FA yedeği yükleme
    document.getElementById("authImportFile").addEventListener("change", async (e) => {
      hideMsg();
      const file = e.target.files[0];
      if (!file) return;

      try {
        const data = JSON.parse(await file.text());
        if (!data.vault || !data.vault.data) throw new Error("Format");
        localStorage.setItem(VAULT_KEY, JSON.stringify(data));
        showMsg("2FA yedeği yüklendi. Şimdi ana parolanızı ve telefonunuzdaki 6 haneli kodu girin.", "success");
        syncViews();
      } catch (err) {
        showMsg("Geçersiz 2FA yedek dosyası.", "error");
      } finally {
        e.target.value = "";
      }
    });

    // 2FA kurulumunu sıfırlama
    document.getElementById("authResetVaultBtn").addEventListener("click", () => {
      if (confirm("Kayıtlı 2FA anahtarını silip yeniden kurmak istiyor musunuz?")) {
        localStorage.removeItem(VAULT_KEY);
        sessionStorage.removeItem(SESSION_KEY);
        pendingSecret = null;
        hideMsg();
        syncViews();
      }
    });

    // Panel içi butonlar
    const expBtn = document.getElementById("authExportBtn");
    const lockBtn = document.getElementById("authLockBtn");
    if (expBtn) expBtn.onclick = downloadAuthBackup;
    if (lockBtn) lockBtn.onclick = lockNow;
  }

  let eventsBound = false;

  async function requireUnlock() {
    if (!eventsBound) {
      bindEvents();
      eventsBound = true;
    }

    if (sessionStorage.getItem(SESSION_KEY) === "1" && localStorage.getItem(VAULT_KEY)) {
      setGateVisible(false);
      return;
    }

    setGateVisible(true);
    return new Promise((resolve) => {
      unlockResolver = resolve;
    });
  }

  return {
    requireUnlock,
    lockNow,
    downloadAuthBackup
  };
})();

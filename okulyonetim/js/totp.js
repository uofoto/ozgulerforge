/**
 * Saf Web Crypto API Tabanlı RFC 6238 TOTP (Google Authenticator) ve AES-GCM Şifreleme Modülü
 */
const TOTPAuth = (() => {
  const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

  function generateSecret(byteLength = 20) {
    const randomBytes = new Uint8Array(byteLength);
    crypto.getRandomValues(randomBytes);
    return base32Encode(randomBytes);
  }

  function base32Encode(bytes) {
    let bits = 0;
    let value = 0;
    let output = "";
    for (let i = 0; i < bytes.length; i++) {
      value = (value << 8) | bytes[i];
      bits += 8;
      while (bits >= 5) {
        output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
        bits -= 5;
      }
    }
    if (bits > 0) {
      output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
    }
    return output;
  }

  function base32Decode(base32Str) {
    const cleaned = base32Str.toUpperCase().replace(/[^A-Z2-7]/g, "");
    let bits = 0;
    let value = 0;
    const output = [];
    for (let i = 0; i < cleaned.length; i++) {
      const idx = BASE32_ALPHABET.indexOf(cleaned[i]);
      if (idx === -1) continue;
      value = (value << 5) | idx;
      bits += 5;
      if (bits >= 8) {
        output.push((value >>> (bits - 8)) & 255);
        bits -= 8;
      }
    }
    return new Uint8Array(output);
  }

  async function generateTOTP(secretBase32, counter) {
    const keyBytes = base32Decode(secretBase32);
    const counterBuffer = new ArrayBuffer(8);
    const view = new DataView(counterBuffer);
    view.setUint32(0, Math.floor(counter / 0x100000000), false);
    view.setUint32(4, counter >>> 0, false);

    const cryptoKey = await crypto.subtle.importKey(
      "raw",
      keyBytes,
      { name: "HMAC", hash: "SHA-1" },
      false,
      ["sign"]
    );

    const signature = await crypto.subtle.sign("HMAC", cryptoKey, counterBuffer);
    const hmac = new Uint8Array(signature);
    const offset = hmac[hmac.length - 1] & 0x0f;
    const binary =
      ((hmac[offset] & 0x7f) << 24) |
      ((hmac[offset + 1] & 0xff) << 16) |
      ((hmac[offset + 2] & 0xff) << 8) |
      (hmac[offset + 3] & 0xff);

    return (binary % 1000000).toString().padStart(6, "0");
  }

  async function verifyTOTP(secretBase32, userCode, windowStep = 1) {
    const cleanCode = String(userCode || "").trim();
    if (!/^\d{6}$/.test(cleanCode)) return false;

    const currentStep = Math.floor(Date.now() / 1000 / 30);
    for (let i = -windowStep; i <= windowStep; i++) {
      const expected = await generateTOTP(secretBase32, currentStep + i);
      if (expected === cleanCode) return true;
    }
    return false;
  }

  function buildOtpAuthURI({ secret, accountName, issuer }) {
    const encIssuer = encodeURIComponent((issuer || "MustafaNecati").trim());
    const encAccount = encodeURIComponent((accountName || "Yonetim").trim());
    return `otpauth://totp/${encIssuer}:${encAccount}?secret=${secret}&issuer=${encIssuer}&algorithm=SHA1&digits=6&period=30`;
  }

  async function deriveKey(password, salt) {
    const enc = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey(
      "raw",
      enc.encode(password),
      "PBKDF2",
      false,
      ["deriveKey"]
    );
    return crypto.subtle.deriveKey(
      {
        name: "PBKDF2",
        salt: salt,
        iterations: 150000,
        hash: "SHA-256"
      },
      keyMaterial,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"]
    );
  }

  async function encryptData(plainObj, password) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const aesKey = await deriveKey(password, salt);
    const enc = new TextEncoder();
    const ciphertext = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv: iv },
      aesKey,
      enc.encode(JSON.stringify(plainObj))
    );
    return {
      v: 1,
      salt: btoa(String.fromCharCode(...salt)),
      iv: btoa(String.fromCharCode(...iv)),
      data: btoa(String.fromCharCode(...new Uint8Array(ciphertext)))
    };
  }

  async function decryptData(encryptedBundle, password) {
    const salt = Uint8Array.from(atob(encryptedBundle.salt), c => c.charCodeAt(0));
    const iv = Uint8Array.from(atob(encryptedBundle.iv), c => c.charCodeAt(0));
    const data = Uint8Array.from(atob(encryptedBundle.data), c => c.charCodeAt(0));
    const aesKey = await deriveKey(password, salt);
    const decryptedBuffer = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: iv },
      aesKey,
      data
    );
    const dec = new TextDecoder();
    return JSON.parse(dec.decode(decryptedBuffer));
  }

  return {
    generateSecret,
    verifyTOTP,
    buildOtpAuthURI,
    encryptData,
    decryptData
  };
})();

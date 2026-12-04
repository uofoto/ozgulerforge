/* AES-256-GCM + PBKDF2. TOTP doğrulaması Supabase MFA sunucusunda yapılır. */
const VaultCrypto = (() => {
  const FORMAT = 'mni-okul-aesgcm-v1';
  const ITERATIONS = 600000;
  const encoder = new TextEncoder();
  const decoder = new TextDecoder('utf-8', { fatal: true });

  function toBase64(bytes) {
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
    }
    return btoa(binary);
  }

  function fromBase64(value) {
    const binary = atob(value);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  async function deriveKey(password, salt, iterations) {
    const material = await crypto.subtle.importKey(
      'raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey']
    );
    return crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
      material,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  async function encryptData(value, password) {
    if (typeof password !== 'string' || password.length < 8) {
      throw new Error('Şifreleme parolası geçersiz.');
    }
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveKey(password, salt, ITERATIONS);
    const plaintext = encoder.encode(JSON.stringify(value));
    const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext);
    return {
      format: FORMAT,
      version: 1,
      kdf: 'PBKDF2-SHA256',
      iterations: ITERATIONS,
      cipher: 'AES-256-GCM',
      salt: toBase64(salt),
      iv: toBase64(iv),
      data: toBase64(new Uint8Array(ciphertext))
    };
  }

  async function decryptData(bundle, password) {
    if (!bundle || bundle.format !== FORMAT || bundle.version !== 1 ||
        bundle.kdf !== 'PBKDF2-SHA256' || bundle.cipher !== 'AES-256-GCM') {
      throw new Error('Şifreli dosya biçimi tanınmadı.');
    }
    const rounds = Number(bundle.iterations);
    if (!Number.isInteger(rounds) || rounds < 100000 || rounds > 1000000) {
      throw new Error('Şifreleme parametresi geçersiz.');
    }
    const salt = fromBase64(bundle.salt);
    const iv = fromBase64(bundle.iv);
    const ciphertext = fromBase64(bundle.data);
    if (salt.length !== 16 || iv.length !== 12 || ciphertext.length < 16) {
      throw new Error('Şifreli dosya eksik veya bozuk.');
    }
    const key = await deriveKey(password, salt, rounds);
    try {
      const plaintext = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ciphertext);
      return JSON.parse(decoder.decode(plaintext));
    } catch (_) {
      throw new Error('Veri kasası parolası yanlış veya şifreli dosya bozuk.');
    }
  }

  return { encryptData, decryptData };
})();

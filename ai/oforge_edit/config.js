// Uygulama sabitleri: sürüm, depolama anahtarları, hesap/sunucu ayarları. Başka modüle bağımlı değildir.

export const APP_VERSION = '7.4.28';

// localStorage anahtarları — kod içinde başka yerde anahtar dizesi yazılmaz.
// (index.html içindeki tema/açılış betikleri modül değildir; orada forge_ai_theme ve forge_ai_contrast elle yazılıdır.)
export const KEYS = {
  API: 'forge_ai_gemini_api_key',
  OR_API: 'forge_ai_openrouter_api_key',
  GROQ_API: 'forge_ai_groq_api_key',
  SYSTEM: 'forge_ai_system_prompt',
  CHATS: 'forge_ai_chats',
  CHATS_CORRUPT: 'forge_ai_chats_corrupt_backup',
  ACTIVE: 'forge_ai_active_chat',
  MODEL: 'forge_ai_v66_model',
  USER: 'forge_ai_user',
  TOKEN: 'forge_ai_idtoken',
  WEB: 'forge_ai_websearch',
  WEB_POLICY: 'forge_ai_websearch_policy',
  LIMIT: 'forge_ai_limit_state',
  HEALTH: 'forge_ai_model_health',
  SOUND: 'forge_ai_sound',
  NAME: 'forge_ai_name',
  ONBOARDED: 'forge_ai_onboarded',
  NOTIFY: 'forge_ai_notify',
  THEME: 'forge_ai_theme',
  CONTRAST: 'forge_ai_contrast',
  CLOUD_DEVICE: 'forge_cloud_device',
  CLOUD_META: 'forge_cloud_meta',
  CLOUD_UID: 'forge_cloud_uid',
  MEMORY_V2: 'forge_ai_memory_v2',
  ANSWER_LENGTH: 'forge_ai_answer_length',
  PERSONA: 'forge_ai_persona'
};

// Eski sürümlerden kalan, artık kullanılmayan anahtarlar; uygulama açılırken silinir.
export const LEGACY_KEYS = ['forge_ai_provider', 'forge_ai_temperature', 'forge_ai_memory', 'forge_ai_persona'];

// Sunucu (proxy) adresi. Doluysa API anahtarı gerekmez; istekler bu adrese Google kimlik belgesiyle gider (proxy-worker.js).
// Testler (tests/helpers.mjs) globalThis.__FORGE_NO_PROXY__ = true yapar; böylece anahtar/yedek motor testleri proxy'den bağımsız çalışır.
export const PROXY_URL = globalThis.__FORGE_NO_PROXY__ ? '' : 'https://oforgeai.uozguler.workers.dev';

// Google ile giriş için OAuth Web Client ID (Google Cloud Console > Credentials). Boşsa giriş düğmesi kurulum bilgisi gösterir.
export const GOOGLE_CLIENT_ID = '278638845406-0u88a69tpajg2cc2vgt827m0j2kpp5qa.apps.googleusercontent.com';

// Admin tarafından sabitlenen varsayılan kişilik. Son kullanıcıya gösterilmez;
// yalnızca gizli yönetici ayarları (#yonetici) içinde değiştirilebilir.
export const ADMIN_PERSONA_PATH = 'OpenAI/gpt-5.1-professional.md';

// Yönetici ayarlarının gizli giriş anahtarı. Adres sonuna #yonetici eklenince açılır.
export const ADMIN_HASH = '#yonetici';

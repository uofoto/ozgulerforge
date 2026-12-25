// Model kataloğu ve sağlayıcı kimlik bilgisi denetimi. DOM'a dokunmaz.
import { KEYS, PROXY_URL } from '../config.js';
import { storage } from '../storage.js';

// Ultra/Lite yalnızca yanıt profilleridir; kullanıcı sağlayıcı seçmez.
export const ENGINES = [
  { id: 'ultra', label: 'Oforge AI Ultra 3.8', desc: 'Daha güçlü ve ayrıntılı yanıt profili' },
  { id: 'lite', label: 'Oforge AI Lite', desc: 'Daha hızlı ve kısa yanıt profili' }
];

// Sıralama aynı zamanda sağlayıcılar arası otomatik yedekleme sırasıdır:
// 1. Groq GPT-OSS 20B (en hızlı) -> Groq GPT-OSS 120B -> Gemini -> OpenRouter
export const MODELS = [
  // Ultra profili: Önce hızlı Groq GPT-OSS 20B, ardından daha güçlü 120B ve Gemini yedeği
  { id: 'ultraGroq20', engine: 'ultra', label: 'Oforge AI Ultra 3.8', provider: 'groq', model: 'openai/gpt-oss-20b', tier: 'strong', vision: false, pdf: false, web: true },
  { id: 'ultraGroq120', engine: 'ultra', label: 'Oforge AI Ultra 3.8', provider: 'groq', model: 'openai/gpt-oss-120b', tier: 'strong', vision: false, pdf: false, web: true },
  { id: 'ultraGemini', engine: 'ultra', label: 'Oforge AI Ultra 3.8', provider: 'gemini', model: 'gemini-3.5-flash-lite', thinking: 'medium', tier: 'strong', vision: true, pdf: true, web: true },
  { id: 'ultraOR', engine: 'ultra', label: 'Oforge AI Ultra 3.8', provider: 'openrouter', model: 'openrouter/free', tier: 'light', vision: false, pdf: false, web: true },

  // Lite profili: Önce en hızlı Groq GPT-OSS 20B, sonra Gemini yedeği
  { id: 'liteGroq20', engine: 'lite', label: 'Oforge AI Lite', provider: 'groq', model: 'openai/gpt-oss-20b', tier: 'light', vision: false, pdf: false, web: true },
  { id: 'liteGemini', engine: 'lite', label: 'Oforge AI Lite', provider: 'gemini', model: 'gemini-3.5-flash-lite', thinking: 'low', tier: 'light', vision: true, pdf: true, web: true },
  { id: 'liteOR', engine: 'lite', label: 'Oforge AI Lite', provider: 'openrouter', model: 'openrouter/free', tier: 'light', vision: false, pdf: false, web: true }
];

export function curModel() {
  const id = storage.get(KEYS.MODEL);
  return ENGINES.find(e => e.id === id) || ENGINES[0];
}
export function poolFor(engine) { return MODELS.filter(m => m.engine === engine.id); }

export function poolWithSpillover(engine) {
  const own = poolFor(engine);
  const seen = new Set(own.map(m => m.provider + '|' + m.model));
  const extra = MODELS.filter(m => m.engine !== engine.id && !seen.has(m.provider + '|' + m.model));
  return { own, extra };
}

// Kullanıcıya yalnızca Oforge AI adları gösterilir; sağlayıcı ve model kimliği ekrana yazılmaz.
// Eski kayıtlardaki "AI Ultra" / "AI Lite" adları da aynı biçime çevrilir.
export function brandName(label) { return /lite/i.test(String(label)) ? 'Oforge AI Lite' : 'Oforge AI Ultra 3.8'; }
export function engineName(m) { return brandName(m.label); }

export function hasKeyFor(m, creds = {}) {
  if (PROXY_URL) return true;
  if (m.provider === 'openrouter') return Boolean(creds.orKey && creds.orKey.trim());
  if (m.provider === 'groq') return Boolean(creds.groqKey && creds.groqKey.trim());
  return Boolean(creds.apiKey && creds.apiKey.trim().length >= 20);
}
export function keyOk(creds) { return poolFor(curModel()).some(x => hasKeyFor(x, creds)); }

export function poolOf(m) {
  if (m.provider === 'openrouter') return m.model === 'openrouter/free' || /:free$/.test(m.model) ? 'openrouter:free' : 'openrouter:' + m.model;
  return m.provider + ':' + m.model;
}

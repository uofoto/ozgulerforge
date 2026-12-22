// Model kataloğu ve sağlayıcı kimlik bilgisi denetimi. DOM'a dokunmaz.
import { KEYS, PROXY_URL } from '../config.js';
import { storage } from '../storage.js';

// Ultra/Lite yalnızca yanıt profilleridir; kullanıcı sağlayıcı seçmez.
export const ENGINES = [
  { id: 'ultra', label: 'AI Ultra', desc: 'Daha güçlü ve ayrıntılı yanıt profili' },
  { id: 'lite', label: 'AI Lite', desc: 'Daha hızlı ve kısa yanıt profili' }
];

// Sıralama aynı zamanda sağlayıcılar arası otomatik yedekleme sırasıdır:
// 1. Groq (en hızlı) -> 2. Gemini (güncel/görsel/PDF yedek) -> 3. OpenRouter (son yedek)
export const MODELS = [
  // Ultra profili: Önce hızlı ve güçlü Groq, sonra güncel Gemini 3.5 Flash-Lite
  { id: 'ultraGroq70', engine: 'ultra', label: 'AI Ultra', provider: 'groq', model: 'llama-3.3-70b-versatile', tier: 'strong', vision: false, pdf: false, web: true },
  { id: 'ultraGroq8', engine: 'ultra', label: 'AI Ultra', provider: 'groq', model: 'llama-3.1-8b-instant', tier: 'light', vision: false, pdf: false, web: true },
  { id: 'ultraGemini', engine: 'ultra', label: 'AI Ultra', provider: 'gemini', model: 'gemini-3.5-flash-lite', thinking: 'medium', tier: 'strong', vision: true, pdf: true, web: true },
  { id: 'ultraOR', engine: 'ultra', label: 'AI Ultra', provider: 'openrouter', model: 'openrouter/free', tier: 'light', vision: false, pdf: false, web: true },

  // Lite profili: Önce en hızlı Groq 8B, sonra güncel Gemini 3.5 Flash-Lite
  { id: 'liteGroq', engine: 'lite', label: 'AI Lite', provider: 'groq', model: 'llama-3.1-8b-instant', tier: 'light', vision: false, pdf: false, web: true },
  { id: 'liteGemini', engine: 'lite', label: 'AI Lite', provider: 'gemini', model: 'gemini-3.5-flash-lite', thinking: 'low', tier: 'light', vision: true, pdf: true, web: true },
  { id: 'liteOR', engine: 'lite', label: 'AI Lite', provider: 'openrouter', model: 'openrouter/free', tier: 'light', vision: false, pdf: false, web: true }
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

export const PROVIDER_NAMES = { gemini: 'Gemini', groq: 'Groq', openrouter: 'OpenRouter' };
export function engineName(m) { return (PROVIDER_NAMES[m.provider] || m.provider) + ' · ' + String(m.model).replace(/^.*\//, ''); }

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

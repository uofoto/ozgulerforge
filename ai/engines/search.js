// Web arama katmanı: sorgu iyileştirme (hızlı modelle anahtar kelimeye çevirme),
// yedekli arama zinciri ve Tavily çağrısı. DOM'a dokunmaz.
//
// Sıra:
//   1) Kullanıcı sorgusu önce hızlı Groq modeliyle (gpt-oss-20b) net arama
//      anahtar kelimelerine çevrilir; başarısız olursa ham sorgu kullanılır.
//   2) Tavily araması yapılır; hata/kota durumunda aynı sözleşmeyle
//      (provider:'tavily') kısa bir bekleme sonrası bir kez daha denenir.
//      Worker'a ikinci bir arama sağlayıcısı (örn. Exa) eklendiğinde zincir
//      SEARCH_CHAIN listesine provider adıyla eklenir; istemci sözleşmesi değişmez.
//   3) Sonuçlar groq.js içindeki yerel sıralamayla (rankCandidates) işlenir.
//
// Not: Sorgu iyileştirme çağrısı, Groq sağlayıcısının kimlik bilgisiyle aynı
// kanaldan gider (proxy varsa provider:'groq' sözleşmesi, yoksa doğrudan Groq API).
// Böylece yeni bir API anahtarı gerekmez; proxy yoksa yalnızca groqKey olan
// kullanımlarda çalışır, diğer durumlarda ham sorguya düşülür.
import { groq } from './providers/groq.js';

export const QUERY_REWRITE_MODEL = 'openai/gpt-oss-20b';
const REWRITE_TIMEOUT_MS = 6000;
const SEARCH_RETRY_DELAY_MS = 1200;

// ------------------------------------------------------------------
// Sorgu iyileştirme: ham cümleyi arama anahtar kelimelerine çevirir.
// Başarısızlıkta sessizce ham sorguyu döndürür (arama asla engellenmez).
// ------------------------------------------------------------------
export function sanitizeRewrittenQuery(text, fallback) {
  const clean = String(text || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[\r\n]+/g, ' ')
    .replace(/^[\s\-•*\d.)]+/, '')
    .replace(/["'“”‘’`]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 200);
  if (!clean || clean.length < 3) return fallback;
  return clean;
}

export function parseRewrittenQueries(text, maxQueries = 3) {
  if (!text) return [];
  const lines = String(text)
    .split(/\r?\n/)
    .map(s => s.replace(/^\s*(?:[-•*]|\d+[.)])\s*/, '').trim())
    .filter(Boolean);
  const seen = new Set();
  const out = [];
  for (const line of lines) {
    const clean = sanitizeRewrittenQuery(line, '');
    if (!clean) continue;
    const key = clean.toLocaleLowerCase('tr-TR');
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= Math.max(1, maxQueries | 0)) break;
  }
  return out;
}

async function rewriteWithFastModel(query, creds, proxyUrl, fetchImpl) {
  const doFetch = fetchImpl || ((...a) => fetch(...a));
  const endpoint = groq.endpoint(null, proxyUrl);
  const headers = groq.headers(creds || {}, proxyUrl);
  const prompt = [
    'Sen bir web arama sorgusu hazırlayıcısısın. Aşağıdaki kullanıcı sorusunu, arama motorunda en iyi sonucu verecek kısa anahtar kelime sorgularına çevir.',
    'Kurallar:',
    '- Her satıra tek sorgu yaz; en fazla 3 satır.',
    '- Soru cümlesi kurma; anahtar kelimeleri boşlukla ayır.',
    '- Kullanıcının sorduğu konuyu, tarihi ve yeri koru; yeni bilgi ekleme.',
    '- Açıklama, başlık veya madde işareti yazma; yalnızca sorgu satırlarını yaz.',
    '',
    'Kullanıcı sorusu:',
    String(query || '').slice(0, 600)
  ].join('\n');

  const payload = {
    model: QUERY_REWRITE_MODEL,
    stream: false,
    temperature: 0,
    max_tokens: 120,
    messages: [
      { role: 'system', content: 'Yalnızca arama sorgu satırlarını yaz; başka hiçbir şey yazma.' },
      { role: 'user', content: prompt }
    ]
  };
  const body = proxyUrl
    ? JSON.stringify({ provider: 'groq', model: QUERY_REWRITE_MODEL, body: payload })
    : JSON.stringify(payload);

  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), REWRITE_TIMEOUT_MS);
  try {
    const res = await doFetch(endpoint, { method: 'POST', headers, body, signal: ac.signal });
    if (!res.ok) return null;
    const data = await res.json().catch(() => null);
    const text = data?.choices?.[0]?.message?.content || '';
    return parseRewrittenQueries(text, 3);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// Sorgu iyileştirme kapalıysa veya hızlı model çağrısı başarısız olursa
// ham sorguyu döndürür. Görsel araması gibi kısa/tek konulu sorgularda da
// ham sorgu korunur; çağıran taraf görsel akışını bozmamak için bunu ayrıca denetler.
export async function improveSearchQueries(query, { creds, proxyUrl, fetchImpl, enabled = true } = {}) {
  const q = String(query || '').trim().replace(/\s+/g, ' ').slice(0, 300);
  if (!q) return { queries: [], rewritten: false };
  if (!enabled || q.length < 24) return { queries: [q], rewritten: false };
  // Proxy yoksa hızlı model çağrısı Groq anahtarı gerektirir; anahtar yoksa deneme bile yapma.
  if (!proxyUrl && !(creds && creds.groqKey && creds.groqKey.trim())) return { queries: [q], rewritten: false };
  try {
    const rewritten = await rewriteWithFastModel(q, creds, proxyUrl, fetchImpl);
    if (rewritten && rewritten.length) return { queries: rewritten, rewritten: true };
  } catch { /* ham sorguya düş */ }
  return { queries: [q], rewritten: false };
}

// ------------------------------------------------------------------
// Yedekli arama zinciri
// ------------------------------------------------------------------
// Worker sözleşmesi: her halka { provider, query, maxResults, ... } alır.
// Yeni halka eklemek = listeye provider adı eklemek; yanıt biçimi aynı kalırsa
// istemci değişikliği gerekmez.
export const SEARCH_CHAIN = [
  { provider: 'tavily', retryDelayMs: SEARCH_RETRY_DELAY_MS }
];

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// Tek halka için tek Tavily çağrısı: ham adayları ve görselleri döndürür.
export async function fetchSearchRaw(provider, query, proxyUrl, { includeImages = false, maxResults = 10, fetchImpl } = {}) {
  if (!query || !proxyUrl) return { error: 'Sorgu veya proxy adresi eksik.', candidates: [], images: [], cacheStatus: null };
  const doFetch = fetchImpl || ((...a) => fetch(...a));
  try {
    const endpoint = String(proxyUrl).replace(/\/$/, '');
    const res = await doFetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider, query, maxResults, searchDepth: 'advanced', includeAnswer: false, chunksPerSource: 3, includeImages: includeImages === true })
    });
    const cacheStatus = res.headers?.get?.('X-Tavily-Cache') || null;
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return { error: `HTTP ${res.status} ${errText.slice(0, 120)}`, candidates: [], images: [], cacheStatus, status: res.status };
    }
    const data = await res.json();
    const results = Array.isArray(data?.results) ? data.results : [];
    const images = includeImages && Array.isArray(data?.images)
      ? data.images.map((image) => {
          const url = String(image?.url || '').trim();
          try {
            const parsed = new URL(url);
            if (!['http:', 'https:'].includes(parsed.protocol)) return null;
            return { url: parsed.href, description: String(image?.description || '').trim().slice(0, 180) };
          } catch { return null; }
        }).filter(Boolean).slice(0, 6)
      : [];
    const candidates = results.map((r, idx) => {
      const title = String(r?.title || `Kaynak ${idx + 1}`).trim().slice(0, 160);
      const url = String(r?.url || '').trim().slice(0, 500);
      const content = String(r?.content || '').trim().slice(0, 1200);
      const publishedDate = String(r?.published_date || r?.publishedDate || '').trim().slice(0, 40);
      const scoreVal = Number.isFinite(Number(r?.score)) ? Number(r.score) : null;
      let host = '';
      try { host = new URL(url).hostname.toLowerCase().replace(/^www\./, ''); } catch {}
      return { title, url, content, host, publishedDate, score: scoreVal };
    }).filter(r => /^https?:\/\//.test(r.url));
    return { candidates, images, cacheStatus, status: res.status };
  } catch (e) {
    return { error: String(e?.message || 'Arama bağlantı hatası').slice(0, 120), candidates: [], images: [], cacheStatus: null };
  }
}

// Zinciri sırayla dener: ilk başarılı (aday veya görsel içeren) yanıt kazanır.
// 429/5xx/ağ hatası gibi geçici durumlarda halkadaki bekleme kadar uyur ve
// aynı halkayı bir kez daha dener; kalıcı hata (örn. 400) zinciri ilerletir.
export async function fetchWithFallbackChain(query, proxyUrl, opts = {}) {
  const { fetchImpl, ...rest } = opts;
  const errors = [];
  let last = { error: 'Arama yapılamadı.', candidates: [], images: [], cacheStatus: null };
  for (const link of SEARCH_CHAIN) {
    let attempt = await fetchSearchRaw(link.provider, query, proxyUrl, { ...rest, fetchImpl });
    last = attempt;
    const usable = (attempt.candidates || []).length > 0 || (attempt.images || []).length > 0;
    if (usable) return { ...attempt, provider: link.provider, errors };
    errors.push({ provider: link.provider, error: attempt.error || 'sonuç yok', status: attempt.status || null });
    const transient = !attempt.status || attempt.status === 429 || attempt.status >= 500;
    if (transient) {
      if (link.retryDelayMs > 0) await sleep(link.retryDelayMs);
      attempt = await fetchSearchRaw(link.provider, query, proxyUrl, { ...rest, fetchImpl });
      last = attempt;
      if ((attempt.candidates || []).length > 0 || (attempt.images || []).length > 0) {
        return { ...attempt, provider: link.provider, errors };
      }
      errors.push({ provider: link.provider, error: attempt.error || 'sonuç yok', status: attempt.status || null });
    }
  }
  return { ...last, provider: SEARCH_CHAIN[0]?.provider || 'tavily', errors };
}

// Yüksek riskli konularda ikinci kontrol (madde 6). DOM'a dokunmaz.
//
// Akış: Soru sağlık / hukuk / mali / resmî gibi yüksek riskli bir alandaysa, ilk
// yanıttaki kritik iddialar çıkarılır ve arama kaynaklarına (evidence) göre ikinci
// kısa bir model çağrısıyla denetlenir. "verified" rozeti yalnızca bu denetim
// gerçekten çalışıp tüm kritik iddiaları destekli bulursa üretilir; kaynak yoksa,
// denetim hatası verirse veya ayrıştırılamazsa rozet verilmez, nötr uyarı gösterilir.
// İkinci çağrı ek gecikme/kota demektir; bu yüzden yalnızca yüksek riskli sorularda çalışır.
import { runAttempt } from './attempt.js';

const RISK_PATTERNS = [
  // Sağlık: hastalık, ilaç/doz, belirti, hamilelik/bebek, ruh sağlığı
  /(?:sağlık|hastalık|tedavi|ilaç|ilac|doz|aşı|semptom|belirti|tansiyon|kan basıncı|diyabet|şeker hastası|kanser|enfeksiyon|antibiyotik|ağrı kesici|hamilelik|gebelik|depresyon|anksiyete|psikiyatr|doktor|reçete)/i,
  // Hukuk / resmî: kanun, dava, sözleşme, tazminat, icra, yönetmelik
  /(?:hukuk|yasa|kanun|mevzuat|dava|mahkeme|tazminat|sözleşme|boşanma|miras|icra|ceza|avukat|yönetmelik|tebliğ|resmi gazete|resmigazete|dilekçe)/i,
  // Mali: vergi, SGK/emeklilik, kredi/faiz, yatırım, asgari ücret, döviz/altın
  /(?:vergi|sgk|emekli|kredi|faiz|borsa|hisse|yatırım|sigorta|asgari ücret|dolar|euro|altın|bitcoin|kripto|finans|borç yapılandırma)/i
];

export function isHighRiskQuery(text) {
  const t = String(text || '');
  return RISK_PATTERNS.some(re => re.test(t));
}

const CLAIM_SIGNALS = [
  { re: /\d/, w: 2 },                                                        // sayı/tarih/tutar içeren cümle
  { re: /(?:%|TL|₺|\$|€|dolar|euro|altın|lira)/i, w: 2 },
  { re: /\b(?:almalısınız|alınmalıdır|kullanmalısınız|yapmalısınız|etmelisiniz|gerektirir|zorunludur|yasaktır|uygulanır|belirlenir)\b/i, w: 2 },
  { re: /\b(?:kesinlikle|mutlaka|asla|hiçbir zaman)\b/i, w: 1 },
  { re: /\b(?:ilaç|doz|mg|ml|günde|kez|tazminat|maaş|vergi|faiz|kanun|madde|yönetmelik|sgk|emekli)\b/i, w: 2 },
  { re: /\b(?:değildir|değil|olmaz|olamaz|edilemez)\b/i, w: 1 }
];

// Yanıttaki kritik iddiaları (cümleleri) puanlar; en kritik en fazla 3 cümleyi, özgün sırasıyla döndürür.
export function extractCriticalClaims(answerText, max = 3) {
  const raw = String(answerText || '')
    .replace(/\*\*|__/g, '')
    .replace(/\[(\d{1,2})\]/g, '')                       // [n] kaynak rozetleri iddia metni değildir
    .split(/(?<=[.!?])\s+|\n+/)
    .map(s => s.trim().replace(/^[-*•]\s*/, ''))
    .filter(s => s.length >= 30 && s.length <= 320);
  const scored = raw.map((s, i) => {
    let score = CLAIM_SIGNALS.reduce((n, sig) => n + (sig.re.test(s) ? sig.w : 0), 0);
    return { s: s.slice(0, 240), i, score };
  }).filter(x => x.score >= 2);
  return scored.sort((a, b) => b.score - a.score || a.i - b.i).slice(0, max).sort((a, b) => a.i - b.i).map(x => x.s);
}

// İkinci kontrol çıktısındaki "1. DURUM: destekli ..." satırlarını ayrıştırır.
export function parseVerification(text) {
  const out = [];
  const re = /(\d{1,2})\s*[.)|:\-—]*\s*DURUM\s*:\s*(destekli|desteksiz|çelişkili|belirsiz)(?:\s*[|,\-—]\s*([^\n|]{0,120}))?/gi;
  let m;
  while ((m = re.exec(String(text || '')))) {
    out.push({ index: Number(m[1]), status: m[2].toLocaleLowerCase('tr-TR'), note: String(m[3] || '').trim() });
  }
  return out;
}

export const VERIFY_SYSTEM = 'Sen ikinci kontrol doğrulama asistanısın. Görevin: verilen kritik iddiaları yalnızca sağlanan arama kaynaklarıyla karşılaştırmak. Kaynaklarda olmayan bilgiyi doğru varsayma; kendi iç bilgini kanıt sayma. Her iddia için tek satır yaz: "<sıra>. DURUM: destekli|desteksiz|çelişkili|belirsiz | <kısa gerekçe>". Kaynak iddiayı açıkça içeriyorsa destekli, hiç içermiyorsa desteksiz, kaynaklar birbiriyle çelişiyorsa çelişkili, kaynak yetersizse belirsiz yaz. Başka açıklama yazma.';

// userText + answerText + sources (evidence: {uri,title,snippet?,publishedDate?}[]) ile ikinci kontrol yapar.
// Döndürür: { status: 'verified'|'issues-found'|'partial'|'no-sources'|'no-claims'|'not-needed'|'unparsed'|'error', claims, verdicts, durationMs }
export async function verifyHighRiskAnswer({ model, userText, answerText, sources, creds, proxyUrl = '', fetchImpl, signal, timeoutMs = 20000 }) {
  const startedAt = Date.now();
  const done = (value) => ({ claims: [], verdicts: [], durationMs: Date.now() - startedAt, ...value });
  if (!isHighRiskQuery(userText)) return done({ status: 'not-needed' });
  const claims = extractCriticalClaims(answerText);
  if (!claims.length) return done({ status: 'no-claims' });
  const ev = (Array.isArray(sources) ? sources : []).filter(s => s && /^https?:\/\//i.test(s.uri || '')).slice(0, 8);
  if (!ev.length) return done({ status: 'no-sources', claims });

  const sourceText = ev.map((s, i) => {
    const host = (() => { try { return new URL(s.uri).hostname.replace(/^www\./, ''); } catch { return ''; } })();
    return `[${i + 1}] ${String(s.title || host || s.uri).slice(0, 140)} (${host})${s.publishedDate ? ' · ' + String(s.publishedDate).slice(0, 40) : ''}\n${String(s.snippet || '').slice(0, 600)}`;
  }).join('\n\n');
  const prompt = 'Kullanıcı sorusu:\n' + String(userText || '').slice(0, 500) +
    '\n\nDenetlenecek kritik iddialar:\n' + claims.map((c, i) => `${i + 1}. ${c}`).join('\n') +
    '\n\nArama kaynakları:\n' + sourceText + '\n\nHer iddia için DURUM satırını yaz:';

  try {
    const ac = new AbortController();
    if (signal) signal.addEventListener('abort', () => ac.abort());
    const m = model && model.provider === 'gemini' ? { ...model, thinking: 'low' } : model;
    let out = '';
    await runAttempt(m, false, {
      hist: [{ role: 'user', msgText: prompt, images: [], pdfs: [] }],
      systemText: VERIFY_SYSTEM, webOn: false, creds, proxyUrl, signal: ac.signal, fetchImpl, firstTokenMs: timeoutMs,
      hooks: { onStage() {}, onText(p) { out += p; } }
    });
    const verdicts = parseVerification(out);
    if (!verdicts.length) return done({ status: 'unparsed', claims });
    const covered = verdicts.filter(v => v.index >= 1 && v.index <= claims.length);
    if (!covered.length) return done({ status: 'unparsed', claims });
    const bad = covered.some(v => v.status === 'desteksiz' || v.status === 'çelişkili');
    const allOk = covered.length === claims.length && covered.every(v => v.status === 'destekli');
    return done({ status: allOk ? 'verified' : bad ? 'issues-found' : 'partial', claims, verdicts: covered });
  } catch (e) {
    if (e && e.name === 'AbortError') throw e;   // kullanıcı durdurduysa akış iptal edilmeli, sessizce yutulmamalı
    return done({ status: 'error', claims, error: String(e?.message || e).slice(0, 160) });
  }
}

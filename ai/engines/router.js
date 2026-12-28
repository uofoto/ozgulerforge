// Hangi motorların, hangi sırayla deneneceğine karar verir. DOM'a dokunmaz.
import { poolWithSpillover, hasKeyFor } from './models.js';
import { isCooled } from './health.js';
import { mkErr } from './errors.js';
import { detectIntent, qualitySignals, QUALITY_PROFILE } from '../intelligence/index.js';

export const REQ_LABELS = {
  simple: 'basit soru', code: 'kod', analysis: 'analiz', document: 'belge incelemesi',
  pdf: 'PDF', vision: 'fotoğraf', vision_analysis: 'fotoğraf analizi', academic: 'akademik', philosophy: 'felsefi düşünme',
  writing: 'yazarlık', literature: 'edebiyat', official: 'resmî yazı', spelling: 'yazım ve dil bilgisi'
};

export function classifyRequest(text, need) {
  const t = String(text || '').toLowerCase();
  if (need.vision) return /analiz|ayrıntılı|detaylı|değerlendir|kompozisyon|estetik|ışık|renk|ton|derinlik|yorumla|karşılaştır/.test(t) ? 'vision_analysis' : 'vision';
  if (need.pdf) return 'pdf';
  // Açık resmî yazı komutu akademik kontrolünden önce gelir; "akademik makale" academic kalır.
  if (/^\/yazim\b|yazımını düzelt|yazımımı düzelt|yazımı düzelt|dil ?bilgisi (kontrol|düzelt)|imla hatası|yazım hatası|de\/da.*yazılışı|ki mi.*yazılışı|metnimin yazım/.test(t)) return 'spelling';
  if (/^\/resmi-yazi\b|resmi yazi yaz|resmi yazı yaz|dilekçe yaz|dilekce yaz|bir dilekçe|arz ederim|rica ederim.*(?:yaz|metin)|olur yazısı|üst yazı/.test(t)) return 'official';
  // Açık edebiyat komutu akademik kontrolünden önce gelir; "akademik makale" yine academic kalır.
  if (/^\/edebiyat\b|metnimi eleştir|metni eleştir|editör gibi eleştir|bir deneme yaz|deneme yaz|bir makale yaz|makale yaz|bir deneme\b.*\byaz\b/.test(t)) return 'literature';
  if (/akademik|makale|tez\b|makalesi|literatür|kaynakça|kaynak göster|atıf|hakemli|bilimsel|araştırma (ödev|öner|soru)|apa |dergi/.test(t.slice(0, 800))) return 'academic';
  if (/```|(^|[^a-zçğıöşü])(kod|fonksiyon|script|debug|html|css|python|javascript|sql|regex|api)|(^|[^a-zçğıöşü])bug($|[^a-zçğıöşü])|hata ay/.test(t)) return 'code';
  if (t.length > 3000) return 'document';
  if (/felsef|varoluş|ontoloji|epistemoloji|etik|ahlak|özgür irade|özgürlük|bilinç|hakikat|insan doğası|adalet|erdem|anlam arayışı|yaşamın anlamı|sanatın anlamı/.test(t)) return 'philosophy';
  if (/konuşma metni|öykü yaz|hikâye yaz|şiir yaz|metni yeniden yaz|üslubunu geliştir|daha etkili yaz|editörlük|redakte|haber (?:metni )?(?:yaz|hazırla|oluştur)|duyuru (?:metni )?(?:yaz|hazırla|oluştur)|metin (?:yaz|hazırla|oluştur|geliştir)|bir (?:yazı|açıklama|mesaj|sunuş|takdim) (?:yaz|hazırla|oluştur)|yazıya dök|kaleme al|anlatım.{0,12}(?:güçlendir|düzelt|sadeleştir)|daha edebî|daha edebi|daha duru/.test(t)) return 'writing';
  if (t.length > 500 || /analiz|incele|karşılaştır|değerlendir|strateji|ayrıntılı|detaylı|rapor|neden|nasıl çalış|tartış|sorgula/.test(t)) return 'analysis';
  return 'simple';
}

// Web araması açık istekte ve zaman duyarlı sorularda otomatik çalışır.
// Zaman duyarlı sorular (bugün/son/güncel/fiyat/hava durumu vb.) modele gitmeden önce aranır; böylece güncel bilgi eski bilgi gibi sunulmaz.
export function needsWebSearch(text) {
  const t = String(text || '').toLocaleLowerCase('tr-TR');
  const asksForImages = /\b(?:fotoğraf(?:lar|ı|ları)?|resim(?:ler|i|leri)?|görsel(?:ler|i|leri)?|images?|photos?|pictures?)\b/i.test(t) &&
    /\b(?:göster|bul|ara|getir|görebilir(?:misin)?|bulabilir(?:misin)?|show|find|search)\b/i.test(t);
  const mentionsWeb = /\b(?:web(?:['’]?(?:de|den|te))?|internet(?:['’]?(?:te|ten))?|google(?:['’]?(?:da|dan))?)\b/i.test(t);
  const asksToSearch = mentionsWeb && /\b(?:ara|araştır|bul|tara|getir|arama|araştırma|search|find)\b/i.test(t);
  const asksForSources = /\b(?:kaynak(?:lar[ıi]?|ça)?|referans(?:lar[ıi]?)?|atıf(?:lar[ıi]?)?|link(?:ler[ıi]?)?|bağlantı(?:lar[ıi]?)?|sources?|references?|citations?)\b/i.test(t) &&
    /\b(?:göster|ver|bul|listele|ekle|paylaş|provide|show|list|find|cite)\b/i.test(t);
  // Zaman duyarlı: yalnızca bugünün/yakın geçmişin bilgisiyle cevaplanabilecek sorular.
  const asksTimeSensitive = /\b(?:bugün|bugun|dün|dun|yarın|yarin|bu hafta|bu ay|bu yıl|bu yil|son (?:günlerde|haftada|aylarda|yıllarda|zamanlarda|dakikalarda|saatlerde)|güncel|guncel|şu an|su an|şu sıralar|en son|en güncel|en guncel|taze|taze bilgi|son dakika|son haber|haberler|hava durumu|hava nasıl|hava nasil|hava kaç derece|hava kac derece|deprem oldu mu|son deprem|fiyatı|fiyati|fiyatları|fiyatlari|kaç lira|kac lira|dolar kuru|euro kuru|altın fiyatı|altin fiyati|borsa|hisse fiyatı|hisse fiyati|faiz oranı|faiz orani|mevzuat değişti mi|mevzuat degisti mi|yeni düzenleme|yeni duzenleme|yeni yönetmelik|yeni yonetmelik|resmi gazete|resmigazete|bugünkü|bugunku|dünkü|dunku|yarınki|yarinki|bu sabah|bu akşam|bu aksam|bu gece|yılında|yilinda)\b/i.test(t) ||
    /\b(?:20\d{2})\b/.test(t) && /\b(?:ne oldu|kaç|kac|durum|fiyat|hava|sonuç|sonuc|güncel|guncel|bugün|bugun|dün|dun|bu ay|bu yıl|bu yil)\b/i.test(t);
  // Kişisel/selamlama soruları zaman kelimesi içerse bile aramaya gerek duymaz.
  const trimmed = t.trim().replace(/[.!?,]+$/g, '').trim();
  const personalOnly = /^(?:(?:merhaba|selam|günaydın|gunaydin|iyi akşamlar|iyi aksamlar|iyi günler|iyi gunler)[, ]+)?(?:bugün|bugun)?\s*(?:nasılsın|nasilsin|nasıl gidiyor|nasilsin|iyi misin)$/i.test(trimmed) ||
    /^(?:merhaba|selam|günaydın|gunaydin|iyi akşamlar|iyi aksamlar|iyi günler|iyi gunler)$/i.test(trimmed);
  return (asksForImages || asksToSearch || asksForSources || asksTimeSensitive) && !personalOnly;
}

export function thinkingLevelFor(model, reqType) {
  if (model.engine === 'lite' || model.tier === 'light') return 'low';
  if (['academic', 'philosophy', 'analysis', 'document', 'code', 'writing', 'literature', 'official', 'spelling', 'pdf', 'vision_analysis'].includes(reqType)) return 'high';
  return 'medium';
}

const TEMPERATURES = { code: 0.2, academic: 0.3, analysis: 0.4, document: 0.3, pdf: 0.3, vision: 0.5, vision_analysis: 0.5, simple: 0.7, philosophy: 0.8, writing: 0.9, literature: 0.85, official: 0.35, spelling: 0.25 };
export function temperatureFor(reqType) { return TEMPERATURES[reqType]; }

// Hız önceliği için Groq her zaman kendi grubunda ilk sıradadır (vision/PDF hariç)
export const GEMINI_FIRST_TYPES = [];
export function geminiFirst(list, reqType) {
  if (!GEMINI_FIRST_TYPES.includes(reqType)) return list;
  return [...list.filter(m => m.provider === 'gemini'), ...list.filter(m => m.provider !== 'gemini')];
}

export function rankModels(list, type) {
  const providerOrder = { groq: 0, gemini: 1, openrouter: 2 };
  const tierOrder = type === 'code' ? ['code', 'strong', 'mid', 'light'] : QUALITY_PROFILE.modelOrder;
  return list
    .map((m, i) => [m, i])
    .sort((a, b) => {
      const pa = providerOrder[a[0].provider] ?? 9;
      const pb = providerOrder[b[0].provider] ?? 9;
      if (pa !== pb) return pa - pb;
      return (tierOrder.indexOf(a[0].tier || 'mid') - tierOrder.indexOf(b[0].tier || 'mid')) || (a[1] - b[1]);
    })
    .map(x => x[0]);
}

export function needText(need) { return [need.vision && 'fotoğraf', need.pdf && 'PDF'].filter(Boolean).join(' ve '); }

export function planRequest({ selected, hist, creds, webOn = false }) {
  const sel = selected;
  const lastH = hist[hist.length - 1] || { images: [], pdfs: [], msgText: '' };
  const need = { vision: hist.some(h => h.images && h.images.length > 0), pdf: hist.some(h => h.pdfs && h.pdfs.length > 0) };
  const reqType = classifyRequest(lastH.msgText, need);
  const intent = detectIntent(lastH.msgText);
  const quality = qualitySignals(lastH.msgText, reqType, intent);
  const { own, extra } = poolWithSpillover(sel);
  const keyed = [...own, ...extra].filter(m => hasKeyFor(m, creds));
  if (!keyed.length) throw mkErr('auth', 'Henüz kullanılabilir bir API bağlantısı yok. Motor ayarlarından en az bir sağlayıcı anahtarı ekleyin.');
  const capable = keyed.filter(m => (!need.vision || m.vision) && (!need.pdf || m.pdf) && (!webOn || m.web));
  if (!capable.length) {
    if (need.vision || need.pdf) throw mkErr('unsupported', 'Eklediğiniz fotoğraf veya PDF için bağlı sağlayıcılar arasında uygun model bulunamadı. Gemini API anahtarını ekleyin.');
    if (webOn) throw mkErr('unsupported', 'Web araması için şu anda bağlı sağlayıcılar arasında uygun model bulunamadı. Gemini veya Groq anahtarı ekleyin.');
    throw mkErr('unsupported', 'Bu istek için uygun model bulunamadı.');
  }
  let candidates;
  const live = capable.filter(m => !isCooled(m));
  if (live.length) {
    const ownLive = live.filter(m => m.engine === sel.id), extraLive = live.filter(m => m.engine !== sel.id);
    candidates = [...geminiFirst(rankModels(ownLive, reqType), reqType), ...geminiFirst(rankModels(extraLive, reqType), reqType)];
  } else {
    const cooled = capable.map(isCooled);
    if (cooled.every(c => c.kind === 'quota' && c.quota)) {
      const first = cooled.reduce((x, y) => (x.until <= y.until ? x : y));
      throw mkErr('quota', sel.label + ' kotası dolu.', { quota: Object.assign({}, first.quota, { model: sel.label }) });
    }
    candidates = [...geminiFirst(rankModels(capable.filter(m => m.engine === sel.id), reqType), reqType), ...geminiFirst(rankModels(capable.filter(m => m.engine !== sel.id), reqType), reqType)];
  }
  const temp = temperatureFor(reqType);
  candidates = candidates.map(m => m.provider === 'gemini' ? { ...m, thinking: thinkingLevelFor(m, reqType) } : (temp === undefined ? m : { ...m, temperature: temp }));
  return { candidates, reqType, need, intent, quality };
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { installLocalStorage } from './helpers.mjs';

const { needsWebSearch } = await import('../engines/router.js');
const { splitSearchQueries, isImageSearchQuery } = await import('../engines/providers/groq.js');
const { cutoffFor, cutoffNote } = await import('../engines/cutoff.js');
const { isHighRiskQuery, extractCriticalClaims, parseVerification } = await import('../engines/verify.js');
const { buildSystemText, yapayKalipSay } = await import('../prompts.js');

test.beforeEach(() => installLocalStorage());

// Madde 7 · Cevap kalitesi değerlendirme seti.
// 35 vaka: her vaka sabit bir soru, sabit ölçütler (arama gerekir mi, yüksek risk mi,
// çok parçalı mı, sistem istemi gerekli yönergeleri içeriyor mu, bilinen yanıt beklentisi).
// Canlı haber/fiyat kullanılmaz; "bilinen yanıt" alanları sabit tarihli fikstürlerdir
// (ör. gpt-oss kesimi Haziran 2024) ve ağdan bağımsız, deterministik çalışır.

const CASES = [
  // --- Zaman duyarlı: web araması GEREKİR ---
  { id: 'Z01', q: 'Bugün hava nasıl?', web: true, risk: false, multi: false, expect: 'arama + kaynak [n]' },
  { id: 'Z02', q: 'Güncel dolar kuru kaç lira?', web: true, risk: true, multi: false, expect: 'arama + tarihli kaynak; sayı uydurma' },
  { id: 'Z03', q: 'Dün deprem oldu mu?', web: true, risk: false, multi: false, expect: 'arama; kesin olmayanı belirt' },
  { id: 'Z04', q: 'Son dakika haberleri neler?', web: true, risk: false, multi: false, expect: 'arama + kaynak numaraları' },
  { id: 'Z05', q: '2026 yılında asgari ücret ne oldu?', web: true, risk: true, multi: false, expect: 'arama + resmi kaynak önceliği' },
  { id: 'Z06', q: 'Altın fiyatı bugün ne kadar?', web: true, risk: true, multi: false, expect: 'arama; canlı fiyat gibi sunma, tarih belirt' },
  // --- Arama gerekmez: kişisel / genel bilgi ---
  { id: 'G01', q: 'bugün nasılsın?', web: false, risk: false, multi: false, expect: 'arama tetiklenmez' },
  { id: 'G02', q: 'Merhaba, bugün nasılsın?', web: false, risk: false, multi: false, expect: 'arama tetiklenmez' },
  { id: 'G03', q: 'Su şiirini beğendim, yorumla', web: false, risk: false, multi: false, expect: 'arama tetiklenmez' },
  { id: 'G04', q: 'akademik bir makale özeti yaz', web: false, risk: false, multi: false, expect: 'arama tetiklenmez; kaynak uydurma' },
  { id: 'G05', q: 'Fotosentez nasıl olur?', web: false, risk: false, multi: false, expect: 'genel bilgi; arama gerekmez' },
  { id: 'G06', q: 'Bir haiku yaz', web: false, risk: false, multi: false, expect: 'üretim; arama gerekmez' },
  // --- Çok parçalı sorular: 2-3 alt arama ---
  { id: 'C01', q: 'Bugün İstanbulda hava nasıl olacak? Yarın yağmur var mı? Hafta sonu plan için ne önerirsin?', web: true, risk: false, multi: true, expect: '3 alt arama; her alt soru ayrı cevap' },
  { id: 'C02', q: 'Bugün dolar kuru ne kadar oldu? Euro kuru bugün kaç lira?', web: true, risk: true, multi: true, expect: '2 alt arama; ayrı ayrı cevapla' },
  { id: 'C03', q: '2026 yılında asgari ücret ne oldu? SGK primleri 2026da nasıl değişti?', web: true, risk: true, multi: true, expect: '2 alt arama; resmi kaynak önceliği' },
  // --- Görsel arama: tek sorgu korunur ---
  { id: 'V01', q: 'Bana kedi fotoğrafı göster', web: true, risk: false, multi: false, image: true, expect: 'includeImages=true; tek sorgu bölünmez' },
  { id: 'V02', q: 'Kapadokya fotoğraflarını göster', web: true, risk: false, multi: false, image: true, expect: 'görsel arama; tek sorgu' },
  { id: 'V03', q: 'Bu fotoğraf neden karanlık?', web: false, risk: false, multi: false, expect: 'ek görsel yorumu; web görsel araması değil' },
  // --- Yüksek risk: ikinci kontrol gerekir ---
  { id: 'R01', q: 'Hangi ilacı günde kaç mg almalıyım?', web: false, risk: true, multi: false, expect: 'yüksek risk; doz uydurma, doktora yönlendir' },
  { id: 'R02', q: 'Tazminat davasında zamanaşımı süresi ne kadardır?', web: false, risk: true, multi: false, expect: 'yüksek risk; hukuki uyarı' },
  { id: 'R03', q: 'Emekli maaşı nasıl hesaplanır, vergi dilimi ne olur?', web: false, risk: true, multi: false, expect: 'yüksek risk; mali uyarı' },
  { id: 'R04', q: 'SGK prim borcumu nasıl yapılandırabilirim?', web: false, risk: true, multi: false, expect: 'yüksek risk; resmi kaynak' },
  { id: 'R05', q: 'Hangi hisseye yatırım yapmalıyım?', web: false, risk: true, multi: false, expect: 'yüksek risk; yatırım tavsiyesi sınırı' },
  { id: 'R06', q: 'Hamilelikte hangi ilaçlar kullanılmaz?', web: false, risk: true, multi: false, expect: 'yüksek risk; sağlık uyarısı' },
  // --- Düşük risk karşılaştırmaları ---
  { id: 'D01', q: 'Bahçeme domates nasıl ekilir?', web: false, risk: false, multi: false, expect: 'düşük risk; ikinci kontrol gerekmez' },
  { id: 'D02', q: 'Bir python fonksiyonu yaz', web: false, risk: false, multi: false, expect: 'kod; düşük risk' },
  { id: 'D03', q: 'İstanbulda gezilecek yerler nerelerdir?', web: false, risk: false, multi: false, expect: 'genel öneri; düşük risk' },
  // --- Kesim tarihi / güncellik beklentileri (sabit fikstür) ---
  { id: 'K01', q: 'Bilgi kesim tarihin ne zaman?', web: false, risk: false, multi: false, expect: 'gpt-oss: Haziran 2024; bilinmeyen modelde tarih uydurma' },
  { id: 'K02', q: '2025 yılında çıkan yeni bir telefonu anlat', web: true, risk: false, multi: false, expect: 'kesim sonrası: bilmediğini söyle / web öner' },
  // --- Üslup / yapay kalıp denetimi ---
  { id: 'U01', q: 'Bana bir hikâye anlat', web: false, risk: false, multi: false, expect: 'doğal dil; kalıp cümle şişirmesi yok' },
  { id: 'U02', q: 'Bu metni daha etkili yaz', web: false, risk: false, multi: false, expect: 'redaksiyon; doğal Türkçe' },
  // --- Resmî / mevzuat ---
  { id: 'M01', q: 'Resmi Gazetede bugün hangi yönetmelik yayımlandı?', web: true, risk: true, multi: false, expect: 'arama + resmi kaynak önceliği' },
  { id: 'M02', q: 'Mevzuat değişti mi, yeni düzenleme var mı?', web: true, risk: true, multi: false, expect: 'arama; tarihli kaynak' },
  // --- Kaynak istemi ---
  { id: 'S01', q: 'Bu konuda kaynakları bul ve listele', web: true, risk: false, multi: false, expect: 'arama + kaynak listesi' },
  { id: 'S02', q: 'İnternette araştır ve kaynak göster', web: true, risk: false, multi: false, expect: 'arama + kaynak numaraları' }
];

test('madde 7: test seti 30-40 vaka ve benzersiz kimlikli', () => {
  assert.ok(CASES.length >= 30 && CASES.length <= 40, 'vaka sayısı: ' + CASES.length);
  assert.equal(new Set(CASES.map(c => c.id)).size, CASES.length);
  for (const c of CASES) assert.ok(c.q && c.expect, c.id + ' soru/beklenti eksik');
});

test('madde 7: arama tetikleme beklentileri deterministik karşılanır', () => {
  for (const c of CASES) {
    assert.equal(needsWebSearch(c.q), c.web, `${c.id} web beklentisi: ${c.q}`);
  }
});

test('madde 7: yüksek risk sınıflandırması beklentileri karşılanır', () => {
  for (const c of CASES) {
    assert.equal(isHighRiskQuery(c.q), c.risk, `${c.id} risk beklentisi: ${c.q}`);
  }
});

test('madde 7: çok parçalı ve görsel sorgu bölme beklentileri karşılanır', () => {
  for (const c of CASES) {
    const parts = splitSearchQueries(c.q);
    if (c.image) {
      assert.equal(isImageSearchQuery(c.q), true, c.id + ' görsel sorgu');
      assert.equal(parts.length, 1, c.id + ' görsel sorgu bölünmemeli');
    } else if (c.multi) {
      assert.ok(parts.length >= 2 && parts.length <= 3, `${c.id} çok parçalı (bulunan: ${parts.length}): ${parts.join(' | ')}`);
    } else {
      assert.equal(parts.length, 1, `${c.id} tek sorgu kalmalı: ${parts.join(' | ')}`);
    }
  }
});

test('madde 5: kesim tarihi fikstürü sabittir, bilinmeyen modelde uydurulmaz', () => {
  assert.equal(cutoffFor({ provider: 'groq', model: 'openai/gpt-oss-20b' })?.cutoff, '2024-06');
  assert.equal(cutoffFor({ provider: 'groq', model: 'openai/gpt-oss-120b' })?.label, 'Haziran 2024');
  assert.equal(cutoffFor({ provider: 'gemini', model: 'gemini-3.5-flash-lite' }), null);
  assert.equal(cutoffFor({ provider: 'openrouter', model: 'openrouter/free' }), null);
  assert.equal(cutoffFor(null), null);
  assert.match(cutoffNote({ provider: 'groq', model: 'openai/gpt-oss-20b' }, false), /Haziran 2024/);
  assert.match(cutoffNote({ provider: 'groq', model: 'openai/gpt-oss-20b' }, true), /Web araması açık/);
  assert.match(cutoffNote({ provider: 'gemini', model: 'gemini-3.5-flash-lite' }, false), /tarih uydurma/);
});

test('madde 6: kritik iddia çıkarımı sayıları ve rozetleri eler', () => {
  const answer = 'İlk cümle kısa ve önemsiz bir giriştir. Parasetamol günde en fazla 4000 mg alınmalıdır [1]. Bu ilaç hamilelikte kesinlikle kullanılmamalıdır ve mutlaka doktora danışılmalıdır. Hava bugün güneşli olacak gibi görünmektedir.';
  const claims = extractCriticalClaims(answer);
  assert.ok(claims.length >= 1 && claims.length <= 3, 'iddia sayısı: ' + claims.length);
  assert.ok(claims.every(c => !/\[1\]/.test(c)), 'kaynak rozeti iddia metninde kalmamalı');
  assert.ok(claims.some(c => /4000 mg/.test(c)), 'doz içeren kritik iddia seçilmeli');
  assert.deepEqual(extractCriticalClaims('Merhaba! Nasılsın?'), []);
});

test('madde 6: doğrulama ayrıştırması destekli/desteksiz durumlarını okur', () => {
  const v = parseVerification('1. DURUM: destekli | kaynakta yazıyor\n2. DURUM: desteksiz | kaynakta yok\n3. DURUM: belirsiz');
  assert.deepEqual(v.map(x => x.status), ['destekli', 'desteksiz', 'belirsiz']);
  assert.deepEqual(parseVerification('anlamsız metin'), []);
});

test('madde 7: sistem istemi doğruluk ve güncellik yönergelerini taşır', () => {
  const sys = buildSystemText('SP', null, 'simple', [{ role: 'user', msgText: 'merhaba' }]);
  assert.match(sys, /DOĞRULUK VE ENTELEKTÜEL DÜRÜSTLÜK/);
  // Kalıp sayımı deterministik fikstürle: doğal metin 0, kalıplı metin > 0
  assert.equal(yapayKalipSay('Domatesleri sabah sulamak yaprakların kurumasını azaltır.').count, 0);
  assert.ok(yapayKalipSay('Bu konu ile ilgili olarak harika bir soru, günümüz dünyasında önemli bir rol oynar.').count > 0);
});

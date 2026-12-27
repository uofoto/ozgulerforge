import test from 'node:test';
import assert from 'node:assert/strict';
const { buildSystemText, SUGGEST_OPEN, SUGGEST_CLOSE } = await import('../prompts.js');

test('sistem talimatı: anlamlı yanıtların altında konuya bağlı takip önerileri ister', () => {
  const t = buildSystemText('', null);
  assert.ok(t.includes(SUGGEST_OPEN) && t.includes(SUGGEST_CLOSE));
  assert.ok(/yanıtın en sonuna/.test(t));
  assert.ok(/iki kısa ve birbirinden farklı öneriyi yanıtın en sonuna/.test(t));
  assert.ok(/Selamlaşma, teşekkür, özür, çok kısa sohbet/.test(t));
  assert.ok(!/Öneri üretmek zorunlu değildir/.test(t));
  assert.ok(!/otomatik öneri, soru veya düğme ekleme/.test(t));
});

test('öneri bloğu ayrıştırma deseni: Gemini tarzı düğme listesi çıkarılır', () => {
  const re = new RegExp('\\n*' + SUGGEST_OPEN.replace(/[[\]]/g, '\\$&') + '([\\s\\S]*?)(?:' + SUGGEST_CLOSE.replace(/[[\]/]/g, '\\$&') + '|$)');
  const src = 'Ana yanıt.\n\n' + SUGGEST_OPEN + '\n- Groq API anahtarı\n- AI Studio anahtarı\n- Jeton yetki hatası\n' + SUGGEST_CLOSE;
  const m = re.exec(src);
  assert.ok(m);
  assert.equal(src.slice(0, m.index).trimEnd(), 'Ana yanıt.');
  assert.equal(m[1].split('\n').map(l => l.replace(/^\s*[-*•]\s*/, '').trim()).filter(Boolean).length, 3);
});

test('sistem talimatı: TDK yazımı, doğal Türkçe ve özgün metni koruma kurallarını içerir', () => {
  const t = buildSystemText('', null);
  assert.ok(/TDK’nin güncel yazım kurallarına uy/.test(t));
  assert.ok(/“mi” soru eki ayrı yazılır/.test(t));
  assert.ok(/kurum ve kuruluş adlarına gelen ekleri kesmeyle ayırma/.test(t));
  assert.ok(/Kullanıcı yazımını istenmedikçe düzeltme/.test(t));
  assert.ok(/Doğrudan alıntıları, kodu, URL’leri ve teknik adları değiştirme/.test(t));
  assert.ok(/TDK yazımı ve noktalaması doğru mu/.test(t));
  assert.ok(!/Özel adlara gelen ekleri kesme işaretiyle ayır/.test(t));
});

const { parseSuggestions, suggestFollowUps } = await import('../engines/suggest.js');
const { CREDS, sse, orText, fakeFetch } = await import('./helpers.mjs');

test('parseSuggestions: madde işareti, numara ve tırnak temizlenir; en fazla 2 öneri', () => {
  assert.deepEqual(parseSuggestions('1. "Örnek kodu göster"\n- Daha kısa özetle\n* Karşıt görüşü anlat\n- Dördüncü öneri'), ['Örnek kodu göster', 'Daha kısa özetle']);
  assert.deepEqual(parseSuggestions('[[ONERI]]\nx'), []);
  assert.deepEqual(parseSuggestions(''), []);
});

test('suggestFollowUps: yanıtı veren motordan öneri üretir; hata olursa boş dizi döner', async () => {
  const model = { id: 't', engine: 'lite', label: 'AI Lite', provider: 'groq', model: 'openai/gpt-oss-20b', tier: 'light', vision: false, pdf: false };
  const f = fakeFetch({ groq: [{ sse: sse(orText('- Örnek kodu göster\n- Daha kısa özetle\n'), orText('- Kaynak öner'), '[DONE]') }] });
  const list = await suggestFollowUps({ model, userText: 'soru', answerText: 'cevap', creds: CREDS, fetchImpl: f });
  assert.deepEqual(list, ['Örnek kodu göster', 'Daha kısa özetle']);
  assert.equal(f.calls.length, 1);
  const bad = fakeFetch({ groq: [{ status: 429, json: { error: { message: 'quota' } } }] });
  assert.deepEqual(await suggestFollowUps({ model, userText: 'a', answerText: 'b', creds: CREDS, fetchImpl: bad }), []);
});

test('Türkçe yazım motoru: yazarlık görevlerinde edebî kalite ve sessiz editör kontrolü eklenir', () => {
  const t = buildSystemText('', null, 'writing', [{ role: 'user', msgText: 'Bir deneme yaz', content: 'Bir deneme yaz' }]);
  assert.ok(t.includes('OFORGE TÜRKÇE ANLATIM VE EDEBÎ KALİTE MOTORU'));
  assert.ok(t.includes('DURU VE SADE'));
  assert.ok(t.includes('EDEBÎ VE ETKİLEYİCİ'));
  assert.ok(t.includes('ENTELEKTÜEL VE ANALİTİK'));
  assert.ok(t.includes('SESSİZ EDİTÖR KONTROLÜ'));
  assert.ok(t.includes('özgün bir Oforge anlatım sesi kur'));
});

test('anlatım modu: kullanıcının açık tercihi otomatik modun önüne geçer', async () => {
  const { writingModeGuidance } = await import('../prompts.js');
  assert.match(writingModeGuidance('Daha edebî ve şiirsel yaz'), /EDEBÎ VE ETKİLEYİCİ/);
  assert.match(writingModeGuidance('Daha analitik ve entelektüel bir makale'), /ENTELEKTÜEL VE ANALİTİK/);
  assert.match(writingModeGuidance('Daha sade ve duru olsun'), /DURU VE SADE/);
  assert.match(writingModeGuidance('Bir etkinlik haberi hazırla'), /OTOMATİK/);
});

test('edebiyat motoru: deneme, makale ve eleştiri istekleri doğru rejimi seçer', async () => {
  const { literatureModeGuidance, LITERATURE_EDITOR_GUIDANCE } = await import('../prompts.js');
  assert.ok(LITERATURE_EDITOR_GUIDANCE.includes('yazarın düşüncesini ve sesini'));
  assert.ok(LITERATURE_EDITOR_GUIDANCE.includes('DÖRT KATMANLI SON KONTROL'));
  assert.ok(literatureModeGuidance('/edebiyat yalnızlık üzerine bir deneme').includes('OFORGE EDEBİYAT EDİTÖRÜ'));
  assert.ok(literatureModeGuidance('bir deneme yaz').includes('DENEME REJİMİ'));
  assert.ok(literatureModeGuidance('makale yaz').includes('MAKALE REJİMİ'));
  assert.ok(literatureModeGuidance('metnimi eleştir: ...').includes('BU İSTEK: ELEŞTİRİ'));
  assert.equal(literatureModeGuidance('bugün hava nasıl?'), '');
  const t = buildSystemText('', null, 'literature', [{ role: 'user', msgText: '/edebiyat bir deneme yaz', content: '/edebiyat bir deneme yaz' }]);
  assert.ok(t.includes('OFORGE EDEBİYAT EDİTÖRÜ'));
  assert.ok(t.includes('BU İSTEK: EDEBİYAT'));
});

test('resmi yazı motoru: kılavuz kuralları resmi isteklerde eklenir, normal sohbette eklenmez', async () => {
  const { officialLetterGuidance, OFFICIAL_LETTER_GUIDANCE } = await import('../prompts.js');
  assert.ok(OFFICIAL_LETTER_GUIDANCE.includes('Times New Roman 12'));
  assert.ok(OFFICIAL_LETTER_GUIDANCE.includes('1,25 cm'));
  assert.ok(OFFICIAL_LETTER_GUIDANCE.includes('arz ederim'));
  assert.ok(OFFICIAL_LETTER_GUIDANCE.includes('BURSA YILDIRIM KAYMAKAMLIĞI'));
  assert.ok(OFFICIAL_LETTER_GUIDANCE.includes('Title Case') || OFFICIAL_LETTER_GUIDANCE.includes('tekrarlanmaz'));
  assert.ok(OFFICIAL_LETTER_GUIDANCE.includes('yarım yer tutucu'));
  assert.ok(OFFICIAL_LETTER_GUIDANCE.includes('ederiz'));
  assert.ok(OFFICIAL_LETTER_GUIDANCE.includes('FATSA KAYMAKAMLIĞI'));
  assert.ok(OFFICIAL_LETTER_GUIDANCE.includes('KARS VALİLİĞİ'));
  assert.ok(OFFICIAL_LETTER_GUIDANCE.includes('REKABET KURUMU BAŞKANLIĞI'));
  assert.ok(OFFICIAL_LETTER_GUIDANCE.includes('Sayı, tarih, makam ve kişi uydurma') || OFFICIAL_LETTER_GUIDANCE.includes('uydurma'));
  assert.ok(officialLetterGuidance('/resmi-yazi dilekçe hazırla').includes('OFORGE RESMÎ YAZI MOTORU'));
  assert.ok(officialLetterGuidance('belediyeye bir dilekçe yaz').includes('RESMÎ YAZI ŞABLONLARI'));
  assert.equal(officialLetterGuidance('bugün hava nasıl?'), '');
  const t = buildSystemText('', null, 'official', [{ role: 'user', msgText: '/resmi-yazi dilekçe hazırla', content: '/resmi-yazi dilekçe hazırla' }]);
  assert.ok(t.includes('OFORGE RESMÎ YAZI MOTORU'));
  assert.ok(t.includes('BU İSTEK: RESMÎ YAZI'));
});
test('yazım motoru: TDK kuralları düzeltme isteklerinde eklenir, normal sohbette eklenmez', async () => {
  const { spellingGuidance, TURKISH_ORTHOGRAPHY_GUIDANCE } = await import('../prompts.js');
  assert.ok(TURKISH_ORTHOGRAPHY_GUIDANCE.includes('OFORGE YAZIM VE DİL BİLGİSİ MOTORU'));
  assert.ok(TURKISH_ORTHOGRAPHY_GUIDANCE.includes('Türk Dil Kurumundan'));
  assert.ok(TURKISH_ORTHOGRAPHY_GUIDANCE.includes('ünvan'));
  assert.ok(TURKISH_ORTHOGRAPHY_GUIDANCE.includes('kayyım'));
  assert.ok(TURKISH_ORTHOGRAPHY_GUIDANCE.includes('ek-fiil'));
  assert.ok(TURKISH_ORTHOGRAPHY_GUIDANCE.includes('her şey'));
  assert.ok(TURKISH_ORTHOGRAPHY_GUIDANCE.includes('Doğubayazıt'));
  assert.ok(TURKISH_ORTHOGRAPHY_GUIDANCE.includes('çanak çömlek'));
  assert.ok(TURKISH_ORTHOGRAPHY_GUIDANCE.includes('karakutu'));
  assert.ok(TURKISH_ORTHOGRAPHY_GUIDANCE.includes('kendi hesabına'));
  assert.ok(TURKISH_ORTHOGRAPHY_GUIDANCE.includes('kanun koyuculuk'));
  assert.ok(TURKISH_ORTHOGRAPHY_GUIDANCE.includes('sıla sigası'));
  assert.ok(TURKISH_ORTHOGRAPHY_GUIDANCE.includes('zifin'));
  assert.ok(TURKISH_ORTHOGRAPHY_GUIDANCE.includes('siyim siyim'));
  assert.ok(TURKISH_ORTHOGRAPHY_GUIDANCE.includes('sarıyağız'));
  assert.ok(spellingGuidance('/yazim metnimi düzelt').includes('OFORGE YAZIM VE DİL BİLGİSİ MOTORU'));
  assert.ok(spellingGuidance('metnimin yazımını düzeltir misin').includes('OFORGE YAZIM'));
  assert.equal(spellingGuidance('bugün hava nasıl?'), '');
  const t = buildSystemText('', null, 'spelling', [{ role: 'user', msgText: '/yazim metnimi düzelt', content: '/yazim metnimi düzelt' }]);
  assert.ok(t.includes('OFORGE YAZIM VE DİL BİLGİSİ MOTORU'));
  assert.ok(t.includes('BU İSTEK: YAZIM VE DİL BİLGİSİ'));
});

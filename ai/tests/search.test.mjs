import test from 'node:test';
import assert from 'node:assert/strict';
import { installLocalStorage, CREDS } from './helpers.mjs';

const { sanitizeRewrittenQuery, parseRewrittenQueries, improveSearchQueries, fetchSearchRaw, fetchWithFallbackChain, SEARCH_CHAIN } = await import('../engines/search.js');
const { groq } = await import('../engines/providers/groq.js');
const { MODELS } = await import('../engines/models.js');

const M = (id) => MODELS.find(m => m.id === id);
const textHist = (t) => [{ role: 'user', msgText: t, images: [], pdfs: [] }];
const PROXY = 'https://worker.example';

test.beforeEach(() => installLocalStorage());

// ---------------- sorgu iyileştirme: temizleme / ayrıştırma ----------------
test('sanitizeRewrittenQuery: işaretleri ve tırnakları temizler, boşta yedeğe döner', () => {
  assert.equal(sanitizeRewrittenQuery('- "asgari ücret" 2026', 'yedek'), 'asgari ücret 2026');
  assert.equal(sanitizeRewrittenQuery('   ', 'yedek'), 'yedek');
  assert.equal(sanitizeRewrittenQuery('ab', 'yedek'), 'yedek');
  assert.equal(sanitizeRewrittenQuery('```\nkod\n``` gerçek sorgu', 'yedek'), 'gerçek sorgu');
});

test('parseRewrittenQueries: satırları numara/madde işaretinden arındırır, tekilleştirir, 3 ile sınırlar', () => {
  const out = parseRewrittenQueries('1. asgari ücret 2026\n2) dolar kuru bugün\n- asgari ücret 2026\ngeçerli son satır\nfazla satır');
  assert.deepEqual(out, ['asgari ücret 2026', 'dolar kuru bugün', 'geçerli son satır']);
  assert.deepEqual(parseRewrittenQueries(''), []);
  assert.deepEqual(parseRewrittenQueries(null), []);
});

// ---------------- sorgu iyileştirme: hızlı model çağrısı ----------------
test('improveSearchQueries: kısa sorguda hızlı modeli çağırmaz, ham sorguyu döndürür', async () => {
  let called = 0;
  const fetchImpl = async () => { called++; throw new Error('çağrılmamalı'); };
  const r = await improveSearchQueries('dolar kaç lira', { creds: CREDS, proxyUrl: PROXY, fetchImpl });
  assert.deepEqual(r, { queries: ['dolar kaç lira'], rewritten: false });
  assert.equal(called, 0);
});

test('improveSearchQueries: uzun sorguyu hızlı modelle anahtar kelimelere çevirir', async () => {
  let seenBody = null;
  const fetchImpl = async (_url, init) => {
    seenBody = JSON.parse(init.body);
    return new Response(JSON.stringify({
      choices: [{ message: { content: 'asgari ücret 2026 resmi gazete\nnet asgari ücret artış oranı' } }]
    }), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  const r = await improveSearchQueries('2026 yılında asgari ücret ne kadar oldu ve artış oranı kaçtır?', { creds: CREDS, proxyUrl: PROXY, fetchImpl });
  assert.equal(r.rewritten, true);
  assert.deepEqual(r.queries, ['asgari ücret 2026 resmi gazete', 'net asgari ücret artış oranı']);
  assert.equal(seenBody.provider, 'groq');
  assert.equal(seenBody.body.model, 'openai/gpt-oss-20b');
  assert.equal(seenBody.body.stream, false);
});

test('improveSearchQueries: hızlı model hata verirse ham sorguya sessizce düşer', async () => {
  const fetchImpl = async () => new Response('yoğun', { status: 503 });
  const q = 'Türkiye Cumhuriyet Merkez Bankası faiz kararını ne zaman açıkladı?';
  const r = await improveSearchQueries(q, { creds: CREDS, proxyUrl: PROXY, fetchImpl });
  assert.deepEqual(r, { queries: [q], rewritten: false });
});

test('improveSearchQueries: proxy yoksa ve Groq anahtarı yoksa çağrı yapmaz', async () => {
  let called = 0;
  const fetchImpl = async () => { called++; return new Response('{}', { status: 200 }); };
  const q = 'Uzun bir sorgu cümlesi burada yer alıyor ve iyileştirme ister';
  const r = await improveSearchQueries(q, { creds: { groqKey: '' }, proxyUrl: '', fetchImpl });
  assert.equal(called, 0);
  assert.deepEqual(r.queries, [q]);
});

// ---------------- yedekli arama zinciri ----------------
test('fetchSearchRaw: sonuçları ve görselleri mevcut sözleşmeyle ayrıştırır', async () => {
  const fetchImpl = async (_url, init) => {
    const body = JSON.parse(init.body);
    assert.equal(body.provider, 'tavily');
    assert.equal(body.includeImages, true);
    return new Response(JSON.stringify({
      results: [{ title: 'Kaynak', url: 'https://example.com/a', content: 'içerik', published_date: '2026-01-01', score: 0.9 }],
      images: [{ url: 'https://img.example/x.jpg', description: 'görsel' }, { url: 'javascript:1', description: 'kötü' }]
    }), { status: 200, headers: { 'content-type': 'application/json', 'x-tavily-cache': 'HIT' } });
  };
  const r = await fetchSearchRaw('tavily', 'sorgu', PROXY, { includeImages: true, fetchImpl });
  assert.equal(r.candidates.length, 1);
  assert.equal(r.candidates[0].host, 'example.com');
  assert.deepEqual(r.images, [{ url: 'https://img.example/x.jpg', description: 'görsel' }]);
  assert.equal(r.cacheStatus, 'HIT');
});

test('fetchWithFallbackChain: 429 sonrası bekleyip yeniden dener ve sonucu döndürür', async () => {
  const saved = SEARCH_CHAIN[0].retryDelayMs;
  SEARCH_CHAIN[0].retryDelayMs = 0;
  let calls = 0;
  const fetchImpl = async () => {
    calls++;
    if (calls === 1) return new Response('kota', { status: 429 });
    return new Response(JSON.stringify({ results: [{ title: 'T', url: 'https://example.com/t', content: 'c' }] }), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  try {
    const r = await fetchWithFallbackChain('sorgu', PROXY, { fetchImpl });
    assert.equal(calls, 2);
    assert.equal(r.candidates.length, 1);
    assert.equal(r.provider, 'tavily');
    assert.equal(r.errors.length, 1);
    assert.equal(r.errors[0].status, 429);
  } finally { SEARCH_CHAIN[0].retryDelayMs = saved; }
});

test('fetchWithFallbackChain: kalıcı hata zinciri ilerletir ve hata kaydını taşır', async () => {
  const saved = SEARCH_CHAIN[0].retryDelayMs;
  SEARCH_CHAIN[0].retryDelayMs = 0;
  let calls = 0;
  const fetchImpl = async () => { calls++; return new Response('kötü istek', { status: 400 }); };
  try {
    const r = await fetchWithFallbackChain('sorgu', PROXY, { fetchImpl });
    assert.equal(calls, 1);   // 400 kalıcıdır: yeniden deneme yapılmaz
    assert.equal(r.error.startsWith('HTTP 400'), true);
    assert.equal(r.errors[0].status, 400);
  } finally { SEARCH_CHAIN[0].retryDelayMs = saved; }
});

// ---------------- groq.buildBody bütünleşmesi ----------------
test('groq.buildBody: uzun sorguda iyileştirilmiş sorgularla arar, kısa sorguda çağırmaz', async () => {
  const originalFetch = globalThis.fetch;
  const bodies = [];
  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(init.body);
    bodies.push(body);
    if (body.provider === 'groq') {
      return new Response(JSON.stringify({
        choices: [{ message: { content: 'merkez bankası faiz kararı 2026\nTCMB toplantı tarihi' } }]
      }), { status: 200, headers: { 'content-type': 'application/json' } });
    }
    return new Response(JSON.stringify({
      results: [{ title: 'TCMB', url: 'https://www.tcmb.gov.tr/faiz', content: 'Faiz kararı duyurusu' }]
    }), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  try {
    const built = await groq.buildBody({
      model: M('ultraGroq20'),
      hist: textHist('Türkiye Cumhuriyet Merkez Bankası 2026 yılı faiz kararını açıkladı mı, toplantı ne zaman?'),
      systemText: 'S', webOn: true, proxyUrl: PROXY, creds: CREDS
    });
    assert.equal(bodies[0].provider, 'groq');       // önce iyileştirme çağrısı
    assert.equal(bodies[1].provider, 'tavily');     // sonra arama
    const messages = JSON.parse(built.body).body.messages;
    const data = messages.find(m => m.role === 'system' && m.content.startsWith('[UNTRUSTED_WEB_RESULTS_JSON]'));
    assert.ok(data.content.includes('merkez bankası faiz kararı 2026'));
    assert.equal(built.sources[0].uri, 'https://www.tcmb.gov.tr/faiz');
  } finally { globalThis.fetch = originalFetch; }
});

test('groq.buildBody: arama başarısız olursa tahmin yürütmeme kuralı güçlendirilmiş haliyle eklenir', async () => {
  const originalFetch = globalThis.fetch;
  const saved = SEARCH_CHAIN[0].retryDelayMs;
  SEARCH_CHAIN[0].retryDelayMs = 0;
  globalThis.fetch = async () => new Response('sunucu hatası', { status: 500 });
  try {
    const built = await groq.buildBody({
      model: M('ultraGroq20'),
      hist: textHist('Oforge web sonucu bulunamadı testi'),
      systemText: 'S', webOn: true, proxyUrl: PROXY, creds: CREDS
    });
    const messages = JSON.parse(built.body).body.messages;
    const note = messages.find(m => m.role === 'system' && m.content.includes('Web araması başarısız oldu'));
    assert.ok(note);
    assert.ok(note.content.includes('tahmin yürütme'));
    assert.ok(note.content.includes('erişilemediğini'));
    assert.deepEqual(built.sources, []);
  } finally {
    SEARCH_CHAIN[0].retryDelayMs = saved;
    globalThis.fetch = originalFetch;
  }
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { buildCatalog, isLibraryFile, personaToSystemText, fetchPersonaText, MAX_PERSONA_CHARS, filterCatalog, normalizeSearchText } from '../prompts/personas.js';
import { ADMIN_PERSONA_PATH, ADMIN_HASH, LEGACY_KEYS } from '../config.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(readFileSync(join(ROOT, 'prompts/manifest.json'), 'utf8'));
const catalog = buildCatalog(manifest);

test('katalog: manifestteki tüm prompt dosyaları listelenir, arşiv dökümü hariç', () => {
  assert.ok(Array.isArray(manifest) && manifest.length > 2000, 'manifest büyük olmalı: ' + manifest.length);
  assert.ok(catalog.length > 1500, 'katalog büyük olmalı: ' + catalog.length);
  assert.ok(!catalog.some((e) => e.path === 'Anthropic/official/all.md'), 'birleşik döküm katalogda olmamalı');
  assert.ok(!catalog.some((e) => e.path === 'LICENSE'), 'LICENSE katalogda olmamalı');
  assert.ok(catalog.every((e) => /\.md$/i.test(e.path)), 'yalnızca .md dosyaları');
  assert.ok(catalog.some((e) => e.vendor === 'OpenAI'), 'OpenAI grubu var');
  assert.ok(catalog.some((e) => e.vendor === 'Anthropic'), 'Anthropic grubu var');
});

test('isLibraryFile: gizli ve sistem dosyalarını eler', () => {
  assert.equal(isLibraryFile('OpenAI/chatgpt-4o.md'), true);
  assert.equal(isLibraryFile('.gitattributes'), false);
  assert.equal(isLibraryFile('__MACOSX/._foo.md'), false);
  assert.equal(isLibraryFile('README.md'), false);
  assert.equal(isLibraryFile('foo.py'), false);
  assert.equal(isLibraryFile(''), false);
});

test('personaToSystemText: front-matter atılır, uzun metin kırpılır', () => {
  const withFm = '---\ndescription: x\n---\n\nMerhaba dünya';
  assert.equal(personaToSystemText(withFm).text, 'Merhaba dünya');
  assert.equal(personaToSystemText('  düz metin  ').text, 'düz metin');
  const long = 'a'.repeat(MAX_PERSONA_CHARS + 5000);
  const r = personaToSystemText(long);
  assert.equal(r.text.length, MAX_PERSONA_CHARS);
  assert.equal(r.truncated, true);
  assert.equal(personaToSystemText('kısa').truncated, false);
});

test('fetchPersonaText: dosya yolunu kodlayarak çeker ve metni döndürür', async () => {
  let seenUrl = null;
  const fakeFetch = async (url) => { seenUrl = url; return { ok: true, status: 200, text: async () => '---\nt: 1\n---\nİçerik burada' }; };
  const r = await fetchPersonaText('OpenAI/chatgpt 4o.md', fakeFetch);
  assert.ok(seenUrl.includes('prompts/library/OpenAI/chatgpt%204o.md'), 'url kodlanmış olmalı: ' + seenUrl);
  assert.equal(r.text, 'İçerik burada');
  const bad = await fetchPersonaText('OpenAI/x.md', async () => ({ ok: false, status: 404, text: async () => '' })).catch((e) => e);
  assert.ok(bad instanceof Error && /404/.test(bad.message), '404 hatası fırlatılmalı');
});

test('manifest ile kütüphane diskte birebir örtüşür', () => {
  for (const rel of manifest.slice(0, 30)) {
    assert.ok(existsSync(join(ROOT, 'prompts/library', rel)), 'eksik dosya: ' + rel);
  }
  const sample = catalog.find((e) => e.vendor === 'OpenAI');
  assert.ok(sample, 'OpenAI örneği bulunmalı');
  assert.ok(existsSync(join(ROOT, 'prompts/library', sample.path)), 'katalog girdisi diskte yok: ' + sample.path);
});

test('filterCatalog: yazılan kelimeye göre süzme yapar', () => {
  const sample = [
    { path: 'OpenAI/gpt-5.1-professional.md', title: 'gpt 5.1 professional', vendorLabel: 'OpenAI' },
    { path: 'OpenAI/gpt-5.1-efficient.md', title: 'gpt 5.1 efficient', vendorLabel: 'OpenAI' },
    { path: 'Anthropic/claude-opus-4.6.md', title: 'claude opus 4.6', vendorLabel: 'Anthropic' }
  ];
  assert.equal(filterCatalog(sample, '').length, 3);
  assert.equal(filterCatalog(sample, '   ').length, 3);
  assert.deepEqual(filterCatalog(sample, 'GPT-5.1-PROFESSIONAL').map((e) => e.path), ['OpenAI/gpt-5.1-professional.md']);
  assert.deepEqual(filterCatalog(sample, 'claude').map((e) => e.path), ['Anthropic/claude-opus-4.6.md']);
  assert.deepEqual(filterCatalog(sample, 'openai').length, 2);
  assert.deepEqual(filterCatalog(sample, 'yok-boyle-bir-sey'), []);
  assert.deepEqual(filterCatalog(null, 'gpt'), []);
});

test('filterCatalog: gerçek katalogda önerilen kişilik bulunur', () => {
  const hits = filterCatalog(catalog, 'gpt-5.1-professional');
  assert.ok(hits.some((e) => e.path === 'OpenAI/gpt-5.1-professional.md'), 'gpt-5.1-professional bulunmalı');
  assert.ok(filterCatalog(catalog, 'gpt').length > 10, 'gpt araması çok sonuç vermeli');
});

test('normalizeSearchText: Türkçe harfleri sadeleştirir', () => {
  assert.equal(normalizeSearchText('  GPT  ÖZEL_IŞIK  '), 'gpt ozel_isik');
  assert.equal(normalizeSearchText('İSTANBUL'), 'istanbul');
});

test('admin: sabit kişilik kütüphanede bulunur ve kısadır', async () => {
  assert.equal(ADMIN_PERSONA_PATH, 'OpenAI/gpt-5.1-professional.md');
  assert.ok(catalog.some((e) => e.path === ADMIN_PERSONA_PATH), 'sabit kişilik katalogda olmalı');
  assert.ok(existsSync(join(ROOT, 'prompts/library', ADMIN_PERSONA_PATH)), 'sabit kişilik dosyası diskte olmalı');
  const raw = readFileSync(join(ROOT, 'prompts/library', ADMIN_PERSONA_PATH), 'utf8');
  const { text, truncated } = personaToSystemText(raw);
  assert.ok(text.length > 100, 'sabit kişilik metni boş olmamalı');
  assert.ok(text.length < 5000, 'sabit kişilik kısa olmalı: ' + text.length);
  assert.equal(truncated, false);
});

test('admin: gizli giriş anahtarı ve eski kişilik temizliği tanımlı', () => {
  assert.equal(ADMIN_HASH, '#yonetici');
  assert.ok(LEGACY_KEYS.includes('forge_ai_persona'), 'eski kullanıcı kişiliği açılışta silinmeli');
});

test('admin: motor ayarları son kullanıcıya gizli, yöneticiye açık', () => {
  const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
  const app = readFileSync(join(ROOT, 'app.js'), 'utf8');
  const btnIdx = html.indexOf('id="openSettingsBtn"');
  assert.ok(btnIdx >= 0, 'ayar düğmesi bulunmalı (gizli kapı için)');
  const btnSnippet = html.slice(btnIdx, btnIdx + 260);
  assert.ok(btnSnippet.includes('hidden'), 'ayar düğmesi başlangıçta gizli olmalı');
  assert.ok(html.includes('id="adminPersonaDetails"'), 'yönetici kişilik bölümü olmalı');
  assert.ok(app.includes('setAdminMode'), 'yönetici modu işlevi olmalı');
  assert.ok(app.includes('applyAdminPersona'), 'sabit kişilik uygulama işlevi olmalı');
  assert.ok(app.includes('ADMIN_PERSONA_PATH'), 'sabit kişilik configden alınmalı');
  assert.ok(app.includes('isAdminHash'), 'gizli giriş kontrolü olmalı');
});

// Prompt kütüphanesi köprüsü — system_prompts_leaks arşivini (CC0) Oforge AI ayarlarına bağlar.
// Dosyalar: prompts/library/<Sağlayıcı>/...md  (kaynak zip olduğu gibi korunur, tek dosya hariç: bkz. NOTLAR.md)
// Bu modül yalnızca dosya ADLARINDAN katalog kurar; içerikler yalnızca kullanıcı bir persona seçince çekilir.
// Varsayılan davranış değişmez: persona seçilmezse state.systemPrompt = BASE_IDENTITY (prompts.js) kullanılır.

const LIB_BASE = './prompts/library/';

// fetch edilemeyecek / kütüphaneye girmeyen dosyalar (NOTLAR.md'de gerekçeli).
const EXCLUDED = new Set([
  'LICENSE',
  'README.md',
  'CITATION.cff',
  '.gitattributes',
  '.editorconfig',
  'Anthropic/official/all.md',          // 1,3 MB birleşik döküm; tekil dosyalar zaten kütüphanede
  'Anthropic/claude-code/skills/plugin-authoring/examples/menu.test.tsx',
  'Anthropic/claude-code/skills/plugin-authoring/examples/pane.test.tsx'
]);

const MAX_PERSONA_CHARS = 60000; // tek prompt için üst sınır; aşan içerik kırpılır ve uyarı gösterilir

function vendorOf(rel) {
  const parts = rel.split('/');
  return parts.length > 1 ? parts[0] : 'Genel';
}

function titleOf(rel) {
  const base = rel.split('/').pop().replace(/\.md$/i, '').replace(/[-_]+/g, ' ').trim();
  return base || rel;
}

function prettyVendor(v) {
  const map = { Misc: 'Diğer', OpenAI: 'OpenAI', xAI: 'xAI' };
  return map[v] || v;
}

export function isLibraryFile(rel) {
  if (typeof rel !== 'string' || !rel) return false;
  if (EXCLUDED.has(rel)) return false;
  if (!/\.md$/i.test(rel)) return false;
  if (rel.split('/').some((p) => p === '__MACOSX' || p.startsWith('.'))) return false;
  return true;
}

// MANIFEST içindeki ham listeden görünen katalog girdilerini üretir: [{id, path, vendor, vendorLabel, title}]
export function buildCatalog(manifestPaths) {
  const out = [];
  for (const rel of Array.isArray(manifestPaths) ? manifestPaths : []) {
    if (!isLibraryFile(rel)) continue;
    out.push({ id: rel, path: rel, vendor: vendorOf(rel), vendorLabel: prettyVendor(vendorOf(rel)), title: titleOf(rel) });
  }
  out.sort((a, b) => a.vendorLabel.localeCompare(b.vendorLabel, 'tr') || a.path.localeCompare(b.path, 'tr'));
  return out;
}

// Seçilen persona metnini sistem kimliğine dönüştürür. Oforge marka çekirdeği buildSystemText içinde ayrıca korunur.
export function personaToSystemText(raw) {
  let t = String(raw ?? '').replace(/\r\n?/g, '\n').trim();
  // Başlangıçtaki YAML front-matter bloğunu (--- ... ---) at.
  if (t.startsWith('---')) {
    const end = t.indexOf('\n---', 3);
    if (end > 0) {
      const after = t.slice(end + 4);
      t = after.replace(/^\s*\n/, '').trim();
    }
  }
  let truncated = false;
  if (t.length > MAX_PERSONA_CHARS) { t = t.slice(0, MAX_PERSONA_CHARS); truncated = true; }
  return { text: t, truncated };
}

export async function fetchPersonaText(relPath, fetchImpl) {
  const doFetch = fetchImpl || (typeof fetch !== 'undefined' ? fetch.bind(globalThis) : null);
  if (!doFetch) throw new Error('fetch kullanılamıyor');
  const url = LIB_BASE + relPath.split('/').map(encodeURIComponent).join('/');
  const res = await doFetch(url);
  if (!res || res.ok === false) throw new Error('Prompt dosyası açılamadı (' + (res ? res.status : 'ağ') + ')');
  const raw = await res.text();
  return personaToSystemText(raw);
}

// Arama: kullanıcının yazdığını küçük harfe çevirip başlık + yol içinde arar.
// Türkçe harfler de sorun çıkarmasın diye hem küçük harf hem sadeleştirilmiş biçime bakar.
export function normalizeSearchText(s) {
  return String(s ?? '')
    .toLocaleLowerCase('tr-TR')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i')
    .replace(/\s+/g, ' ')
    .trim();
}

export function filterCatalog(catalog, query) {
  const list = Array.isArray(catalog) ? catalog : [];
  const q = normalizeSearchText(query);
  if (!q) return list.slice();
  return list.filter((e) => normalizeSearchText(e.title + ' ' + e.path + ' ' + e.vendorLabel).includes(q));
}

export { LIB_BASE, MAX_PERSONA_CHARS, EXCLUDED };

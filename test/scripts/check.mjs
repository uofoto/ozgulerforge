import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';

let failed = false;
const fail = (message) => { console.error('HATA:', message); failed = true; };

for (const file of ['main.js', 'cloud-sync.js', 'sw.js', 'scripts/build.mjs', 'scripts/server.mjs']) {
  try { execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' }); }
  catch (error) { fail(`${file} sözdizimi hatalı:\n${error.stderr}`); }
}

const main = await readFile('main.js', 'utf8');
const sw = await readFile('sw.js', 'utf8');
const html = await readFile('index.html', 'utf8');
const css = await readFile('app.css', 'utf8');
const appVersion = main.match(/const APP_VERSION = '([^']+)'/)?.[1];
const swVersion = sw.match(/const VERSION = '([^']+)'/)?.[1];
if (!appVersion || !swVersion) fail('APP_VERSION (main.js) veya VERSION (sw.js) bulunamadı.');
else if (appVersion !== swVersion) fail(`Sürüm uyuşmuyor: main.js=${appVersion}, sw.js=${swVersion}`);

// get('...') ile aranan her id şablonda tanımlı olmalı (eksikse uygulama açılışta hata verir).
const ids = new Set([...main.matchAll(/\bid="([^"$]+)"/g)].map((m) => m[1]));
const missing = [...new Set([...main.matchAll(/\bget\('([^']+)'\)/g)].map((m) => m[1]))].filter((id) => !ids.has(id) && !['content-length', 'content-type', 'x-file-name'].includes(id));
if (missing.length) fail(`Şablonda olmayan id'ler: ${missing.join(', ')}`);

if (!/playlists:\s*playlists\.map/.test(main) || !/Array\.isArray\(manifest\.playlists\)/.test(main)) fail('ZIP yedeği çalma listelerini dışa/içe aktarmıyor.');
if (!html.includes('href="app.css"') || html.includes('href="styles.css"')) fail('Etkin CSS girişi index.html ile uyuşmuyor.');
for (const shortcut of ['search-spotify-row', 'search-youtube-row', 'search-web-row']) {
  if (main.includes(shortcut)) fail(`Kaldırılması istenen harici arama kısayolu hâlâ var: ${shortcut}`);
}
if (!main.includes("get('player-dismiss')")) fail('Oynatıcı kapatma kontrolü bulunamadı.');
if (!main.includes("let playMode = 'once'")) fail('Oynatma modu varsayılan olarak tek seferlik olmalı.');
if (!main.includes('id="playlist-name-form"') || !main.includes("get('playlist-name-form').addEventListener('submit', savePlaylistFromDialog)")) fail('Uygulama içi çalma listesi adlandırma formu bulunamadı.');
if (main.includes("window.prompt('Çalma listesine bir ad ver:')")) fail('Çalma listesi adlandırması tarayıcı prompt penceresine geri dönmüş.');
if (!main.includes('id="play-mode-select"') || !main.includes('<option value="one">Bu sesi tekrarla</option>')) fail('Açık çalma düzeni seçenekleri bulunamadı.');
if (!main.includes('data-mobile-action="settings"') || !main.includes('data-screen="home"') || !main.includes('data-screen="library"')) fail('İstenen mobil gezinme sekmeleri bulunamadı.');
if (main.includes('class="nav-item mobile-tab-search"')) fail('Ara sekmesi alt çubuktan kaldırılmıştı; geri gelmiş.');
if (!main.includes('Stüdyo: kes ve düzenle')) fail('Stüdyo, sesin ⋯ menüsünde bulunamadı.');
if (!css.includes('#open-profile-sheet{display:none}') || !css.includes('.main-nav [data-mobile-action="settings"]{order:4;grid-column:auto}')) fail('Mobil alt sekme sırası veya üst Ayarlar düğmesi görünürlüğü beklenen gibi değil.');
if (!main.includes('data-mobile-action="add"') || !main.includes("switchScreen('home','add')") || !css.includes('.main-nav .mobile-tab-add{order:2;grid-column:auto}')) fail('Alt çubukta Ekle sekmesi bulunamadı.');
if (!main.includes('openRename(song, true)') || !main.includes('suggestSongName')) fail('Yeni sese ad verme akışı bulunamadı.');
if (!main.includes('id="resume-card"') || !main.includes('renderResume')) fail('Ana Sayfa “Son dinlediğin” kartı bulunamadı.');
if (/="\$\{song\.id\}"/.test(main)) fail('song.id HTML özniteliğine kaçışsız yazılıyor.');
if (!main.includes('SAFE_ID.test(item.id)')) fail('Yedekten gelen ses kimliği doğrulanmıyor.');
if (!css.includes('--font-display') || css.includes('#147663') || css.includes('#0f766e')) fail('Palet eski yeşil renklerden temizlenmemiş.');
if (/#5f43ea|#7a4df0|#31209a|#d6568f|#a58bfa/i.test(css)) fail('Eski mor palet renkleri hâlâ CSS içinde.');
if (!css.includes('--hd-teal:#00515a') || css.includes('body[data-mobile-view="home"]{\n    --bg')) fail('Tasarım jetonları tüm uygulama için genel :root içinde olmalı.');
if (!main.includes('Ayarlar</span>') || !main.includes('Kütüphane</span>') || !main.includes('Ana Sayfa</span>')) fail('Mobil sekme etiketleri eksik veya değişmiş.');
if (!main.includes("audio.loop = playMode === 'one'")) fail('Bu sesi tekrarla modu yerel ses döngüsüne bağlanmamış.');
if (!main.includes("if (mode === 'once' || mode === 'one')")) fail('Tek sefer ve aynı sesi tekrarlama modları sıradaki parçaya geçmemeli.');

if (failed) process.exit(1);
console.log(`Kontroller geçti (sürüm ${appVersion}).`);

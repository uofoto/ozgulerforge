// Uçtan uca test: iki ayrı tarayıcı bağlamı kod yapıştırarak eşleşir,
// dosya ve metin aktarır. Çalıştırmak için:  npm i -D playwright && node test/e2e.mjs
// Ortam değişkenleri: MDNS=1 → Chrome'un varsayılan yerel adres gizlemesiyle dene.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png',
};
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const file = path.join(root, p);
  if (!file.startsWith(root) || !fs.existsSync(file)) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/`;

let failed = 0;
const ok = (cond, msg) => { console.log((cond ? 'PASS ' : 'FAIL ') + msg); if (!cond) failed++; };

// Konum seçici (File System Access API) yerine bellekte çalışan sahte sürümler.
const STUBS = () => {
  window.__saves = {};
  window.__picked = [];
  window.__cancel = false;
  window.__dirExisting = new Set(['t1.txt']);
  const mkWritable = (name) => {
    const chunks = [];
    return new WritableStream({
      write(c) { chunks.push(c); },
      async close() { window.__saves[name] = await new Blob(chunks).text(); },
    });
  };
  const fileHandle = (name) => ({ kind: 'file', name, createWritable: async () => mkWritable(name) });
  window.showSaveFilePicker = async (o) => {
    if (window.__cancel) throw new DOMException('cancel', 'AbortError');
    window.__picked.push(o.suggestedName);
    return fileHandle(o.suggestedName);
  };
  window.showDirectoryPicker = async () => ({
    kind: 'directory',
    getFileHandle: async (name, o) => {
      if (!o?.create) {
        if (window.__dirExisting.has(name)) return fileHandle(name);
        throw new DOMException('yok', 'NotFoundError');
      }
      window.__dirExisting.add(name);
      return fileHandle(name);
    },
  });
};

const args = ['--disable-features=WebRtcHideLocalIpsWithMdns'];
const browser = await chromium.launch({ args });
try {
  const mk = async (stubs) => {
    const pg = await (await browser.newContext({ locale: 'tr-TR', acceptDownloads: true })).newPage();
    pg.on('pageerror', (e) => { console.log('pageerror', e.message); failed++; });
    await pg.routeWebSocket('**/ws*', (ws) => ws.close());
    if (stubs) await pg.addInitScript(STUBS);
    await pg.goto(base);
    return pg;
  };
  const a = await mk(false);
  const b = await mk(true); // alıcı
  // 0) Ayar satırı, API varken görünür ve varsayılan açık (ana ekran görünürken)
  await b.evaluate(() => { document.querySelector('#set-details').open = true; });
  ok(await b.isVisible('#opt-asksave-row'), 'ayar satırı API varken görünür');
  ok(await b.isChecked('#opt-asksave'), '"konumu sor" varsayılan açık');
  await a.evaluate(() => { document.querySelector('#set-details').open = false; });
  for (const pg of [a, b]) await pg.evaluate(() => { document.querySelector('#qr-mode').open = true; });
  await a.click('#btn-host');
  await a.waitForFunction(() => document.querySelector('#host-code').value.length > 10);
  await b.click('#btn-join');
  await b.fill('#join-offer', await a.inputValue('#host-code'));
  await b.click('#join-go');
  await b.waitForFunction(() => document.querySelector('#join-code').value.length > 10);
  await a.fill('#host-answer', await b.inputValue('#join-code'));
  await a.click('#host-connect');
  await Promise.all([a.waitForSelector('#v-live:not([hidden])'), b.waitForSelector('#v-live:not([hidden])')]);
  ok(true, 'bağlandı');

  const send = async (name, text) => a.setInputFiles('#file-input', { name, mimeType: 'text/plain', buffer: Buffer.from(text) });
  const link = (name) => b.locator(`#transfers a.save-file[download="${name}"]`);

  // 1) Kaydet → konum seçici açılır, içerik doğru yazılır, kaydedildi işareti çıkar
  await send('rapor.txt', 'merhaba dünya');
  await link('rapor.txt').waitFor({ timeout: 15000 });
  await link('rapor.txt').click();
  await b.waitForFunction(() => document.querySelector('#transfers a.save-file[download="rapor.txt"]').classList.contains('saved'), null, { timeout: 5000 });
  ok((await b.evaluate(() => window.__picked)).includes('rapor.txt'), 'seçici önerilen adla açıldı (rapor.txt)');
  ok((await b.evaluate(() => window.__saves['rapor.txt'])) === 'merhaba dünya', 'seçilen dosyaya içerik birebir yazıldı');

  // 2) Vazgeçince kaydedildi işaretlenmez, hata çıkmaz
  await b.evaluate(() => { window.__cancel = true; });
  await send('iptal.txt', 'x');
  await link('iptal.txt').waitFor({ timeout: 15000 });
  await link('iptal.txt').click();
  await b.waitForTimeout(500);
  ok(!(await link('iptal.txt').evaluate((e) => e.classList.contains('saved'))), 'vazgeçilince "Kaydedildi" işaretlenmedi');
  ok(await b.isHidden('#error'), 'vazgeçince hata gösterilmedi');
  await b.evaluate(() => { window.__cancel = false; });

  // 3) Tümünü indir → tek klasör seçilir, aynı adlı dosyanın üzerine yazılmaz
  for (const n of ['t1.txt', 't2.txt', 't3.txt']) await send(n, 'içerik-' + n);
  await b.waitForFunction(() => /\(4\)/.test(document.querySelector('#save-all').textContent), null, { timeout: 15000 });
  await b.click('#save-all');
  await b.waitForFunction(() => Object.keys(window.__saves).length >= 5, null, { timeout: 10000 });
  const saves = await b.evaluate(() => window.__saves);
  ok(saves['t1 (1).txt'] === 'içerik-t1.txt', 'var olan t1.txt ezilmedi, "t1 (1).txt" olarak yazıldı');
  ok(saves['t2.txt'] === 'içerik-t2.txt' && saves['t3.txt'] === 'içerik-t3.txt', 'diğer dosyalar klasöre yazıldı');
  ok(saves['iptal.txt'] === 'x', 'daha önce vazgeçilen dosya da klasöre yazıldı');

  // 4) Ayar kapalıyken eski davranış: tarayıcı indirmesi
  await b.evaluate(() => document.querySelector('#opt-asksave').click()); // bağlıyken ayarlar gizli: doğrudan tıkla
  await send('normal.txt', 'abc');
  await link('normal.txt').waitFor({ timeout: 15000 });
  const [dl] = await Promise.all([b.waitForEvent('download', { timeout: 10000 }), link('normal.txt').click()]);
  ok(dl.suggestedFilename() === 'normal.txt', 'ayar kapalıyken normal indirme çalıştı');
  ok(!(await b.evaluate(() => window.__picked)).includes('normal.txt'), 'ayar kapalıyken seçici açılmadı');
} finally {
  await browser.close();
  server.close();
}
console.log(failed ? `\n${failed} sınama BAŞARISIZ` : '\nTümü geçti');
process.exit(failed ? 1 : 0);

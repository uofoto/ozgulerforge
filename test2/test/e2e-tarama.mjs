// Tarama göstergesi ve ölü soket toparlanması. node test/e2e-tarama.mjs
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png' };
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
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) failed++; };
const browser = await chromium.launch();
try {
  // 1) İlk liste kaçarsa 'list' isteği ile toparlanır
  const p1 = await (await browser.newContext({ locale: 'tr-TR' })).newPage();
  let lists = 0;
  await p1.routeWebSocket('**/ws*', (ws) => ws.onMessage((m) => {
    if (m === 'ping') return ws.send('pong');
    if (JSON.parse(m).t === 'list' && ++lists >= 1) setTimeout(() => ws.send(JSON.stringify({ t: 'peers', peers: [{ id: 'abcdef12', name: 'Mac · ABC' }] })), 1500);
  }));
  await p1.goto(base);
  ok(await p1.isVisible('#scan-row'), 'tarama satırı görünüyor');
  await p1.waitForSelector('#peer-list li', { timeout: 8000 });
  ok(await p1.isHidden('#scan-row'), 'cihaz bulununca tarama satırı kayboluyor');

  // 2) Hiç cihaz yoksa 9 sn sonra düğme çıkar, düğme taramayı yeniden başlatır
  const p2 = await (await browser.newContext({ locale: 'tr-TR' })).newPage();
  await p2.routeWebSocket('**/ws*', (ws) => ws.onMessage((m) => { if (m === 'ping') ws.send('pong'); }));
  await p2.goto(base);
  await p2.waitForFunction(() => document.querySelector('#scan-text').textContent.includes('taranıyor'));
  ok(true, 'tarama uyarısı gösteriliyor');
  await p2.waitForSelector('#scan-btn', { state: 'visible', timeout: 15000 });
  await p2.click('#scan-btn');
  ok((await p2.textContent('#scan-text')).includes('taranıyor'), 'düğme taramayı yeniden başlatıyor');

  // 3) Sessizce ölen soket (pong yok) yenilenir
  const p3 = await (await browser.newContext({ locale: 'tr-TR' })).newPage();
  let conns = 0;
  await p3.routeWebSocket('**/ws*', (ws) => { conns++; ws.onMessage(() => {}); });
  await p3.goto(base);
  await p3.waitForTimeout(12000);
  ok(conns >= 2, `yanıt vermeyen soket yenilendi (bağlantı sayısı ${conns})`);
} catch (e) {
  console.log('HATA', e.message);
  failed++;
}
await browser.close();
server.close();
console.log(failed ? `\n${failed} sınama BAŞARISIZ` : '\nTüm sınamalar geçti');
process.exit(failed ? 1 : 0);

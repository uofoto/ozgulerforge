// Kontak Studio · PDF bölümü duman testi (Playwright).
//   pip install reportlab pillow pypdf && python3 tests/make_fixtures.py
//   npm i -D playwright && npx playwright install chromium
//   node tests/smoke.js            (uygulamayı kendisi yerel sunucuyla açar)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), FIX = path.join(__dirname, 'fixtures'), OUT = path.join(__dirname, 'out');
fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
  fs.readFile(p.startsWith(ROOT) ? p : '', (e, b) => { if (e) { res.writeHead(404); res.end(); } else { res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); res.end(b); } });
});
const PDFLib = require(path.join(ROOT, 'vendor/pdf-lib/pdf-lib.min.js'));
const pdfInfo = async f => { const d = await PDFLib.PDFDocument.load(fs.readFileSync(f)); const p = d.getPage(0); return { pages: d.getPageCount(), w: Math.round(p.getWidth()), h: Math.round(p.getHeight()), size: fs.statSync(f).size }; };
let pass = 0, fail = 0;
const ok = (name, cond, detail = '') => { (cond ? pass++ : fail++); console.log((cond ? 'GEÇTİ ' : 'KALDI ') + name + (detail ? ' — ' + detail : '')); };

server.listen(0, async () => {
  const base = `http://localhost:${server.address().port}/index.html#pdf`;
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ acceptDownloads: true, serviceWorkers: 'block' })).newPage();
  const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('dialog', d => d.accept('1234'));
  const coreReqs = []; page.on('request', r => { if (/tesseract-core\/.*\.wasm\.js/.test(r.url())) coreReqs.push(path.basename(r.url())); });
  await page.goto(base); await page.waitForTimeout(1200);
  const sec = id => `.pdf-tool[data-tool="${id}"]`;
  const open = id => page.evaluate(id => { const c = document.querySelector(`.pdf-card[data-pdf-tool="${id}"]`); if (!c.classList.contains('on')) c.click(); }, id);
  const click = s => page.evaluate(s => document.querySelector(s).click(), s);
  const up = (id, f) => page.setInputFiles(`${sec(id)} input[type=file]`, (Array.isArray(f) ? f : [f]).map(x => path.join(FIX, x)));
  const ready = (id, t = 60000) => page.waitForFunction(s => !document.querySelector(s + ' [data-act=run]').disabled, sec(id), { timeout: t });
  const dlBtn = id => `${sec(id)} .pdf-result .rs-item .btn`;
  const dl = async (sel, name) => {
    await page.waitForFunction(s => { const b = document.querySelector(s); return b && !b.disabled; }, sel, { timeout: 60000 });
    const [d] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), click(sel)]);
    const p = path.join(OUT, name); await d.saveAs(p); return p;
  };
  const run = async (id, resultSel, t = 90000) => { await click(`${sec(id)} [data-act=run]`); await page.waitForSelector(resultSel, { timeout: t }); };
  try {
    ok('PDF kartları: 7 (Düzenle kartı yok)', (await page.$$('.pdf-card[data-pdf-tool]')).length === 7 && !(await page.$('.pdf-card[data-pdf-tool=edit]')));

    await open('merge'); await up('merge', ['text.pdf', 'many.pdf']); await ready('merge');
    ok('birleştir: 2 dosya = 2 satır (çift yükleme yok)', (await page.$$(`${sec('merge')} .pdf-list li`)).length === 2);
    await run('merge', dlBtn('merge'));
    await page.waitForSelector(`${sec('merge')} .pdf-result-previews canvas`);
    ok('PDF sonucu indirme öncesi önizleniyor', !!(await page.$(`${sec('merge')} .pdf-result-previews canvas`)));
    await page.waitForFunction(s => !document.querySelector(s + ' .pdf-result .rs-item .btn').disabled && document.querySelector(s + ' .pdf-preview-status').textContent.includes('Önizleme hazır'), sec('merge'));
    ok('önizleme tamamlanınca indirme açılıyor', !(await page.$eval(dlBtn('merge'), b => b.disabled)));
    ok('birleştir: 43 sayfa', (await pdfInfo(await dl(dlBtn('merge'), 'merged.pdf'))).pages === 43);

    await open('fromjpg'); await up('fromjpg', ['orient6.jpg', 'pic.webp']); await page.waitForTimeout(600);
    await page.selectOption(`${sec('fromjpg')} [data-opt=size]`, 'a4');
    await run('fromjpg', dlBtn('fromjpg')); ok('JPG→PDF: 2 sayfa', (await pdfInfo(await dl(dlBtn('fromjpg'), 'img.pdf'))).pages === 2);

    await open('split'); await up('split', 'text.pdf'); await page.waitForSelector(`${sec('split')} .pdf-pg`);
    await page.click(`${sec('split')} .pdf-pg[data-p="2"]`); await page.click(`${sec('split')} .pdf-pg[data-p="3"]`);
    ok('böl: kutucuk seçimi "2-3"', (await page.inputValue(`${sec('split')} .pdf-range`)) === '2-3');
    await run('split', dlBtn('split')); ok('böl: 2 sayfa', (await pdfInfo(await dl(dlBtn('split'), 'split.pdf'))).pages === 2);
    await up('split', 'locked.pdf'); await page.waitForTimeout(1500);
    ok('böl: parolalı PDF için açık uyarı', (await page.textContent(`${sec('split')} .pdf-status`)).includes('parola'));
    const big = path.join(OUT, 'dev.pdf'); fs.closeSync(fs.openSync(big, 'w')); fs.truncateSync(big, 101 * 1048576);
    await page.setInputFiles(`${sec('split')} input[type=file]`, big);
    ok('büyük dosya uyarısı (>100 MB)', !!(await page.$(`${sec('split')} .pdf-large-warn`)));

    await open('compress'); await up('compress', 'imgs.pdf'); await ready('compress');
    await run('compress', dlBtn('compress'));
    const c1 = await pdfInfo(await dl(dlBtn('compress'), 'c_auto.pdf'));
    ok('küçült (otomatik): küçüldü, A4 kaldı', c1.size < fs.statSync(path.join(FIX, 'imgs.pdf')).size * 0.5 && c1.w === 595 && c1.h === 842, `${c1.size} bayt`);
    await page.fill(`${sec('compress')} [data-opt=target]`, '0.4');
    await run('compress', dlBtn('compress'));
    const c2 = await pdfInfo(await dl(dlBtn('compress'), 'c_target.pdf'));
    ok('küçült (hedef 0,4 MB): hedefe ulaştı', c2.size <= 0.4 * 1048576, `${c2.size} bayt`);
    await page.fill(`${sec('compress')} [data-opt=target]`, '');
    await up('compress', 'text.pdf'); await ready('compress'); await click(`${sec('compress')} [data-act=run]`); await page.waitForTimeout(3500);
    ok('küçült: kazanç azsa "metni görsele çevir" önerilir', !(await page.$eval(`${sec('compress')} [data-act=raster]`, b => b.hidden)) || (await page.textContent(`${sec('compress')} [data-size-delta]`)).includes('Küçülmedi'));

    await open('pages'); await up('pages', 'many.pdf'); await ready('pages');
    await page.click(`${sec('pages')} .pdf-page-card:nth-child(1) [data-page-action=duplicate]`); await page.waitForTimeout(500);
    await page.check(`${sec('pages')} [data-opt=pageNumbers]`); await page.fill(`${sec('pages')} [data-opt=watermark]`, 'GİZLİ ŞİRKET ığüş');
    await click(`${sec('pages')} [data-act=rotateall]`); await page.waitForTimeout(3000);
    await run('pages', dlBtn('pages'), 60000);
    const pg = await pdfInfo(await dl(dlBtn('pages'), 'pages.pdf'));
    ok('sayfaları düzenle: 41 sayfa, şişmedi, Türkçe filigran hatasız', pg.pages === 41 && pg.size < 300 * 1024, `${pg.size} bayt`);

    for (const [id, f, ext, needle] of [['word', 'currency.pdf', 'docx', '₺100 • €20'], ['excel', 'text.pdf', 'xlsx', '<v>15000</v>']]) {
      await open('extract'); await page.click(`.extract-bar [data-extract=${id}]`); await up(id, f); await ready(id);
      await run(id, `${sec(id)} .pdf-result:not([hidden])`);
      if (id === 'word') ok('Word içeriği indirme öncesi önizleniyor', (await page.textContent(`${sec(id)} .pdf-word-content-preview`)).trim().length > 0);
      else ok('Excel tablosu indirme öncesi önizleniyor', (await page.$$(`${sec(id)} .pdf-excel-preview-table tr`)).length > 0);
      const file = await dl(`${sec(id)} [data-act=download]`, `${id}.${ext}`);
      ok(`${id}: ${needle} doğru`, fs.readFileSync(file).toString('utf8').includes(needle));
    }
    await open('extract'); await page.click('.extract-bar [data-extract=ocr]'); await up('ocr', 'scan.pdf'); await ready('ocr', 30000);
    await run('ocr', `${sec('ocr')} .pdf-result:not([hidden])`, 240000);
    ok('OCR çekirdeği, çevrimdışı listedekiyle aynı dosya', coreReqs.length > 0 && coreReqs.every(f => f === 'tesseract-core-simd-lstm.wasm.js'), coreReqs.join(','));
    ok('OCR: Türkçe metin tanındı', (await page.inputValue(`${sec('ocr')} textarea`)).includes('Kalem A'));
    await open('tojpg'); await up('tojpg', 'locked.pdf'); await ready('tojpg', 20000);
    ok('PDF→JPG: parola sorulup açıldı', (await page.textContent(`${sec('tojpg')} .pdf-fileinfo`)).includes('3 sayfa'));
    await open('extract'); await click('[data-act=ocr-offline]'); await page.waitForTimeout(8000);
    ok('çevrimdışı OCR indirmesi hata vermedi', !(await page.textContent('[data-ocr-offline-status]')).includes('indirilemedi'));
  } catch (e) { fail++; console.log('KALDI (istisna) — ' + e.message.split('\n')[0]); }
  ok('sayfada JS hatası yok', errs.length === 0, errs.slice(0, 3).join(' | '));
  await browser.close(); server.close();
  console.log(`\n${pass} geçti, ${fail} kaldı`); process.exit(fail ? 1 : 0);
});

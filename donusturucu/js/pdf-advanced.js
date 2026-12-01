import { makeZip } from './zip.js';

const $ = (s, r = document) => r.querySelector(s);
const enc = new TextEncoder();
const isPdf = file => file && (file.type === 'application/pdf' || /\.pdf$/i.test(file.name));
const safeStem = name => (name || 'belge').replace(/\.[^.]+$/, '').replace(/[\\/:*?"<>|]+/g, '-').trim() || 'belge';
const escapeXml = text => String(text).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
const xmlPart = text => enc.encode(text);

function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = name;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
}

function setStatus(section, text, error = false) {
  const status = $('.pdf-status', section);
  status.hidden = !text; status.textContent = text || '';
  status.classList.toggle('bad', !!error);
}

export function makeDocx(pages, title) {
  const body = [];
  pages.forEach((page, index) => {
    const lines = String(page || '').replace(/\r/g, '').split('\n');
    for (const line of lines) {
      body.push(line
        ? `<w:p><w:pPr><w:spacing w:after="80"/></w:pPr><w:r><w:t xml:space="preserve">${escapeXml(line)}</w:t></w:r></w:p>`
        : '<w:p/>');
    }
    if (index < pages.length - 1) body.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
  });
  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body.join('')}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  const stylesXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="Arial"/><w:sz w:val="22"/></w:rPr></w:rPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style></w:styles>';
  const contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>';
  const rootRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>';
  const docRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>';
  const coreXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${escapeXml(title)}</dc:title><dc:creator>Kontak Studio</dc:creator></cp:coreProperties>`;
  const files = [
    ['[Content_Types].xml', contentTypes], ['_rels/.rels', rootRels],
    ['word/document.xml', documentXml], ['word/styles.xml', stylesXml],
    ['word/_rels/document.xml.rels', docRels], ['docProps/core.xml', coreXml],
  ].map(([name, text]) => ({ name, data: xmlPart(text) }));
  return makeZip(files).then(blob => new Blob([blob], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }));
}

let tesseractPromise;
async function loadTesseract() {
  if (window.Tesseract?.createWorker) return window.Tesseract;
  if (!tesseractPromise) tesseractPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = new URL('../vendor/tesseract/tesseract.min.js', import.meta.url).href;
    script.onload = () => window.Tesseract?.createWorker ? resolve(window.Tesseract) : reject(new Error('OCR bileşeni yüklenemedi.'));
    script.onerror = () => reject(new Error('OCR bileşeni yüklenemedi. Sayfayı yenileyip tekrar deneyin.'));
    document.head.append(script);
  }).catch(error => { tesseractPromise = null; throw error; });
  return tesseractPromise;
}

async function createTurkishWorker(onProgress) {
  const Tesseract = await loadTesseract();
  return Tesseract.createWorker('tur', 1, {
    workerPath: new URL('../vendor/tesseract/worker.min.js', import.meta.url).href,
    corePath: new URL('../vendor/tesseract-core/', import.meta.url).href,
    langPath: new URL('../vendor/tessdata', import.meta.url).href,
    workerBlobURL: false,
    logger: message => onProgress?.(message),
  });
}

async function renderPage(page) {
  const base = page.getViewport({ scale: 1 });
  const scale = Math.min(2.4, 3200 / Math.max(base.width, base.height), Math.sqrt(10_000_000 / (base.width * base.height)));
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
  const context = canvas.getContext('2d', { alpha: false });
  if (!context) throw new Error('Tarayıcıda sayfa görüntüsü oluşturulamadı.');
  context.fillStyle = '#fff'; context.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvas, canvasContext: context, viewport }).promise;
  return canvas;
}

function textFromContent(content) {
  let text = '', lastY = null, lastEndX = null, lastFontSize = 12;
  for (const item of content.items || []) {
    if (typeof item.str !== 'string') continue;
    const x = Number(item.transform?.[4]), y = Number(item.transform?.[5]);
    const size = Math.hypot(Number(item.transform?.[0]) || 0, Number(item.transform?.[1]) || 0) || lastFontSize;
    if (text && Number.isFinite(y) && Number.isFinite(lastY)) {
      if (Math.abs(y - lastY) > Math.max(size, lastFontSize) * 0.35) {
        if (!text.endsWith('\n')) text += '\n';
      } else if (Number.isFinite(x) && Number.isFinite(lastEndX) && x - lastEndX > size * 0.18 && !/[\s]$/.test(text)) text += ' ';
    }
    text += item.str;
    if (item.hasEOL) text += '\n';
    if (Number.isFinite(y)) lastY = y;
    if (Number.isFinite(x)) lastEndX = x + (Number(item.width) || 0);
    lastFontSize = size;
  }
  return text.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

function bindInput(section, onFile) {
  const drop = $('.pt-drop', section), input = $('input[type=file]', section);
  input.addEventListener('change', () => { const file = input.files?.[0]; input.value = ''; if (file) onFile(file); });
  ['dragenter', 'dragover'].forEach(type => drop.addEventListener(type, event => { event.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(type => drop.addEventListener(type, event => { event.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', event => { const file = [...(event.dataTransfer?.files || [])].find(isPdf); if (file) onFile(file); else setStatus(section, 'PDF dosyası seçin.', true); });
}

function initPdfTextOcr(section, openPdf) {
  let file = null, doc = null, busy = false;
  const info = $('.pdf-fileinfo', section), run = $('[data-act=run]', section), clear = $('[data-act=clear]', section);
  const result = $('.pdf-result', section), output = $('textarea', result), download = $('[data-act=download]', result);
  download.disabled = true;
  const reset = () => {
    try { doc?.destroy(); } catch {}
    doc = null; file = null; busy = false; info.hidden = true; result.hidden = true;
    output.value = ''; run.disabled = true; clear.disabled = true; setStatus(section, '');
  };
  bindInput(section, async selected => {
    reset();
    if (!isPdf(selected)) { setStatus(section, 'PDF dosyası seçin.', true); return; }
    file = selected; setStatus(section, 'PDF açılıyor…'); info.hidden = false; info.textContent = `${file.name} · okunuyor…`;
    try {
      doc = await openPdf(await file.arrayBuffer());
      info.textContent = `${file.name} · ${doc.numPages} sayfa · ${Math.ceil(file.size / 1024)} KB`;
      run.disabled = false; clear.disabled = false; setStatus(section, 'Dosya hazır. İşlem bu tarayıcıda yapılır; PDF sunucuya yüklenmez.');
    } catch (error) { reset(); setStatus(section, error.message || 'PDF açılamadı.', true); }
  });
  clear.addEventListener('click', reset);
  download.addEventListener('click', () => { if (output.value.trim()) saveBlob(new Blob([output.value], { type: 'text/plain;charset=utf-8' }), `${safeStem(file?.name)}-ocr.txt`); });
  run.addEventListener('click', async () => {
    if (!doc || busy) return;
    busy = true; run.disabled = true; clear.disabled = true; result.hidden = true; output.value = '';
    let worker = null;
    const lines = [];
    try {
      worker = await createTurkishWorker(message => {
        if (message.status === 'recognizing text' && Number.isFinite(message.progress)) {
          const pageNo = lines.length + 1;
          setStatus(section, `OCR yapılıyor · sayfa ${pageNo}/${doc.numPages} · %${Math.round(message.progress * 100)}`);
        } else if (message.status) setStatus(section, `OCR hazırlanıyor · ${message.status}`);
      });
      for (let n = 1; n <= doc.numPages; n++) {
        setStatus(section, `OCR yapılıyor · sayfa ${n}/${doc.numPages}`);
        const page = await doc.getPage(n), canvas = await renderPage(page);
        const { data } = await worker.recognize(canvas);
        lines.push((data.text || '').trim()); canvas.width = canvas.height = 0; page.cleanup();
      }
      output.value = lines.join('\n\n'); result.hidden = false; download.disabled = !output.value.trim();
      setStatus(section, output.value.trim() ? `OCR tamamlandı · ${doc.numPages} sayfa. Metni düzenleyebilir veya TXT olarak indirebilirsiniz.` : 'OCR tamamlandı ancak okunabilir metin bulunamadı. Daha net/tarama çözünürlüğü yüksek bir PDF deneyin.', !output.value.trim());
    } catch (error) { setStatus(section, `OCR başarısız: ${error.message || error}`, true); }
    finally { try { await worker?.terminate(); } catch {} busy = false; run.disabled = !doc; clear.disabled = !doc; }
  });
}

function initPdfWord(section, openPdf) {
  let file = null, doc = null, busy = false;
  const info = $('.pdf-fileinfo', section), run = $('[data-act=run]', section), clear = $('[data-act=clear]', section);
  const result = $('.pdf-result', section), download = $('[data-act=download]', result), ocrToggle = $('[data-opt=ocr]', section);
  let wordBlob = null, wordName = '';
  const reset = () => {
    try { doc?.destroy(); } catch {}
    doc = null; file = null; wordBlob = null; wordName = ''; result.hidden = true; info.hidden = true;
    run.disabled = true; clear.disabled = true; setStatus(section, '');
  };
  bindInput(section, async selected => {
    reset();
    if (!isPdf(selected)) { setStatus(section, 'PDF dosyası seçin.', true); return; }
    file = selected; info.hidden = false; info.textContent = `${file.name} · okunuyor…`; setStatus(section, 'PDF açılıyor…');
    try {
      doc = await openPdf(await file.arrayBuffer());
      info.textContent = `${file.name} · ${doc.numPages} sayfa`;
      run.disabled = false; clear.disabled = false; setStatus(section, 'Word belgesi hazırlandığında indirilebilir.');
    } catch (error) { reset(); setStatus(section, error.message || 'PDF açılamadı.', true); }
  });
  clear.addEventListener('click', reset);
  download.addEventListener('click', () => { if (wordBlob) saveBlob(wordBlob, wordName); });
  run.addEventListener('click', async () => {
    if (!doc || busy) return;
    busy = true; run.disabled = true; clear.disabled = true; result.hidden = true; wordBlob = null;
    const pages = []; let worker = null;
    const needsOcr = !!ocrToggle.checked;
    try {
      for (let n = 1; n <= doc.numPages; n++) {
        setStatus(section, `Metin alınıyor · sayfa ${n}/${doc.numPages}`);
        const page = await doc.getPage(n);
        let text = textFromContent(await page.getTextContent());
        if (text.length < 3 && needsOcr) {
          if (!worker) worker = await createTurkishWorker(message => {
            if (message.status === 'recognizing text' && Number.isFinite(message.progress)) setStatus(section, `Taranmış sayfa tanınıyor · ${n}/${doc.numPages} · %${Math.round(message.progress * 100)}`);
          });
          setStatus(section, `Taranmış sayfa OCR ile okunuyor · ${n}/${doc.numPages}`);
          const canvas = await renderPage(page);
          const recognized = await worker.recognize(canvas);
          text = (recognized.data.text || '').trim(); canvas.width = canvas.height = 0;
        }
        pages.push(text); page.cleanup();
      }
      if (!pages.some(text => text.trim())) throw new Error('PDF içinde Word’e aktarılabilecek metin bulunamadı. OCR seçeneğini açıp tekrar deneyin.');
      setStatus(section, 'Word dosyası hazırlanıyor…');
      wordBlob = await makeDocx(pages, safeStem(file.name)); wordName = `${safeStem(file.name)}.docx`;
      result.hidden = false;
      const note = $('.pdf-word-result-note', result); note.textContent = `${doc.numPages} sayfa · Düzenlenebilir metin ve sayfa sırası aktarıldı. Karmaşık sütunlar, tablolar ve özgün sayfa tasarımı tam korunmayabilir.`;
      setStatus(section, `Word belgesi hazır · ${doc.numPages} sayfa. İndirme düğmesine basın.`);
    } catch (error) { setStatus(section, `Word’e dönüştürme başarısız: ${error.message || error}`, true); }
    finally { try { await worker?.terminate(); } catch {} busy = false; run.disabled = !doc; clear.disabled = !doc; }
  });
}

export function initPdfAdvancedTools(openPdf) {
  const ocr = $('.pdf-tool[data-tool="ocr"]'), word = $('.pdf-tool[data-tool="word"]');
  if (ocr) initPdfTextOcr(ocr, openPdf);
  if (word) initPdfWord(word, openPdf);
}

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
  const paragraphs = text => {
    const lines = String(text ?? '').replace(/\r/g, '').split('\n');
    return lines.map(line => line
      ? `<w:p><w:pPr><w:spacing w:after="80"/></w:pPr><w:r><w:t xml:space="preserve">${escapeXml(line)}</w:t></w:r></w:p>`
      : '<w:p/>').join('');
  };
  const tableXml = rows => {
    const safeRows = (rows || []).map(row => Array.isArray(row) ? row : [row]);
    const cols = Math.max(1, ...safeRows.map(row => row.length));
    const grid = Array.from({ length: cols }, () => '<w:gridCol w:w="2400"/>').join('');
    const body = safeRows.map((row, ri) => {
      const cells = Array.from({ length: cols }, (_, ci) => {
        const value = row[ci] ?? '';
        const content = paragraphs(value);
        return `<w:tc><w:tcPr><w:tcW w:w="2400" w:type="dxa"/>${ri === 0 ? '<w:shd w:fill="EAF0F7"/>' : ''}</w:tcPr>${content || '<w:p/>'}</w:tc>`;
      }).join('');
      return `<w:tr>${cells}</w:tr>`;
    }).join('');
    return `<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblBorders><w:top w:val="single" w:sz="4" w:color="B8C4D1"/><w:left w:val="single" w:sz="4" w:color="B8C4D1"/><w:bottom w:val="single" w:sz="4" w:color="B8C4D1"/><w:right w:val="single" w:sz="4" w:color="B8C4D1"/><w:insideH w:val="single" w:sz="4" w:color="D7DEE7"/><w:insideV w:val="single" w:sz="4" w:color="D7DEE7"/></w:tblBorders></w:tblPr><w:tblGrid>${grid}</w:tblGrid>${body}</w:tbl>`;
  };
  const body = [];
  pages.forEach((page, index) => {
    // The page parser returns structured {blocks, plainText}; also accept legacy strings.
    if (page && typeof page === 'object' && Array.isArray(page.blocks)) {
      for (const block of page.blocks) {
        if (block?.type === 'table') body.push(tableXml(block.rows));
        else if (block?.type === 'text') body.push(paragraphs(block.text));
      }
    } else {
      body.push(paragraphs(typeof page === 'string' ? page : page?.plainText || ''));
    }
    if (index < pages.length - 1) body.push('<w:p><w:r><w:br w:type="page"/></w:r></w:p>');
  });
  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body.join('')}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  const stylesXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="Arial"/><w:sz w:val="22"/></w:rPr></w:rPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style></w:styles>';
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
  const rawItems = [];
  for (const item of content.items || []) {
    if (typeof item.str !== 'string') continue;
    const str = item.str.replace(/\u00A0/g, ' ');
    if (!str.trim()) continue;
    const x = Number(item.transform?.[4]);
    const y = Number(item.transform?.[5]);
    const size = Math.hypot(Number(item.transform?.[0]) || 0, Number(item.transform?.[1]) || 0) || 12;
    const width = Number(item.width) || (str.length * size * 0.45);
    rawItems.push({ str, x: Number.isFinite(x) ? x : 0, y: Number.isFinite(y) ? y : 0, width, size, hasEOL: !!item.hasEOL });
  }
  if (!rawItems.length) return '';

  // Görsel okuma sırasına göre sırala: yukarıdan aşağı (büyük Y önce), sonra soldan sağa (küçük X önce)
  rawItems.sort((a, b) => b.y - a.y || a.x - b.x);

  const lines = [];
  for (const it of rawItems) {
    const tol = Math.max(3.5, it.size * 0.42);
    let line = lines.find(l => Math.abs(l.y - it.y) <= tol);
    if (!line) {
      line = { y: it.y, size: it.size, items: [] };
      lines.push(line);
    } else {
      line.size = Math.max(line.size, it.size);
    }
    line.items.push(it);
  }

  lines.sort((a, b) => b.y - a.y);

  const outLines = [];
  let prevLineY = null;
  let prevLineSize = 12;

  for (const line of lines) {
    line.items.sort((a, b) => a.x - b.x);
    if (prevLineY !== null) {
      const gap = prevLineY - line.y;
      if (gap > Math.max(line.size, prevLineSize) * 1.75) {
        outLines.push('');
      }
    }

    let lineText = '';
    let lastEndX = null;
    for (const it of line.items) {
      const s = it.str.trim();
      if (!s) continue;
      if (lineText && lastEndX !== null) {
        const dx = it.x - lastEndX;
        if (dx > it.size * 1.6) {
          lineText += '\t';
        } else if (dx > it.size * 0.16 && !/[\s(-]$/.test(lineText) && !/^[,.;:!?%)\]]/.test(s)) {
          lineText += ' ';
        }
      }
      lineText += s;
      lastEndX = it.x + it.width;
    }

    if (lineText) {
      outLines.push(lineText);
      prevLineY = line.y;
      prevLineSize = line.size;
    }
  }

  return outLines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

function bindInput(section, onFile) {
  const drop = $('.pt-drop', section), input = $('input[type=file]', section);
  input.addEventListener('change', () => { const file = input.files?.[0]; input.value = ''; if (file) onFile(file); });
  ['dragenter', 'dragover'].forEach(type => drop.addEventListener(type, event => { event.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(type => drop.addEventListener(type, event => { event.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', event => { event.stopPropagation(); const file = [...(event.dataTransfer?.files || [])].find(isPdf); if (file) onFile(file); else setStatus(section, 'PDF dosyası seçin.', true); });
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

function looksGarbledTurkish(text) {
  const s = String(text || '').trim();
  if (!s) return true;
  // Common mojibake / broken encoding markers or replacement chars
  if (/\uFFFD|[\u0080-\u009F]|Ã.|Ä.|Å.|Ð.|Þ.|þ.|ý|ð|þ/.test(s)) {
    // Be careful: 'ğ','ü','ş','ı','ö','ç' are valid Turkish, whereas 'Ã','Ä','Å' pairs and U+FFFD are mojibake
    if (/\uFFFD|Ã[\u0080-\u00BF]|Ä[\u0080-\u00BF]|Å[\u0080-\u00BF]/.test(s)) return true;
  }
  const tokens = s.split(/\s+/).filter(Boolean);
  if (!tokens.length) return true;
  let weirdTokens = 0;
  for (const tok of tokens) {
    const clean = tok.replace(/[^\p{L}\p{N}]/gu, '');
    if (!clean) continue;
    // Long unbroken runs without vowels or with mixed unusual symbols/diacritics
    const hasVowel = /[aeıioöuüAEIİOÖUÜ]/u.test(clean);
    if (clean.length >= 6 && !hasVowel) weirdTokens++;
    if (/[^a-zA-ZçğıöşüÇĞİÖŞÜ0-9.,:;!?()/%\-+@&*'"’“”–—]/u.test(tok)) weirdTokens++;
  }
  return (weirdTokens / tokens.length) > 0.22;
}

function textQualityScore(text) {
  const value = String(text || '').trim();
  if (!value) return 0;
  const chars = [...value].filter(char => !/\s/u.test(char));
  if (!chars.length) return 0;
  const readable = chars.filter(char => /[\p{L}\p{N}.,;:!?()[\]{}%/$€£₺+\-'"“”‘’…–—]/u.test(char)).length;
  let score = 100 * readable / chars.length;
  if (looksGarbledTurkish(value)) score -= 35;
  if (/\uFFFD|[\u0080-\u009F]/u.test(value)) score -= 30;
  return Math.max(0, Math.min(100, score));
}

function getOcrConfidence(data) {
  const pageConfidence = data?.confidence == null ? NaN : Number(data.confidence);
  if (Number.isFinite(pageConfidence)) return Math.max(0, Math.min(100, pageConfidence));
  const wordScores = (data?.words || []).filter(word => word.confidence != null).map(word => Number(word.confidence)).filter(Number.isFinite);
  return wordScores.length ? wordScores.reduce((sum, value) => sum + value, 0) / wordScores.length : null;
}

function lexicalSimilarity(a, b) {
  const words = value => new Set(String(value || '').toLocaleLowerCase('tr').match(/[\p{L}\p{N}]+/gu) || []);
  const left = words(a), right = words(b);
  if (!left.size || !right.size) return 0;
  let common = 0;
  for (const word of left) if (right.has(word)) common++;
  return Math.min(common / left.size, common / right.size);
}

export function shouldReplaceWithOcr(sourceText, ocrData, { force = false } = {}) {
  const source = String(sourceText || '').trim();
  const ocr = String(ocrData?.text || '').trim();
  if (!ocr) return false;

  const sourceAlpha = (source.match(/[\p{L}\p{N}]/gu) || []).length;
  const ocrAlpha = (ocr.match(/[\p{L}\p{N}]/gu) || []).length;
  const sourceGarbled = looksGarbledTurkish(source);
  const ocrGarbled = looksGarbledTurkish(ocr);
  const sourceQuality = textQualityScore(source);
  const ocrQuality = textQualityScore(ocr);
  const confidence = getOcrConfidence(ocrData);

  // OCR confidence is a quality gate, never a proxy for text length.
  if (confidence !== null && confidence < (force ? 45 : 35)) return false;
  if (ocrAlpha < 3 || ocrGarbled || ocrQuality < 45) return false;

  // If both versions substantially agree and the PDF text is readable, keep
  // the native text: it is usually more exact than a second OCR pass.
  if (!sourceGarbled && sourceQuality >= 65 && lexicalSimilarity(source, ocr) >= 0.78) return false;

  if (force) return ocrQuality >= Math.max(50, sourceQuality - 8);
  if (sourceGarbled) return !ocrGarbled && ocrQuality >= sourceQuality + 5;
  if (sourceAlpha < 25) return ocrAlpha >= sourceAlpha + 3 && ocrQuality >= 55;
  return false;
}

function isStructuredTableContent(rows) {
  if (!Array.isArray(rows) || rows.length < 2) return false;
  const populated = rows.map(row => row.filter(cell => String(cell || '').trim()));
  const multiCellRows = populated.filter(row => row.length >= 2);
  if (multiCellRows.length < 2) return false;

  const countFrequency = new Map();
  for (const row of multiCellRows) countFrequency.set(row.length, (countFrequency.get(row.length) || 0) + 1);
  const [commonCount, commonRows] = [...countFrequency.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0];
  if (commonRows < 2 || commonRows / multiCellRows.length < 0.75) return false;

  const cells = multiCellRows.filter(row => row.length === commonCount).flat();
  if (!cells.length) return false;
  const numericCount = cells.filter(cell => /\d/.test(String(cell))).length;
  const compactCount = cells.filter(cell => {
    const value = String(cell).trim();
    return value.length <= 32 && value.split(/\s+/).filter(Boolean).length <= 4;
  }).length;
  const sentenceCount = cells.filter(cell => /[.!?]$/.test(String(cell).trim())).length;

  // Paragraph columns often have stable X positions too. Require additional
  // table signals: repeated short values or numeric/date-like data, and reject
  // rows that read like complete sentences.
  return numericCount / cells.length >= 0.18
    || (compactCount / cells.length >= 0.75 && sentenceCount / cells.length <= 0.2);
}

function hasStableTableColumns(rows, activeCols) {
  let total = 0, stable = 0;
  const median = values => {
    const sorted = [...values].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  };
  for (const col of activeCols) {
    const observations = rows.map(row => row.columnRuns[col]?.[0]).filter(Boolean);
    if (observations.length < 2) continue;
    const starts = observations.map(run => run.x);
    const ends = observations.map(run => run.x + run.width);
    const startCenter = median(starts), endCenter = median(ends);
    for (const run of observations) {
      total++;
      const tolerance = Math.max(8, run.size * 0.8);
      if (Math.abs(run.x - startCenter) <= tolerance || Math.abs((run.x + run.width) - endCenter) <= tolerance) stable++;
    }
  }
  return total > 0 && stable / total >= 0.72;
}

export function buildWordPageBlocks(content) {
  const rawItems = [];
  for (const item of content.items || []) {
    if (typeof item.str !== 'string') continue;
    const str = item.str.replace(/\u00A0/g, ' ').trim();
    if (!str) continue;
    const x = Number(item.transform?.[4]);
    const y = Number(item.transform?.[5]);
    const size = Math.hypot(Number(item.transform?.[0]) || 0, Number(item.transform?.[1]) || 0) || 11;
    const width = Number(item.width) || (str.length * size * 0.45);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    rawItems.push({ str, x, y, width, size });
  }
  if (!rawItems.length) return { blocks: [], plainText: '' };

  rawItems.sort((a, b) => b.y - a.y || a.x - b.x);

  const lines = [];
  for (const it of rawItems) {
    const tol = Math.max(3.5, it.size * 0.42);
    let line = lines.find(l => Math.abs(l.y - it.y) <= tol);
    if (!line) {
      line = { y: it.y, size: it.size, items: [] };
      lines.push(line);
    } else {
      line.size = Math.max(line.size, it.size);
    }
    line.items.push(it);
  }
  lines.sort((a, b) => b.y - a.y);

  // Merge horizontally adjacent runs inside each line so words stay intact
  const mergedLines = [];
  const allStartsX = [];
  for (const line of lines) {
    line.items.sort((a, b) => a.x - b.x);
    const runs = [];
    for (const it of line.items) {
      const prev = runs[runs.length - 1];
      if (prev) {
        const gap = it.x - (prev.x + prev.width);
        if (gap <= Math.max(2.5, it.size * 0.16)) {
          prev.str += it.str;
          prev.width = Math.max(prev.x + prev.width, it.x + it.width) - prev.x;
          prev.size = Math.max(prev.size, it.size);
          continue;
        }
        if (gap <= Math.max(11, it.size * 0.95)) {
          prev.str += (/[\s(-]$/.test(prev.str) || /^[,.;:!?%)\]]/.test(it.str)) ? it.str : (' ' + it.str);
          prev.width = Math.max(prev.x + prev.width, it.x + it.width) - prev.x;
          prev.size = Math.max(prev.size, it.size);
          continue;
        }
      }
      runs.push({ str: it.str, x: it.x, y: line.y, width: it.width, size: it.size });
    }
    for (const r of runs) allStartsX.push(r.x);
    mergedLines.push({ y: line.y, size: line.size, runs });
  }

  // Cluster column anchor X positions (tolerance ~22pt so columns with 2-3+ columns separate cleanly)
  allStartsX.sort((a, b) => a - b);
  const colAnchors = [];
  for (const x of allStartsX) {
    if (!colAnchors.length || (x - colAnchors[colAnchors.length - 1]) > 22) {
      colAnchors.push(x);
    } else {
      // Refine anchor toward running average
      const lastIdx = colAnchors.length - 1;
      colAnchors[lastIdx] = (colAnchors[lastIdx] + x) / 2;
    }
  }

  // Assign each run to nearest column anchor
  const structuredRows = mergedLines.map(ml => {
    const cells = new Array(colAnchors.length).fill('');
    const columnRuns = Array.from({ length: colAnchors.length }, () => []);
    for (const r of ml.runs) {
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let i = 0; i < colAnchors.length; i++) {
        // Prefer anchor at or before r.x with slight bias toward left start
        const d = Math.abs(r.x - colAnchors[i]) + (r.x < colAnchors[i] - 6 ? 12 : 0);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
      cells[bestIdx] = cells[bestIdx] ? `${cells[bestIdx]} ${r.str}` : r.str;
      columnRuns[bestIdx].push(r);
    }
    const nonEmptyCount = cells.filter(c => c.trim().length > 0).length;
    return { y: ml.y, size: ml.size, cells, columnRuns, runs: ml.runs, nonEmptyCount };
  });

  // Group consecutive multi-column rows (>= 2 populated cells when >= 2 columns exist) into table blocks
  const blocks = [];
  const plainParts = [];
  let pendingTableRows = [];
  let prevY = null;
  let prevSize = 11;

  const flushTable = () => {
    if (!pendingTableRows.length) return;
    // Trim completely empty columns across this table block
    const colCount = Math.max(...pendingTableRows.map(r => r.cells.length));
    const activeCols = [];
    for (let c = 0; c < colCount; c++) {
      if (pendingTableRows.some(r => String(r.cells[c] || '').trim())) activeCols.push(c);
    }
    const trimmedRows = pendingTableRows.map(row => activeCols.map(c => String(row.cells[c] || '').trim()));
    const confirmedTable = activeCols.length >= 2
      && pendingTableRows.length >= 2
      && hasStableTableColumns(pendingTableRows, activeCols)
      && isStructuredTableContent(trimmedRows);
    if (confirmedTable) {
      blocks.push({ type: 'table', rows: trimmedRows });
      for (const tr of trimmedRows) plainParts.push(tr.join(' | '));
    } else {
      for (const row of pendingTableRows) {
        const line = row.runs.map(run => run.str.trim()).filter(Boolean).join(' ').trim();
        if (line) {
          blocks.push({ type: 'text', text: line });
          plainParts.push(line);
        }
      }
    }
    pendingTableRows = [];
  };

  for (const sr of structuredRows) {
    const canBeTableRow = colAnchors.length >= 2 && sr.nonEmptyCount >= 2;
    if (canBeTableRow) {
      if (prevY !== null && (prevY - sr.y) > Math.max(sr.size, prevSize) * 3.2 && pendingTableRows.length >= 2) {
        flushTable();
      }
      pendingTableRows.push(sr);
      prevY = sr.y;
      prevSize = sr.size;
    } else {
      flushTable();
      let line = sr.cells.map(c => c.trim()).filter(Boolean).join('  ').trim();
      if (prevY !== null && (prevY - sr.y) > Math.max(sr.size, prevSize) * 1.8) {
        blocks.push({ type: 'text', text: '' });
        plainParts.push('');
      }
      if (line) {
        blocks.push({ type: 'text', text: line });
        plainParts.push(line);
      }
      prevY = sr.y;
      prevSize = sr.size;
    }
  }
  flushTable();

  return {
    blocks,
    plainText: plainParts.join('\n').replace(/\n{3,}/g, '\n\n').trim(),
  };
}

function initPdfWord(section, openPdf) {
  let file = null, doc = null, busy = false;
  const info = $('.pdf-fileinfo', section), run = $('[data-act=run]', section), clear = $('[data-act=clear]', section);
  const result = $('.pdf-result', section), download = $('[data-act=download]', result), ocrToggle = $('[data-opt=ocr]', section), forceOcrToggle = $('[data-opt=force-ocr]', section);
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
    const needsOcr = ocrToggle ? !!ocrToggle.checked : true;
    const forceOcr = !!forceOcrToggle?.checked;
    let ocrUsedCount = 0;
    let tableCount = 0;
    try {
      for (let n = 1; n <= doc.numPages; n++) {
        setStatus(section, `Metin ve sütunlar analiz ediliyor · sayfa ${n}/${doc.numPages}`);
        const page = await doc.getPage(n);
        const content = await page.getTextContent();
        const built = buildWordPageBlocks(content);
        let pageEntry = { blocks: built.blocks, plainText: built.plainText };
        const alphaCount = (built.plainText.match(/[\p{L}\p{N}]/gu) || []).length;
        const garbled = looksGarbledTurkish(built.plainText);

        if ((forceOcr || alphaCount < 25 || (garbled && needsOcr)) && (needsOcr || forceOcr)) {
          if (!worker) worker = await createTurkishWorker(message => {
            if (message.status === 'recognizing text' && Number.isFinite(message.progress)) setStatus(section, `Türkçe OCR ile tanınıyor · ${n}/${doc.numPages} · %${Math.round(message.progress * 100)}`);
          });
          setStatus(section, `Türkçe OCR ile okunuyor · ${n}/${doc.numPages}`);
          const canvas = await renderPage(page);
          const recognized = await worker.recognize(canvas);
          const ocrText = (recognized.data.text || '').trim();
          const ocrRows = rowsFromOcrText(ocrText);
          const multiColRows = ocrRows.filter(r => r.length >= 2);
          if (ocrText && shouldReplaceWithOcr(built.plainText, recognized.data, { force: forceOcr })) {
            if (multiColRows.length >= 2 && isStructuredTableContent(multiColRows)) {
              const ocrBlocks = [];
              let tRows = [];
              const flushOcr = () => {
                if (tRows.length >= 2) ocrBlocks.push({ type: 'table', rows: tRows });
                else for (const r of tRows) ocrBlocks.push({ type: 'text', text: r.join('  ') });
                tRows = [];
              };
              for (const r of ocrRows) {
                if (r.length >= 2) tRows.push(r);
                else { flushOcr(); ocrBlocks.push({ type: 'text', text: r[0] }); }
              }
              flushOcr();
              pageEntry = { blocks: ocrBlocks, plainText: ocrText };
            } else {
              pageEntry = { blocks: [{ type: 'text', text: ocrText }], plainText: ocrText };
            }
            ocrUsedCount++;
          }
          canvas.width = canvas.height = 0;
        }

        tableCount += (pageEntry.blocks || []).filter(b => b.type === 'table').length;
        pages.push(pageEntry);
        page.cleanup();
      }
      if (!pages.some(p => String(p?.plainText || '').trim())) {
        throw new Error('PDF içinde Word’e aktarılabilecek metin bulunamadı. OCR seçeneğini açıp tekrar deneyin.');
      }
      setStatus(section, 'Tablolu Word dosyası hazırlanıyor…');
      wordBlob = await makeDocx(pages, safeStem(file.name));
      wordName = `${safeStem(file.name)}.docx`;
      result.hidden = false;
      const note = $('.pdf-word-result-note', result);
      const extras = [];
      if (tableCount > 0) extras.push(`${tableCount} tablo/sütun bloğu eklendi`);
      if (ocrUsedCount > 0) extras.push(`${ocrUsedCount} sayfa Türkçe OCR ile düzeltildi`);
      const extraText = extras.length ? ` (${extras.join(' · ')})` : '';
      note.textContent = `${doc.numPages} sayfa · Satır/sütun çizgileri ve düzenlenebilir Türkçe metin aktarıldı${extraText}.`;
      setStatus(section, `Word belgesi hazır · ${doc.numPages} sayfa. İndirme düğmesine basın.`);
    } catch (error) { setStatus(section, `Word’e dönüştürme başarısız: ${error.message || error}`, true); }
    finally { try { await worker?.terminate(); } catch {} busy = false; run.disabled = !doc; clear.disabled = !doc; }
  });
}

function colLetter(colIndex) {
  let letter = '';
  let n = colIndex + 1;
  while (n > 0) {
    const rem = (n - 1) % 26;
    letter = String.fromCharCode(65 + rem) + letter;
    n = Math.floor((n - 1) / 26);
  }
  return letter;
}

export function rowsFromContent(content, { includePositions = false } = {}) {
  const items = [];
  for (const item of content.items || []) {
    if (typeof item.str !== 'string' || !item.str.trim()) continue;
    const x = Number(item.transform?.[4]);
    const y = Number(item.transform?.[5]);
    const size = Math.hypot(Number(item.transform?.[0]) || 0, Number(item.transform?.[1]) || 0) || 11;
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    items.push({ str: item.str.trim(), x, y, w: Number(item.width) || 0, size });
  }
  if (!items.length) return [];

  // Build visual rows first; X is used to order the text, not to define fixed columns.
  items.sort((a, b) => b.y - a.y || a.x - b.x);
  const lines = [];
  for (const it of items) {
    const tol = Math.max(4, it.size * 0.45);
    let line = lines.find(l => Math.abs(l.y - it.y) <= tol);
    if (!line) {
      line = { y: it.y, size: it.size, cells: [] };
      lines.push(line);
    }
    line.size = Math.max(line.size, it.size);
    line.cells.push(it);
  }
  lines.sort((a, b) => b.y - a.y);

  for (const line of lines) {
    line.cells.sort((a, b) => a.x - b.x);
    const merged = [];
    for (const c of line.cells) {
      const prev = merged[merged.length - 1];
      if (prev && (c.x - (prev.x + prev.w)) < Math.max(8, c.size * 0.8)) {
        prev.str += ' ' + c.str;
        prev.w = Math.max(prev.x + prev.w, c.x + c.w) - prev.x;
        prev.size = Math.max(prev.size, c.size);
      } else {
        merged.push({ ...c });
      }
    }
    line.cells = merged;
  }

  // Treat vertically adjacent rows as local groups so separate tables may have
  // different column counts. A repeated cell count is a stronger signal than X.
  const groups = [];
  let group = [];
  for (const line of lines) {
    const prev = group[group.length - 1];
    if (prev && (prev.y - line.y) > Math.max(prev.size, line.size) * 3.2) {
      groups.push(group);
      group = [];
    }
    group.push(line);
  }
  if (group.length) groups.push(group);

  const median = values => {
    const sorted = [...values].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  };

  const positionedRows = groups.flatMap(rows => {
    const counts = new Map();
    for (const line of rows) {
      if (line.cells.length >= 2) counts.set(line.cells.length, (counts.get(line.cells.length) || 0) + 1);
    }
    const rankedCounts = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
    const columnCount = rows.length >= 2 && rankedCounts.length ? rankedCounts[0][0] : 0;
    const referenceRows = columnCount ? rows.filter(line => line.cells.length === columnCount) : [];
    const anchors = columnCount
      ? Array.from({ length: columnCount }, (_, col) => {
          const positions = referenceRows.map(line => line.cells[col].x);
          return positions.length ? median(positions) : null;
        })
      : [];

    const placeIncompleteRow = cells => {
      const result = new Array(columnCount).fill('');
      if (!cells.length) return result;
      if (cells.length === columnCount || anchors.some(x => x === null)) {
        cells.forEach((cell, i) => { result[i] = cell.str; });
        return result;
      }

      // Monotonic nearest-anchor assignment keeps left-to-right order and allows
      // empty cells, without allowing a wide value to shift later columns.
      let lastColumn = -1;
      for (let i = 0; i < cells.length; i++) {
        const remaining = cells.length - i - 1;
        const minColumn = lastColumn + 1;
        const maxColumn = columnCount - 1 - remaining;
        let bestColumn = minColumn;
        let bestDistance = Infinity;
        for (let col = minColumn; col <= maxColumn; col++) {
          const distance = Math.abs(cells[i].x - anchors[col]);
          if (distance < bestDistance) { bestDistance = distance; bestColumn = col; }
        }
        result[bestColumn] = result[bestColumn] ? `${result[bestColumn]} ${cells[i].str}` : cells[i].str;
        lastColumn = bestColumn;
      }
      return result;
    };

    return rows.map(line => {
      let cells;
      if (!columnCount) cells = line.cells.map(c => c.str);
      else if (line.cells.length <= columnCount) cells = placeIncompleteRow(line.cells);
      else {
        // Rare over-segmented rows: retain reading order and fold extra fragments
        // into the closest reference column instead of inventing new columns.
        const result = new Array(columnCount).fill('');
        for (const cell of line.cells) {
          let best = 0, distance = Infinity;
          for (let col = 0; col < columnCount; col++) {
            const d = anchors[col] === null ? col : Math.abs(cell.x - anchors[col]);
            if (d < distance) { best = col; distance = d; }
          }
          result[best] = result[best] ? `${result[best]} ${cell.str}` : cell.str;
        }
        cells = result;
      }
      return { y: line.y, size: line.size, cells };
    });
  });
  return includePositions ? positionedRows : positionedRows.map(row => row.cells);
}

function rowsFromOcrText(text) {
  return String(text || '')
    .replace(/\r/g, '')
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean)
    .map(line => {
      const cols = line.split(/\s{2,}|\t+|\s*\|\s*/).map(s => s.trim()).filter(Boolean);
      return cols.length > 1 ? cols : [line];
    });
}

export async function pageHasRasterImages(page, pdfjs) {
  const imageOps = new Set(Object.entries(pdfjs?.OPS || {})
    .filter(([name]) => /^paint(?:Inline)?Image/i.test(name))
    .map(([, code]) => code));
  if (!imageOps.size) return false;
  const operators = await page.getOperatorList();
  return (operators.fnArray || []).some(code => imageOps.has(code));
}

const comparableText = cells => String(Array.isArray(cells) ? cells.join(' ') : cells || '')
  .toLocaleLowerCase('tr')
  .replace(/[^\p{L}\p{N}]+/gu, ' ')
  .trim();

function textLooksSame(a, b) {
  const left = comparableText(a), right = comparableText(b);
  if (!left || !right) return false;
  if (left === right) return true;
  const aWords = new Set(left.split(/\s+/).filter(Boolean));
  const bWords = new Set(right.split(/\s+/).filter(Boolean));
  let common = 0;
  for (const word of aWords) if (bWords.has(word)) common++;
  return common > 0 && common / Math.min(aWords.size, bWords.size) >= 0.7 && common / Math.max(aWords.size, bWords.size) >= 0.55;
}

function ocrLineCells(line) {
  const words = (line.words || [])
    .filter(word => String(word.text || '').trim())
    .sort((a, b) => (a.bbox?.x0 ?? 0) - (b.bbox?.x0 ?? 0));
  if (!words.length) return rowsFromOcrText(line.text || '');
  const cells = [];
  let previous = null;
  for (const word of words) {
    const text = String(word.text).trim();
    const x0 = Number(word.bbox?.x0);
    const x1 = Number(word.bbox?.x1);
    const y0 = Number(word.bbox?.y0);
    const y1 = Number(word.bbox?.y1);
    if (previous && Number.isFinite(x0) && Number.isFinite(previous.x1)) {
      const gap = x0 - previous.x1;
      const height = Math.max(1, Number.isFinite(y0) && Number.isFinite(y1) ? y1 - y0 : previous.height);
      if (gap > Math.max(14, height * 1.25)) cells.push(text);
      else cells[cells.length - 1] += ` ${text}`;
    } else if (cells.length) {
      cells[cells.length - 1] += ` ${text}`;
    } else cells.push(text);
    previous = { x1, height: Number.isFinite(y0) && Number.isFinite(y1) ? y1 - y0 : 10 };
  }
  return [cells];
}

export function mergeOcrRows(nativeRows, ocrData, page, canvas) {
  const text = String(ocrData?.text || '').trim();
  if (!text) return nativeRows.map(row => row.cells);
  const viewport = page.getViewport({ scale: 1 });
  const scale = canvas?.width && viewport.width ? canvas.width / viewport.width : 1;
  const entries = nativeRows.map((row, index) => ({
    y: viewport.convertToViewportPoint(0, row.y)[1] * scale,
    cells: row.cells,
    native: true,
    index,
  }));
  const ocrLines = (ocrData.lines || []).filter(line => String(line.text || '').trim() && line.bbox);

  if (!ocrLines.length) {
    // Older Tesseract builds may not expose line boxes; keep any OCR text that
    // is not already represented in the native text layer.
    const extras = rowsFromOcrText(text).filter(ocrRow => !nativeRows.some(row => textLooksSame(row.cells, ocrRow)));
    return [...nativeRows.map(row => row.cells), ...extras];
  }

  for (const line of ocrLines) {
    const lineText = String(line.text || '').trim();
    const lineY = (Number(line.bbox.y0) + Number(line.bbox.y1)) / 2;
    if (!Number.isFinite(lineY)) continue;
    const sameLine = entries.filter(entry => entry.native)
      .map(entry => ({ entry, distance: Math.abs(entry.y - lineY) }))
      .sort((a, b) => a.distance - b.distance)[0];
    if (sameLine) {
      const native = sameLine.entry;
      const nativeHeight = Math.max(8, Number(nativeRows[native.index].size || 11) * scale * 1.5);
      const ocrHeight = Math.max(1, Number(line.bbox.y1) - Number(line.bbox.y0));
      if (sameLine.distance <= Math.max(nativeHeight, ocrHeight * 1.5) && textLooksSame(native.cells, lineText)) continue;
    }
    const cells = ocrLineCells(line);
    for (const row of cells) {
      if (row.some(cell => String(cell).trim())) entries.push({ y: lineY, cells: row, native: false });
    }
  }

  return entries.sort((a, b) => a.y - b.y || Number(b.native) - Number(a.native)).map(entry => entry.cells);
}

export function makeXlsx(sheets, title) {
  const validSheets = sheets.length ? sheets : [{ name: 'Sayfa 1', rows: [['Veri bulunamadı']] }];
  const sheetXmlFiles = [];
  const workbookSheets = [];
  const workbookRels = [];
  const contentTypeOverrides = [
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>',
    '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>',
    '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-officedocument.package.core-properties+xml"/>'
  ];

  validSheets.forEach((sheet, idx) => {
    const sheetNo = idx + 1;
    const safeName = escapeXml(String(sheet.name || `Sayfa ${sheetNo}`).replace(/[\\/?*\[\]:]/g, '-').slice(0, 31) || `Sayfa ${sheetNo}`);
    workbookSheets.push(`<sheet name="${safeName}" sheetId="${sheetNo}" r:id="rId${sheetNo}"/>`);
    workbookRels.push(`<Relationship Id="rId${sheetNo}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${sheetNo}.xml"/>`);
    contentTypeOverrides.push(`<Override PartName="/xl/worksheets/sheet${sheetNo}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`);

    const rowsXml = (sheet.rows || []).map((row, rIdx) => {
      const rNum = rIdx + 1;
      const isHeader = rIdx === 0 && (sheet.rows.length > 1);
      const cellsXml = row.map((val, cIdx) => {
        const ref = `${colLetter(cIdx)}${rNum}`;
        const raw = String(val ?? '').trim();
        if (!raw) return '';
        // Keep identifiers/leading-zero values as text. Normalize Turkish grouped decimals
        // (1.234,56) without corrupting ordinary decimal points (1.25).
        let normalizedNum = raw;
        if (/^-?\d{1,3}(\.\d{3})+,\d+$/.test(raw)) normalizedNum = raw.replace(/\./g, '').replace(',', '.');
        else if (/^-?\d+,\d+$/.test(raw)) normalizedNum = raw.replace(',', '.');
        if (/^-?\d+(\.\d+)?$/.test(normalizedNum) && !/^0\d+/.test(raw) && raw.length <= 15) {
          return `<c r="${ref}"${isHeader ? ' s="1"' : ''}><v>${normalizedNum}</v></c>`;
        }
        return `<c r="${ref}" t="inlineStr"${isHeader ? ' s="1"' : ''}><is><t xml:space="preserve">${escapeXml(raw)}</t></is></c>`;
      }).filter(Boolean).join('');
      return `<row r="${rNum}">${cellsXml}</row>`;
    }).join('');

    const wsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rowsXml}</sheetData></worksheet>`;
    sheetXmlFiles.push([`xl/worksheets/sheet${sheetNo}.xml`, wsXml]);
  });

  const stylesRelId = `rId${validSheets.length + 1}`;
  workbookRels.push(`<Relationship Id="${stylesRelId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`);

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${workbookSheets.join('')}</sheets></workbook>`;
  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${workbookRels.join('')}</Relationships>`;
  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs></styleSheet>`;
  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${contentTypeOverrides.join('')}</Types>`;
  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`;
  const coreXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${escapeXml(title)}</dc:title><dc:creator>Kontak Studio</dc:creator></cp:coreProperties>`;

  const files = [
    ['[Content_Types].xml', contentTypesXml],
    ['_rels/.rels', rootRelsXml],
    ['xl/workbook.xml', workbookXml],
    ['xl/_rels/workbook.xml.rels', workbookRelsXml],
    ['xl/styles.xml', stylesXml],
    ['docProps/core.xml', coreXml],
    ...sheetXmlFiles,
  ].map(([name, text]) => ({ name, data: xmlPart(text) }));

  return makeZip(files).then(blob => new Blob([blob], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
}

function initPdfExcel(section, openPdf, loadPdfJs) {
  let file = null, doc = null, busy = false;
  const info = $('.pdf-fileinfo', section), run = $('[data-act=run]', section), clear = $('[data-act=clear]', section);
  const result = $('.pdf-result', section), download = $('[data-act=download]', result);
  const ocrToggle = $('[data-opt=ocr]', section), splitPagesToggle = $('[data-opt=split-sheets]', section);
  let xlsxBlob = null, xlsxName = '';

  const reset = () => {
    try { doc?.destroy(); } catch {}
    doc = null; file = null; xlsxBlob = null; xlsxName = ''; result.hidden = true; info.hidden = true;
    run.disabled = true; clear.disabled = true; setStatus(section, '');
  };

  bindInput(section, async selected => {
    reset();
    if (!isPdf(selected)) { setStatus(section, 'PDF dosyası seçin.', true); return; }
    file = selected; info.hidden = false; info.textContent = `${file.name} · okunuyor…`; setStatus(section, 'PDF açılıyor…');
    try {
      doc = await openPdf(await file.arrayBuffer());
      info.textContent = `${file.name} · ${doc.numPages} sayfa`;
      run.disabled = false; clear.disabled = false; setStatus(section, 'Excel çalışma kitabı hazırlandığında indirilebilir.');
    } catch (error) { reset(); setStatus(section, error.message || 'PDF açılamadı.', true); }
  });

  clear.addEventListener('click', reset);
  download.addEventListener('click', () => { if (xlsxBlob) saveBlob(xlsxBlob, xlsxName); });

  run.addEventListener('click', async () => {
    if (!doc || busy) return;
    busy = true; run.disabled = true; clear.disabled = true; result.hidden = true; xlsxBlob = null;
    const perPageSheets = [];
    const combinedRows = [];
    let worker = null;
    let pdfjsModule = null;
    let ocrPageCount = 0;
    const needsOcr = !!ocrToggle?.checked;
    const separateSheets = !!splitPagesToggle?.checked;

    try {
      for (let n = 1; n <= doc.numPages; n++) {
        setStatus(section, `Tablo ve satırlar çözümleniyor · sayfa ${n}/${doc.numPages}`);
        const page = await doc.getPage(n);
        const nativeRows = rowsFromContent(await page.getTextContent(), { includePositions: true });
        let rows = nativeRows.map(row => row.cells);
        let containsImages = false;
        if (needsOcr) {
          if (!pdfjsModule) pdfjsModule = await loadPdfJs();
          try { containsImages = await pageHasRasterImages(page, pdfjsModule); }
          catch { containsImages = true; }
        }
        if (needsOcr && (containsImages || !rows.length)) {
          if (!worker) worker = await createTurkishWorker(message => {
            if (message.status === 'recognizing text' && Number.isFinite(message.progress)) {
              setStatus(section, `Taranmış sayfa tanınıyor · ${n}/${doc.numPages} · %${Math.round(message.progress * 100)}`);
            }
          });
          setStatus(section, `${containsImages ? 'Görüntülü sayfa OCR ile tamamlanıyor' : 'Taranmış sayfa OCR ile okunuyor'} · ${n}/${doc.numPages}`);
          const canvas = await renderPage(page);
          const recognized = await worker.recognize(canvas);
          rows = mergeOcrRows(nativeRows, recognized.data, page, canvas);
          ocrPageCount++;
          canvas.width = canvas.height = 0;
        }
        if (rows.length) {
          perPageSheets.push({ name: `Sayfa ${n}`, rows });
          if (combinedRows.length) combinedRows.push([]);
          combinedRows.push(...rows);
        }
        page.cleanup();
      }

      if (!combinedRows.length) {
        throw new Error('PDF içinde Excel’e aktarılabilecek metin veya tablo bulunamadı. OCR seçeneğini açıp tekrar deneyin.');
      }

      setStatus(section, 'Excel (.xlsx) dosyası oluşturuluyor…');
      const sheetsToWrite = separateSheets ? perPageSheets : [{ name: 'Veriler', rows: combinedRows }];
      xlsxBlob = await makeXlsx(sheetsToWrite, safeStem(file.name));
      xlsxName = `${safeStem(file.name)}.xlsx`;
      result.hidden = false;
      const note = $('.pdf-excel-result-note', result);
      if (note) {
        const ocrNote = ocrPageCount ? ` · ${ocrPageCount} sayfada OCR kullanıldı` : '';
        note.textContent = `${doc.numPages} sayfa · ${combinedRows.length} satır ve ${sheetsToWrite.length} çalışma sayfası aktarıldı${ocrNote}.`;
      }
      setStatus(section, `Excel belgesi hazır · ${doc.numPages} sayfa. İndirme düğmesine basın.`);
    } catch (error) {
      setStatus(section, `Excel’e dönüştürme başarısız: ${error.message || error}`, true);
    } finally {
      try { await worker?.terminate(); } catch {}
      busy = false; run.disabled = !doc; clear.disabled = !doc;
    }
  });
}

export function initPdfAdvancedTools(openPdf, loadPdfJs) {
  const ocr = $('.pdf-tool[data-tool="ocr"]'), word = $('.pdf-tool[data-tool="word"]'), excel = $('.pdf-tool[data-tool="excel"]');
  if (ocr) initPdfTextOcr(ocr, openPdf);
  if (word) initPdfWord(word, openPdf);
  if (excel) initPdfExcel(excel, openPdf, loadPdfJs);
}

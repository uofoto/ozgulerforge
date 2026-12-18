import { makeZip } from './zip.js';

const $ = (s, r = document) => r.querySelector(s);
const enc = new TextEncoder();
const isPdf = file => file && (file.type === 'application/pdf' || /\.pdf$/i.test(file.name));
const safeStem = name => (name || 'belge').replace(/\.[^.]+$/, '').replace(/[\\/:*?"<>|]+/g, '-').trim() || 'belge';
const sanitizeXmlText = text => String(text ?? '')
  .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '');
const escapeXml = text => sanitizeXmlText(text)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&apos;');
const xmlPart = text => enc.encode(text);

// pdf-tools.js'den gelen ortak yardımcılar (initPdfAdvancedTools içinde atanır).
let helpers = {
  destroyPdf: d => { try { d?.loadingTask?.destroy?.(); } catch { /* yoksay */ } },
  friendlyPdfError: e => String(e?.message || e || 'Bilinmeyen hata.'),
  shareQuietly: () => {},
};
const destroyPdf = d => helpers.destroyPdf(d);
const friendly = e => helpers.friendlyPdfError(e);

function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

function setStatus(section, text, error = false) {
  const status = $('.pdf-status', section);
  if (!status) return;
  status.hidden = !text;
  status.textContent = text || '';
  if (text && error) status.dataset.lossy = '1'; else delete status.dataset.lossy;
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
    if (!safeRows.length) return '';
    const cols = Math.max(1, ...safeRows.map(row => row.length));
    const colWidthDxa = Math.max(1200, Math.floor(9638 / cols));
    const grid = Array.from({ length: cols }, () => `<w:gridCol w:w="${colWidthDxa}"/>`).join('');
    const body = safeRows.map((row, ri) => {
      const cells = Array.from({ length: cols }, (_, ci) => {
        const value = row[ci] ?? '';
        const content = paragraphs(value);
        return `<w:tc><w:tcPr><w:tcW w:w="${colWidthDxa}" w:type="dxa"/>${ri === 0 ? '<w:shd w:val="clear" w:color="auto" w:fill="EAF0F7"/>' : ''}</w:tcPr>${content || '<w:p/>'}</w:tc>`;
      }).join('');
      return `<w:tr>${cells}</w:tr>`;
    }).join('');
    return `<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblBorders><w:top w:val="single" w:sz="4" w:color="B8C4D1"/><w:left w:val="single" w:sz="4" w:color="B8C4D1"/><w:bottom w:val="single" w:sz="4" w:color="B8C4D1"/><w:right w:val="single" w:sz="4" w:color="B8C4D1"/><w:insideH w:val="single" w:sz="4" w:color="D7DEE7"/><w:insideV w:val="single" w:sz="4" w:color="D7DEE7"/></w:tblBorders></w:tblPr><w:tblGrid>${grid}</w:tblGrid>${body}</w:tbl>`;
  };

  const body = [];
  (pages || []).forEach((page, index) => {
    if (page && typeof page === 'object' && Array.isArray(page.blocks)) {
      for (const block of page.blocks) {
        if (block?.type === 'table') {
          const tbl = tableXml(block.rows);
          if (tbl) body.push(tbl);
        } else if (block?.type === 'text') {
          body.push(paragraphs(block.text));
        }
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
    ['[Content_Types].xml', contentTypes],
    ['_rels/.rels', rootRels],
    ['word/document.xml', documentXml],
    ['word/styles.xml', stylesXml],
    ['word/_rels/document.xml.rels', docRels],
    ['docProps/core.xml', coreXml],
  ].map(([name, text]) => ({ name, data: xmlPart(text) }));

  return makeZip(files).then(blob => new Blob([blob], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }));
}

let tesseractPromise;
async function loadTesseract() {
  if (window.Tesseract?.createWorker) return window.Tesseract;
  if (!tesseractPromise) {
    tesseractPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = new URL('../vendor/tesseract/tesseract.min.js', import.meta.url).href;
      script.onload = () => window.Tesseract?.createWorker
        ? resolve(window.Tesseract)
        : reject(new Error('OCR bileşeni yüklenemedi.'));
      script.onerror = () => reject(new Error('OCR bileşeni yüklenemedi. Sayfayı yenileyip tekrar deneyin.'));
      document.head.append(script);
    }).catch(error => {
      tesseractPromise = null;
      throw error;
    });
  }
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
  const scale = Math.min(4, 3600 / Math.max(base.width, base.height), Math.sqrt(12_000_000 / Math.max(1, base.width * base.height)));
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(viewport.width));
  canvas.height = Math.max(1, Math.ceil(viewport.height));
  const context = canvas.getContext('2d', { alpha: false });
  if (!context) throw new Error('Tarayıcıda sayfa görüntüsü oluşturulamadı.');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvas, canvasContext: context, viewport }).promise;
  return canvas;
}

function bindInput(section, onFile) {
  const drop = $('.pt-drop', section);
  const input = $('input[type=file]', section);
  if (!drop || !input) return;
  section._applySharedFiles = files => { if (files?.[0]) { helpers.warnLarge?.(section, [files[0]]); onFile(files[0], { fromShared: true }); } };
  input.addEventListener('change', () => {
    const file = input.files?.[0];
    input.value = '';
    if (file) {
      helpers.warnLarge?.(section, [file]);
      if (isPdf(file)) helpers.shareQuietly('pdf', [file]);
      onFile(file);
    }
  });
  ['dragenter', 'dragover'].forEach(type => drop.addEventListener(type, event => {
    event.preventDefault();
    drop.classList.add('over');
  }));
  ['dragleave', 'drop'].forEach(type => drop.addEventListener(type, event => {
    event.preventDefault();
    drop.classList.remove('over');
  }));
  drop.addEventListener('drop', event => {
    event.stopPropagation();
    const file = [...(event.dataTransfer?.files || [])].find(isPdf);
    if (file) {
      helpers.warnLarge?.(section, [file]);
      helpers.shareQuietly('pdf', [file]);
      onFile(file);
    } else setStatus(section, 'PDF dosyası seçin.', true);
  });
}

function initPdfTextOcr(section, openPdf) {
  let file = null, doc = null, busy = false, loadSeq = 0;
  const info = $('.pdf-fileinfo', section);
  const run = $('[data-act=run]', section);
  const clear = $('[data-act=clear]', section);
  const cancel = run ? helpers.attachCancel?.(run) : null;
  const result = $('.pdf-result', section);
  const output = $('textarea', result);
  const download = $('[data-act=download]', result);
  if (download) download.disabled = true;

  const reset = () => {
    destroyPdf(doc);
    doc = null;
    file = null;
    busy = false;
    if (info) info.hidden = true;
    if (result) result.hidden = true;
    if (output) output.value = '';
    if (run) run.disabled = true;
    if (clear) clear.disabled = true;
    if (download) download.disabled = true;
    setStatus(section, '');
  };

  bindInput(section, async selected => {
    if (busy) { setStatus(section, 'İşlem sürerken yeni PDF seçilemez.', true); return; }
    const tk = ++loadSeq;
    reset();
    if (!isPdf(selected)) { setStatus(section, 'PDF dosyası seçin.', true); return; }
    file = selected;
    setStatus(section, 'PDF açılıyor…');
    if (info) { info.hidden = false; info.textContent = `${file.name} · okunuyor…`; }
    try {
      const opened = await openPdf(await file.arrayBuffer());
      if (tk !== loadSeq) { destroyPdf(opened); return; }
      doc = opened;
      if (info) info.textContent = `${file.name} · ${doc.numPages} sayfa · ${Math.ceil(file.size / 1024)} KB`;
      if (run) run.disabled = false;
      if (clear) clear.disabled = false;
      setStatus(section, 'Dosya hazır. İşlem bu tarayıcıda yapılır; PDF sunucuya yüklenmez.');
    } catch (error) {
      reset();
      setStatus(section, friendly(error) || 'PDF açılamadı.', true);
    }
  });

  section._hasLoadedFiles = () => !!file;
  clear?.addEventListener('click', () => { if (window.__app) window.__app.sharedPdfFiles = []; reset(); });
  download?.addEventListener('click', () => {
    const val = output?.value || '';
    if (val.trim()) saveBlob(new Blob([val], { type: 'text/plain;charset=utf-8' }), `${safeStem(file?.name)}-ocr.txt`);
  });

  run?.addEventListener('click', async () => {
    if (!doc || busy) return;
    busy = true;
    cancel?.start();
    run.disabled = true;
    if (clear) clear.disabled = true;
    if (result) result.hidden = true;
    if (output) output.value = '';
    let worker = null;
    const lines = [];
    try {
      worker = await createTurkishWorker(message => {
        if (message.status === 'recognizing text' && Number.isFinite(message.progress)) {
          const pageNo = Math.min(doc.numPages, lines.length + 1);
          setStatus(section, `OCR yapılıyor · sayfa ${pageNo}/${doc.numPages} · %${Math.round(message.progress * 100)}`);
        } else if (message.status) {
          setStatus(section, `OCR hazırlanıyor · ${message.status}`);
        }
      });
      for (let n = 1; n <= doc.numPages; n++) {
        cancel?.check(); await helpers.yieldUi?.();
        setStatus(section, `OCR yapılıyor · sayfa ${n}/${doc.numPages}`);
        const page = await doc.getPage(n);
        const canvas = await renderPage(page);
        try {
          const { data } = await worker.recognize(canvas);
          lines.push((data.text || '').trim());
        } finally {
          canvas.width = canvas.height = 0;
          page.cleanup();
        }
      }
      const finalText = lines.join('\n\n').trim();
      if (output) output.value = finalText;
      if (result) result.hidden = false;
      if (download) download.disabled = !finalText;
      setStatus(
        section,
        finalText
          ? `OCR tamamlandı · ${doc.numPages} sayfa. Metni düzenleyebilir veya TXT olarak indirebilirsiniz.`
          : 'OCR tamamlandı ancak okunabilir metin bulunamadı. Daha net/tarama çözünürlüğü yüksek bir PDF deneyin.',
        !finalText
      );
    } catch (error) {
      setStatus(section, error?.cancelled ? 'İşlem iptal edildi.' : `OCR başarısız: ${friendly(error)}`, !error?.cancelled);
    } finally {
      try { await worker?.terminate(); } catch {}
      cancel?.end();
      busy = false;
      run.disabled = !doc;
      if (clear) clear.disabled = !doc;
    }
  });
}

function looksGarbledTurkish(text) {
  const s = String(text || '').trim();
  if (!s) return true;
  if (/\uFFFD|Ã[\u0080-\u00BF]|Ä[\u0080-\u00BF]|Å[\u0080-\u00BF]/.test(s)) return true;

  const tokens = s.split(/\s+/).filter(Boolean);
  if (!tokens.length) return true;
  let weirdTokens = 0;
  for (const tok of tokens) {
    const clean = tok.replace(/[^\p{L}\p{N}]/gu, '');
    if (!clean) continue;
    const hasVowel = /[aeıioöuüAEIİOÖUÜ]/u.test(clean);
    if (clean.length >= 6 && !hasVowel) weirdTokens++;
    // Bozuk font işareti: özel kullanım alanı (PUA) karakterleri ya da kontrol karakterleri.
    if (/[\uE000-\uF8FF\u0000-\u0008\u000E-\u001F]/.test(tok)) weirdTokens++;
  }
  return (weirdTokens / tokens.length) > 0.22;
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
    const startCenter = median(observations.map(run => run.x));
    const endCenter = median(observations.map(run => run.x + run.width));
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

  allStartsX.sort((a, b) => a - b);
  const colAnchors = [];
  for (const x of allStartsX) {
    if (!colAnchors.length || (x - colAnchors[colAnchors.length - 1]) > 22) {
      colAnchors.push(x);
    } else {
      const lastIdx = colAnchors.length - 1;
      colAnchors[lastIdx] = (colAnchors[lastIdx] + x) / 2;
    }
  }

  const structuredRows = mergedLines.map(ml => {
    const cells = new Array(colAnchors.length).fill('');
    const columnRuns = Array.from({ length: colAnchors.length }, () => []);
    for (const r of ml.runs) {
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let i = 0; i < colAnchors.length; i++) {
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

  const blocks = [];
  const plainParts = [];
  let pendingTableRows = [];
  let prevY = null;
  let prevSize = 11;

  const flushTable = () => {
    if (!pendingTableRows.length) return;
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
      const line = sr.cells.map(c => c.trim()).filter(Boolean).join('  ').trim();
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
  let file = null, doc = null, busy = false, loadSeq = 0;
  const info = $('.pdf-fileinfo', section);
  const run = $('[data-act=run]', section);
  const clear = $('[data-act=clear]', section);
  const cancel = run ? helpers.attachCancel?.(run) : null;
  const result = $('.pdf-result', section);
  const download = $('[data-act=download]', result);
  const contentPreview = $('.pdf-word-content-preview', result);
  const ocrToggle = $('[data-opt=ocr]', section);
  const forceOcrToggle = $('[data-opt=force-ocr]', section);
  let wordBlob = null, wordName = '';

  const reset = () => {
    destroyPdf(doc);
    doc = null;
    file = null;
    wordBlob = null;
    wordName = '';
    if (result) result.hidden = true;
    if (contentPreview) contentPreview.textContent = '';
    if (info) info.hidden = true;
    if (run) run.disabled = true;
    if (clear) clear.disabled = true;
    setStatus(section, '');
  };

  bindInput(section, async selected => {
    if (busy) { setStatus(section, 'İşlem sürerken yeni PDF seçilemez.', true); return; }
    const tk = ++loadSeq;
    reset();
    if (!isPdf(selected)) { setStatus(section, 'PDF dosyası seçin.', true); return; }
    file = selected;
    if (info) { info.hidden = false; info.textContent = `${file.name} · okunuyor…`; }
    setStatus(section, 'PDF açılıyor…');
    try {
      const opened = await openPdf(await file.arrayBuffer());
      if (tk !== loadSeq) { destroyPdf(opened); return; }
      doc = opened;
      if (info) info.textContent = `${file.name} · ${doc.numPages} sayfa`;
      if (run) run.disabled = false;
      if (clear) clear.disabled = false;
      setStatus(section, 'Word belgesi hazırlandığında indirilebilir.');
    } catch (error) {
      reset();
      setStatus(section, friendly(error) || 'PDF açılamadı.', true);
    }
  });

  section._hasLoadedFiles = () => !!file;
  clear?.addEventListener('click', () => { if (window.__app) window.__app.sharedPdfFiles = []; reset(); });
  download?.addEventListener('click', () => { if (wordBlob) saveBlob(wordBlob, wordName); });

  run?.addEventListener('click', async () => {
    if (!doc || busy) return;
    busy = true;
    cancel?.start();
    run.disabled = true;
    if (clear) clear.disabled = true;
    if (result) result.hidden = true;
    if (download) download.disabled = true;
    wordBlob = null;
    const pages = [];
    let worker = null;
    const needsOcr = ocrToggle ? !!ocrToggle.checked : true;
    const forceOcr = !!forceOcrToggle?.checked;
    let ocrUsedCount = 0;
    let tableCount = 0;

    try {
      for (let n = 1; n <= doc.numPages; n++) {
        cancel?.check(); await helpers.yieldUi?.();
        setStatus(section, `Metin ve sütunlar analiz ediliyor · sayfa ${n}/${doc.numPages}`);
        const page = await doc.getPage(n);
        try {
          const content = await page.getTextContent();
          const built = buildWordPageBlocks(content);
          let pageEntry = { blocks: built.blocks, plainText: built.plainText };
          const alphaCount = (built.plainText.match(/[\p{L}\p{N}]/gu) || []).length;
          const garbled = looksGarbledTurkish(built.plainText);

          if ((forceOcr || alphaCount < 25 || (garbled && needsOcr)) && (needsOcr || forceOcr)) {
            if (!worker) {
              worker = await createTurkishWorker(message => {
                if (message.status === 'recognizing text' && Number.isFinite(message.progress)) {
                  setStatus(section, `Türkçe OCR ile tanınıyor · ${n}/${doc.numPages} · %${Math.round(message.progress * 100)}`);
                }
              });
            }
            setStatus(section, `Türkçe OCR ile okunuyor · ${n}/${doc.numPages}`);
            const canvas = await renderPage(page);
            try {
              const recognized = await worker.recognize(canvas);
              const ocrText = (recognized.data.text || '').trim();
              const ocrAlpha = (ocrText.match(/[\p{L}\p{N}]/gu) || []).length;
              if (ocrText && (forceOcr || garbled || ocrAlpha > alphaCount * 1.15)) {
                pageEntry = { blocks: [{ type: 'text', text: ocrText }], plainText: ocrText };
                ocrUsedCount++;
              }
            } finally {
              canvas.width = canvas.height = 0;
            }
          }

          tableCount += (pageEntry.blocks || []).filter(b => b.type === 'table').length;
          pages.push(pageEntry);
        } finally {
          page.cleanup();
        }
      }

      if (!pages.some(p => String(p?.plainText || '').trim())) {
        throw new Error('PDF içinde Word’e aktarılabilecek metin bulunamadı. OCR seçeneğini açıp tekrar deneyin.');
      }

      setStatus(section, 'Tablolu Word dosyası hazırlanıyor…');
      wordBlob = await makeDocx(pages, safeStem(file.name));
      wordName = `${safeStem(file.name)}.docx`;
      if (contentPreview) {
        const previewText = pages.map((page, index) => {
          const blocks = (page.blocks || []).map(block => block.type === 'table'
            ? (block.rows || []).map(row => (Array.isArray(row) ? row : [row]).join(' | ')).join('\n')
            : String(block.text || '')).filter(Boolean).join('\n');
          return `Sayfa ${index + 1}\n${blocks || page.plainText || ''}`;
        }).join('\n\n');
        contentPreview.textContent = previewText.length > 30000
          ? `${previewText.slice(0, 30000)}\n\n… Önizleme ilk 30.000 karakterle sınırlıdır.`
          : previewText;
      }
      if (result) result.hidden = false;
      if (download) download.disabled = false;
      const note = result ? $('.pdf-word-result-note', result) : null;
      if (note) {
        const extras = [];
        if (tableCount > 0) extras.push(`${tableCount} tablo/sütun bloğu eklendi`);
        if (ocrUsedCount > 0) extras.push(`${ocrUsedCount} sayfa Türkçe OCR ile düzeltildi`);
        const extraText = extras.length ? ` (${extras.join(' · ')})` : '';
        note.textContent = `${doc.numPages} sayfa · Satır/sütun çizgileri ve düzenlenebilir Türkçe metin aktarıldı${extraText}.`;
      }
      setStatus(section, `Word belgesi hazır · ${doc.numPages} sayfa. Önizlemeyi kontrol edip indirebilirsiniz.`);
    } catch (error) {
      setStatus(section, error?.cancelled ? 'İşlem iptal edildi.' : `Word’e dönüştürme başarısız: ${friendly(error)}`, !error?.cancelled);
    } finally {
      try { await worker?.terminate(); } catch {}
      cancel?.end();
      busy = false;
      run.disabled = !doc;
      if (clear) clear.disabled = !doc;
    }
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
    } else {
      cells.push(text);
    }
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

function parseNumericCellValue(raw) {
  if (/^0\d+/.test(raw) || raw.length > 15) return null;
  let normalized = raw;
  if (/^-?\d{12,}$/.test(raw)) return null; // barkod/IBAN benzeri uzun kodlar metin kalsın (bilimsel gösterim olmasın)
  if (/^-?[1-9]\d{0,2}(\.\d{3})+$/.test(raw)) {
    // Türkçe binlik ayracı: 1.500 → 1500, 15.000 → 15000 (ondalık değil)
    return String(Number(raw.replace(/\./g, '')));
  }
  if (/^-?\d{1,3}(\.\d{3})+,\d+$/.test(raw)) {
    normalized = raw.replace(/\./g, '').replace(',', '.');
  } else if (/^-?\d+,\d+$/.test(raw)) {
    normalized = raw.replace(',', '.');
  } else if (/^-?\d{4,}$/.test(raw)) {
    const num = Number(raw);
    return Number.isSafeInteger(num) ? String(num) : null;
  }
  if (!/^-?\d+(\.\d+)?$/.test(normalized)) return null;
  const num = Number(normalized);
  if (!Number.isFinite(num) || Math.abs(num) > Number.MAX_SAFE_INTEGER) return null;
  return String(num);
}

export function makeXlsx(sheets, title) {
  const validSheets = sheets.length ? sheets : [{ name: 'Sayfa 1', rows: [['Veri bulunamadı']] }];
  const sheetXmlFiles = [];
  const workbookSheets = [];
  const workbookRels = [];
  const contentTypeOverrides = [
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>',
    '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>',
    '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>',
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
      const cellsXml = (Array.isArray(row) ? row : [row]).map((val, cIdx) => {
        const ref = `${colLetter(cIdx)}${rNum}`;
        const raw = String(val ?? '').trim();
        if (!raw) return '';
        const numericValue = parseNumericCellValue(raw);
        if (numericValue !== null) {
          return `<c r="${ref}"${isHeader ? ' s="1"' : ''}><v>${numericValue}</v></c>`;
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
  let file = null, doc = null, busy = false, loadSeq = 0;
  const info = $('.pdf-fileinfo', section);
  const run = $('[data-act=run]', section);
  const clear = $('[data-act=clear]', section);
  const cancel = run ? helpers.attachCancel?.(run) : null;
  const result = $('.pdf-result', section);
  const download = $('[data-act=download]', result);
  const contentPreview = $('.pdf-excel-content-preview', result);
  const ocrToggle = $('[data-opt=ocr]', section);
  const splitPagesToggle = $('[data-opt=split-sheets]', section);
  let xlsxBlob = null, xlsxName = '';

  const reset = () => {
    destroyPdf(doc);
    doc = null;
    file = null;
    xlsxBlob = null;
    xlsxName = '';
    if (result) result.hidden = true;
    if (contentPreview) contentPreview.replaceChildren();
    if (info) info.hidden = true;
    if (run) run.disabled = true;
    if (clear) clear.disabled = true;
    setStatus(section, '');
  };

  bindInput(section, async selected => {
    if (busy) { setStatus(section, 'İşlem sürerken yeni PDF seçilemez.', true); return; }
    const tk = ++loadSeq;
    reset();
    if (!isPdf(selected)) { setStatus(section, 'PDF dosyası seçin.', true); return; }
    file = selected;
    if (info) { info.hidden = false; info.textContent = `${file.name} · okunuyor…`; }
    setStatus(section, 'PDF açılıyor…');
    try {
      const opened = await openPdf(await file.arrayBuffer());
      if (tk !== loadSeq) { destroyPdf(opened); return; }
      doc = opened;
      if (info) info.textContent = `${file.name} · ${doc.numPages} sayfa`;
      if (run) run.disabled = false;
      if (clear) clear.disabled = false;
      setStatus(section, 'Excel çalışma kitabı hazırlandığında indirilebilir.');
    } catch (error) {
      reset();
      setStatus(section, friendly(error) || 'PDF açılamadı.', true);
    }
  });

  section._hasLoadedFiles = () => !!file;
  clear?.addEventListener('click', () => { if (window.__app) window.__app.sharedPdfFiles = []; reset(); });
  download?.addEventListener('click', () => { if (xlsxBlob) saveBlob(xlsxBlob, xlsxName); });

  const renderWorkbookPreview = sheets => {
    if (!contentPreview) return;
    contentPreview.replaceChildren();
    const shownSheets = sheets.slice(0, 5);
    for (const sheet of shownSheets) {
      const sectionEl = document.createElement('section');
      sectionEl.className = 'pdf-excel-preview-sheet';
      const title = document.createElement('strong');
      title.textContent = sheet.name || 'Çalışma sayfası';
      sectionEl.append(title);
      const table = document.createElement('table');
      table.className = 'pdf-excel-preview-table';
      for (const [rowIndex, row] of (sheet.rows || []).slice(0, 20).entries()) {
        const tr = document.createElement('tr');
        for (const value of (Array.isArray(row) ? row : [row]).slice(0, 12)) {
          const cell = document.createElement(rowIndex === 0 && sheet.rows.length > 1 ? 'th' : 'td');
          cell.textContent = String(value ?? '');
          tr.append(cell);
        }
        table.append(tr);
      }
      sectionEl.append(table);
      if ((sheet.rows || []).length > 20) {
        const note = document.createElement('p');
        note.className = 'meta';
        note.textContent = `İlk 20 / ${sheet.rows.length} satır gösteriliyor.`;
        sectionEl.append(note);
      }
      contentPreview.append(sectionEl);
    }
    if (sheets.length > shownSheets.length) {
      const note = document.createElement('p');
      note.className = 'meta';
      note.textContent = `İlk ${shownSheets.length} çalışma sayfası gösteriliyor; dosyada toplam ${sheets.length} sayfa var.`;
      contentPreview.append(note);
    }
  };

  run?.addEventListener('click', async () => {
    if (!doc || busy) return;
    busy = true;
    cancel?.start();
    run.disabled = true;
    if (clear) clear.disabled = true;
    if (result) result.hidden = true;
    if (download) download.disabled = true;
    xlsxBlob = null;
    const perPageSheets = [];
    const combinedRows = [];
    let worker = null;
    let pdfjsModule = null;
    let ocrPageCount = 0;
    const needsOcr = !!ocrToggle?.checked;
    const separateSheets = !!splitPagesToggle?.checked;

    try {
      for (let n = 1; n <= doc.numPages; n++) {
        cancel?.check(); await helpers.yieldUi?.();
        setStatus(section, `Tablo ve satırlar çözümleniyor · sayfa ${n}/${doc.numPages}`);
        const page = await doc.getPage(n);
        try {
          const nativeRows = rowsFromContent(await page.getTextContent(), { includePositions: true });
          let rows = nativeRows.map(row => row.cells);
          const nativeCharCount = rows.flat().join('').trim().length;
          let containsImages = false;
          if (needsOcr) {
            if (!pdfjsModule) pdfjsModule = await loadPdfJs();
            try { containsImages = await pageHasRasterImages(page, pdfjsModule); }
            catch { containsImages = true; }
          }
          const shouldRunOcr = needsOcr && (!rows.length || (containsImages && nativeCharCount < 40));
          if (shouldRunOcr) {
            if (!worker) {
              worker = await createTurkishWorker(message => {
                if (message.status === 'recognizing text' && Number.isFinite(message.progress)) {
                  setStatus(section, `Taranmış sayfa tanınıyor · ${n}/${doc.numPages} · %${Math.round(message.progress * 100)}`);
                }
              });
            }
            setStatus(section, `${containsImages ? 'Görüntülü sayfa OCR ile tamamlanıyor' : 'Taranmış sayfa OCR ile okunuyor'} · ${n}/${doc.numPages}`);
            const canvas = await renderPage(page);
            try {
              const recognized = await worker.recognize(canvas);
              rows = mergeOcrRows(nativeRows, recognized.data, page, canvas);
              ocrPageCount++;
            } finally {
              canvas.width = canvas.height = 0;
            }
          }
          if (rows.length) {
            perPageSheets.push({ name: `Sayfa ${n}`, rows });
            if (combinedRows.length) combinedRows.push([]);
            combinedRows.push(...rows);
          }
        } finally {
          page.cleanup();
        }
      }

      if (!combinedRows.length) {
        throw new Error('PDF içinde Excel’e aktarılabilecek metin veya tablo bulunamadı. OCR seçeneğini açıp tekrar deneyin.');
      }

      setStatus(section, 'Excel (.xlsx) dosyası oluşturuluyor…');
      const sheetsToWrite = separateSheets ? perPageSheets : [{ name: 'Veriler', rows: combinedRows }];
      xlsxBlob = await makeXlsx(sheetsToWrite, safeStem(file.name));
      xlsxName = `${safeStem(file.name)}.xlsx`;
      renderWorkbookPreview(sheetsToWrite);
      if (result) result.hidden = false;
      if (download) download.disabled = false;
      const note = result ? $('.pdf-excel-result-note', result) : null;
      if (note) {
        const ocrNote = ocrPageCount ? ` · ${ocrPageCount} sayfada OCR kullanıldı` : '';
        note.textContent = `${doc.numPages} sayfa · ${combinedRows.length} satır ve ${sheetsToWrite.length} çalışma sayfası aktarıldı${ocrNote}.`;
      }
      setStatus(section, `Excel belgesi hazır · ${doc.numPages} sayfa. Önizlemeyi kontrol edip indirebilirsiniz.`);
    } catch (error) {
      setStatus(section, error?.cancelled ? 'İşlem iptal edildi.' : `Excel’e dönüştürme başarısız: ${friendly(error)}`, !error?.cancelled);
    } finally {
      try { await worker?.terminate(); } catch {}
      cancel?.end();
      busy = false;
      run.disabled = !doc;
      if (clear) clear.disabled = !doc;
    }
  });
}

export function initPdfAdvancedTools(openPdf, loadPdfJs, extra = {}) {
  helpers = { ...helpers, ...extra };
  const ocr = $('.pdf-tool[data-tool="ocr"]');
  const word = $('.pdf-tool[data-tool="word"]');
  const excel = $('.pdf-tool[data-tool="excel"]');
  if (ocr) initPdfTextOcr(ocr, openPdf);
  if (word) initPdfWord(word, openPdf);
  if (excel) initPdfExcel(excel, openPdf, loadPdfJs);
}

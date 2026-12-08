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
      if (!line) {
        body.push('<w:p/>');
      } else if (line.includes('\t')) {
        const runs = line.split('\t').map((part, i) => `${i > 0 ? '<w:tab/>' : ''}<w:t xml:space="preserve">${escapeXml(part)}</w:t>`).join('');
        body.push(`<w:p><w:pPr><w:spacing w:after="80"/></w:pPr><w:r>${runs}</w:r></w:p>`);
      } else {
        body.push(`<w:p><w:pPr><w:spacing w:after="80"/></w:pPr><w:r><w:t xml:space="preserve">${escapeXml(line)}</w:t></w:r></w:p>`);
      }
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
    const needsOcr = !!ocrToggle?.checked;
    const forceOcr = !!forceOcrToggle?.checked;
    let ocrUsedCount = 0;
    try {
      for (let n = 1; n <= doc.numPages; n++) {
        setStatus(section, `Metin alınıyor · sayfa ${n}/${doc.numPages}`);
        const page = await doc.getPage(n);
        let text = forceOcr ? '' : textFromContent(await page.getTextContent());
        const alphaCount = (text.match(/[\p{L}\p{N}]/gu) || []).length;
        if ((forceOcr || alphaCount < 25) && needsOcr) {
          if (!worker) worker = await createTurkishWorker(message => {
            if (message.status === 'recognizing text' && Number.isFinite(message.progress)) setStatus(section, `Taranmış sayfa tanınıyor · ${n}/${doc.numPages} · %${Math.round(message.progress * 100)}`);
          });
          setStatus(section, `Taranmış sayfa OCR ile okunuyor · ${n}/${doc.numPages}`);
          const canvas = await renderPage(page);
          const recognized = await worker.recognize(canvas);
          const ocrText = (recognized.data.text || '').trim();
          if (ocrText.length > text.length) {
            text = ocrText;
            ocrUsedCount++;
          }
          canvas.width = canvas.height = 0;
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

function rowsFromContent(content) {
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

  // Sort top-to-bottom (higher Y first in PDF coords), then left-to-right
  items.sort((a, b) => b.y - a.y || a.x - b.x);

  const lines = [];
  for (const it of items) {
    const tol = Math.max(4, it.size * 0.45);
    let line = lines.find(l => Math.abs(l.y - it.y) <= tol);
    if (!line) {
      line = { y: it.y, cells: [] };
      lines.push(line);
    }
    line.cells.push(it);
  }

  lines.sort((a, b) => b.y - a.y);

  // Detect column clusters across lines
  const allX = [];
  for (const line of lines) {
    line.cells.sort((a, b) => a.x - b.x);
    // Merge items that are very close horizontally within the same cell
    const merged = [];
    for (const c of line.cells) {
      const prev = merged[merged.length - 1];
      if (prev && (c.x - (prev.x + prev.w)) < Math.max(8, c.size * 0.8)) {
        prev.str += ' ' + c.str;
        prev.w = (c.x + c.w) - prev.x;
      } else {
        merged.push({ ...c });
      }
    }
    line.cells = merged;
    for (const c of merged) allX.push(c.x);
  }

  allX.sort((a, b) => a - b);
  const colAnchors = [];
  for (const x of allX) {
    if (!colAnchors.length || x - colAnchors[colAnchors.length - 1] > 24) {
      colAnchors.push(x);
    }
  }

  if (colAnchors.length <= 1) {
    return lines.map(l => [l.cells.map(c => c.str).join(' ')]);
  }

  return lines.map(line => {
    const row = new Array(colAnchors.length).fill('');
    for (const c of line.cells) {
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let i = 0; i < colAnchors.length; i++) {
        const d = Math.abs(c.x - colAnchors[i]);
        if (d < bestDist) { bestDist = d; bestIdx = i; }
      }
      row[bestIdx] = row[bestIdx] ? `${row[bestIdx]} ${c.str}` : c.str;
    }
    return row;
  });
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
        const normalizedNum = raw.replace(/\./g, '').replace(',', '.');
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

function initPdfExcel(section, openPdf) {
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
    const needsOcr = !!ocrToggle?.checked;
    const separateSheets = !!splitPagesToggle?.checked;

    try {
      for (let n = 1; n <= doc.numPages; n++) {
        setStatus(section, `Tablo ve satırlar çözümleniyor · sayfa ${n}/${doc.numPages}`);
        const page = await doc.getPage(n);
        let rows = rowsFromContent(await page.getTextContent());
        if (!rows.length && needsOcr) {
          if (!worker) worker = await createTurkishWorker(message => {
            if (message.status === 'recognizing text' && Number.isFinite(message.progress)) {
              setStatus(section, `Taranmış sayfa tanınıyor · ${n}/${doc.numPages} · %${Math.round(message.progress * 100)}`);
            }
          });
          setStatus(section, `Taranmış sayfa OCR ile okunuyor · ${n}/${doc.numPages}`);
          const canvas = await renderPage(page);
          const recognized = await worker.recognize(canvas);
          rows = rowsFromOcrText(recognized.data.text || '');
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
        note.textContent = `${doc.numPages} sayfa · ${combinedRows.length} satır ve ${sheetsToWrite.length} çalışma sayfası aktarıldı.`;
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

export function initPdfAdvancedTools(openPdf) {
  const ocr = $('.pdf-tool[data-tool="ocr"]'), word = $('.pdf-tool[data-tool="word"]'), excel = $('.pdf-tool[data-tool="excel"]');
  if (ocr) initPdfTextOcr(ocr, openPdf);
  if (word) initPdfWord(word, openPdf);
  if (excel) initPdfExcel(excel, openPdf);
}

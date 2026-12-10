const APP_VERSION = "v1.3.0";

if (window.pdfjsLib) {
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch((err) => {
      console.warn("SW kaydı başarısız:", err);
    });
  });
}

let deferredPrompt;
const installBtn = document.getElementById("installBtn");

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredPrompt = e;
  installBtn.classList.remove("hidden");
});

installBtn.addEventListener("click", async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice;
  deferredPrompt = null;
  installBtn.classList.add("hidden");
});

const dropZone = document.getElementById("dropZone");
const fileInput = document.getElementById("fileInput");
const selectFilesBtn = document.getElementById("selectFilesBtn");
const statusBar = document.getElementById("statusBar");
const statusText = document.getElementById("statusText");
const progressFill = document.getElementById("progressFill");
const resultsCard = document.getElementById("resultsCard");
const resultsBody = document.getElementById("resultsBody");
const fileCountEl = document.getElementById("fileCount");

const titleSourceSelect = document.getElementById("titleSource");
const formatSelect = document.getElementById("formatSelect");
const dateFallback = document.getElementById("dateFallback");
const maxLengthInput = document.getElementById("maxLength");
const enableOcrCheckbox = document.getElementById("enableOcr");

const reprocessBtn = document.getElementById("reprocessBtn");
const clearBtn = document.getElementById("clearBtn");
const downloadZipBtn = document.getElementById("downloadZipBtn");

const previewModal = document.getElementById("previewModal");
const modalBackdrop = document.getElementById("modalBackdrop");
const closeModalBtn = document.getElementById("closeModalBtn");
const modalTitle = document.getElementById("modalTitle");
const modalImage = document.getElementById("modalImage");

let processedItems = [];

function openPreviewModal(title, src) {
  if (!src) return;
  modalTitle.textContent = title;
  modalImage.src = src;
  previewModal.classList.remove("hidden");
}

function closePreviewModal() {
  previewModal.classList.add("hidden");
  modalImage.src = "";
}

closeModalBtn.addEventListener("click", closePreviewModal);
modalBackdrop.addEventListener("click", closePreviewModal);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !previewModal.classList.contains("hidden")) {
    closePreviewModal();
  }
});

selectFilesBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  fileInput.click();
});

dropZone.addEventListener("click", () => fileInput.click());

dropZone.addEventListener("dragover", (e) => {
  e.preventDefault();
  dropZone.classList.add("dragover");
});

dropZone.addEventListener("dragleave", () => {
  dropZone.classList.remove("dragover");
});

dropZone.addEventListener("drop", (e) => {
  e.preventDefault();
  dropZone.classList.remove("dragover");
  const files = Array.from(e.dataTransfer.files).filter(
    (f) => f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf")
  );
  if (files.length) handleFiles(files);
});

fileInput.addEventListener("change", (e) => {
  const files = Array.from(e.target.files);
  if (files.length) handleFiles(files);
  fileInput.value = "";
});

function applyCurrentRulesToAll() {
  processedItems = processedItems.map((item) => ({
    ...item,
    newName: buildFilename(item)
  }));
  ensureUniqueNames();
  renderTable();
}

reprocessBtn.addEventListener("click", applyCurrentRulesToAll);
titleSourceSelect.addEventListener("change", applyCurrentRulesToAll);
formatSelect.addEventListener("change", applyCurrentRulesToAll);
dateFallback.addEventListener("change", applyCurrentRulesToAll);

clearBtn.addEventListener("click", () => {
  processedItems = [];
  resultsBody.innerHTML = "";
  resultsCard.classList.add("hidden");
});

downloadZipBtn.addEventListener("click", async () => {
  if (!processedItems.length) return;
  downloadZipBtn.disabled = true;
  downloadZipBtn.textContent = "⏳ ZIP Hazırlanıyor...";

  try {
    const zip = new JSZip();
    for (const item of processedItems) {
      const arrayBuffer = await item.file.arrayBuffer();
      zip.file(item.newName, arrayBuffer);
    }
    const blob = await zip.generateAsync({ type: "blob" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const today = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `adlipdf-${today}.zip`;
    a.click();
    URL.revokeObjectURL(url);
  } finally {
    downloadZipBtn.disabled = false;
    downloadZipBtn.textContent = "📦 Tümünü ZIP İndir";
  }
});

async function handleFiles(files) {
  statusBar.classList.remove("hidden");
  progressFill.style.width = "0%";

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    statusText.textContent = `Çalışma başlığı aranıyor (${i + 1}/${files.length}): ${file.name}`;
    progressFill.style.width = `${Math.round(((i + 0.5) / files.length) * 100)}%`;

    const originalBaseTitle = file.name.replace(/\.pdf$/i, "").trim();

    try {
      const analysis = await analyzePdf(file);
      const item = {
        id: crypto.randomUUID(),
        file,
        originalName: file.name,
        originalBaseTitle,
        workTitle: analysis.title,
        titleSourceNote: analysis.titleSourceNote || "",
        extractedDate: analysis.date,
        dateSource: analysis.dateSource,
        fileModifiedDate: formatDateObj(new Date(file.lastModified)),
        thumbnailUrl: analysis.thumbnailUrl || "",
        previewUrl: analysis.previewUrl || "",
        newName: ""
      };
      item.newName = buildFilename(item);
      processedItems.push(item);
    } catch (err) {
      console.error("PDF okuma hatası:", file.name, err);
      const item = {
        id: crypto.randomUUID(),
        file,
        originalName: file.name,
        originalBaseTitle,
        workTitle: "",
        titleSourceNote: "Okunamadı",
        extractedDate: null,
        dateSource: "Okunamadı",
        fileModifiedDate: formatDateObj(new Date(file.lastModified)),
        thumbnailUrl: "",
        previewUrl: "",
        newName: ""
      };
      item.newName = buildFilename(item);
      processedItems.push(item);
    }

    progressFill.style.width = `${Math.round(((i + 1) / files.length) * 100)}%`;
  }

  ensureUniqueNames();
  renderTable();
  statusText.textContent = `Tamamlandı! ${files.length} dosya işlendi.`;
  setTimeout(() => statusBar.classList.add("hidden"), 2200);
}

async function renderPageToDataUrl(page, scale) {
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport }).promise;
  return { canvas, dataUrl: canvas.toDataURL("image/jpeg", 0.85) };
}

function buildLinesFromTextItems(textContentItems) {
  const rawItems = textContentItems
    .filter((it) => it.str && it.str.trim().length > 0)
    .map((it) => {
      const fontSize = Math.hypot(it.transform[0], it.transform[1]);
      return {
        str: it.str.trim(),
        x: it.transform[4],
        y: it.transform[5],
        fontSize
      };
    });

  rawItems.sort((a, b) => b.y - a.y || a.x - b.x);
  const lines = [];
  for (const item of rawItems) {
    const existingLine = lines.find((l) => Math.abs(l.y - item.y) < 4.5);
    if (existingLine) {
      existingLine.text += " " + item.str;
      existingLine.maxFont = Math.max(existingLine.maxFont, item.fontSize);
      existingLine.minX = Math.min(existingLine.minX, item.x);
    } else {
      lines.push({
        y: item.y,
        minX: item.x,
        text: item.str,
        maxFont: item.fontSize
      });
    }
  }
  return lines.map((l) => ({
    ...l,
    clean: l.text.replace(/\s+/g, " ").trim()
  }));
}

// Dergi künyesi, DOI, ORCID, e-posta, kurum adresi, özet etiketi gibi başlık olmayan satırları elemek için kontrol
function isNoiseOrMetadataLine(text) {
  if (!text) return true;
  const t = text.trim();
  if (t.length < 4) return true;
  if (/^[\d\s./:;-]+$/.test(t)) return true;
  if (/^(sayfa|page|cilt|vol\.?|sayı|no\.?|issue|ss\.?|pp\.?)\s*[:.]?\s*\d+/i.test(t)) return true;
  if (/^(doi|issn|e-?issn|isbn|orcid|http|https|www\.)/i.test(t)) return true;
  if (/10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+/i.test(t)) return true;
  if (/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(t)) return true;
  if (/^(özet|abstract|anahtar kelimeler|keywords|giriş|introduction|kaynakça|references)\s*:?$/i.test(t)) return true;
  if (/^(araştırma makalesi|derleme makalesi|research article|review article)$/i.test(t)) return true;
  if (/(üniversitesi|fakültesi|enstitüsü|yüksekokulu|bakanlığı|müdürlüğü|dergisi|journal|press|university|institute)/i.test(t) && t.length < 75 && !/\b(nedir|nasıl|üzerine|hakkında|incelemesi|analizi|tarihi|mimarisi)\b/i.test(t)) {
    return true;
  }
  // Tamamı büyük harfli kısa yazar adı kalıbı (ör: Özgür YILMAZ, AHMET KAYA)
  const words = t.split(/\s+/);
  if (words.length >= 2 && words.length <= 4 && t.length < 45) {
    const allUpperCount = words.filter((w) => /^[A-ZÇĞİÖŞÜ]{2,}$/.test(w)).length;
    if (allUpperCount === words.length) return true;
  }
  return false;
}

// Çalışmanın asıl konusunu/başlığını seçen skorlama mekanizması
function extractWorkSubjectTitle(lines) {
  const candidates = [];

  for (let idx = 0; idx < lines.length; idx++) {
    const line = lines[idx];
    if (isNoiseOrMetadataLine(line.clean)) continue;

    // Bitişik devam eden başlık satırlarını (aynı punto ve yakın Y) birleştirmeyi dene
    let mergedText = line.clean;
    let avgFont = line.maxFont;
    let consumed = 0;

    for (let j = idx + 1; j < Math.min(lines.length, idx + 4); j++) {
      const nextLine = lines[j];
      if (isNoiseOrMetadataLine(nextLine.clean)) break;
      const yGap = Math.abs(lines[j - 1].y - nextLine.y);
      const fontDiff = Math.abs(nextLine.maxFont - line.maxFont);
      if (yGap < 26 && fontDiff < 2.5 && (mergedText + " " + nextLine.clean).length <= 160) {
        mergedText += " " + nextLine.clean;
        avgFont = Math.max(avgFont, nextLine.maxFont);
        consumed++;
      } else {
        break;
      }
    }

    // Skor hesapla: büyük punto + makul başlık uzunluğu + sayfanın üst/orta kısmında yer alma + künye/kaynakça olmaması
    let score = avgFont * 3;
    if (mergedText.length >= 12 && mergedText.length <= 140) score += 18;
    else if (mergedText.length > 140) score -= 8;

    // İlk sayfanın en üstündeki künye şeridine (ilk 2 satır küçük puntoluysa) hafif ceza
    if (idx <= 1 && avgFont < 11.5) score -= 12;
    if (idx >= 2 && idx <= 16) score += 8;

    // Başlıkta soru/konu/tarih/coğrafya/çalışma anlamı taşıyan ifadeler varsa artı puan
    if (/(üzerine|hakkında|incelemesi|değerlendirmesi|analizi|tarihi|coğrafyası|mimarisi|kültürü|seyyah|seyahat|kiliseler|bölgesi|süreci|araştırması)/i.test(mergedText)) {
      score += 10;
    }

    candidates.push({
      title: mergedText.trim(),
      score,
      idx
    });

    idx += consumed;
  }

  if (!candidates.length) return "";
  candidates.sort((a, b) => b.score - a.score || a.idx - b.idx);
  return candidates[0].title;
}

async function analyzePdf(file) {
  const buffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
  const page = await pdf.getPage(1);

  let thumbnailUrl = "";
  let previewUrl = "";
  let renderedCanvas = null;

  try {
    const thumb = await renderPageToDataUrl(page, 0.45);
    thumbnailUrl = thumb.dataUrl;
    const big = await renderPageToDataUrl(page, 1.35);
    previewUrl = big.dataUrl;
    renderedCanvas = big.canvas;
  } catch (renderErr) {
    console.warn("Sayfa görüntüsü oluşturulamadı:", file.name, renderErr);
  }

  const textContent = await page.getTextContent();
  const lines = buildLinesFromTextItems(textContent.items);
  let fullText = lines.map((l) => l.clean).join("\n");
  let workTitle = extractWorkSubjectTitle(lines);
  let titleSourceNote = workTitle ? "Sayfa Metni" : "";

  // Eğer seçilebilir metinden çalışma başlığı çıkarılamazsa veya sayfa görsel/tarama ağırlıklıysa OCR dene
  if ((!workTitle || fullText.trim().length < 25) && enableOcrCheckbox.checked && window.Tesseract) {
    statusText.textContent = `Çalışma başlığı için OCR okunuyor: ${file.name}...`;
    const ocrSource = renderedCanvas || (await renderPageToDataUrl(page, 2.0)).canvas;
    const ocrResult = await Tesseract.recognize(ocrSource, "tur+eng");
    const ocrText = ocrResult.data.text || "";
    if (ocrText.trim().length > fullText.trim().length) {
      fullText = ocrText;
    }

    // OCR satırlarını üstten alta sıralayıp gürültü satırlarını atlayarak başlık adayı bul
    const ocrLines = ocrText
      .split("\n")
      .map((t, i) => ({
        y: 1000 - i * 18,
        minX: 50,
        maxFont: 14,
        clean: t.replace(/\s+/g, " ").trim()
      }))
      .filter((l) => l.clean.length > 2);

    const ocrTitle = extractWorkSubjectTitle(ocrLines);
    if (ocrTitle) {
      workTitle = ocrTitle;
      titleSourceNote = "OCR Başlık";
    }
  }

  let detectedDate = extractDateFromText(fullText);
  let dateSource = detectedDate ? "Belge İçeriği" : "Bulunamadı";

  if (!detectedDate) {
    try {
      const meta = await pdf.getMetadata();
      const rawMetaDate = meta?.info?.CreationDate || meta?.info?.ModDate;
      if (rawMetaDate) {
        const parsedMeta = parsePdfMetaDate(rawMetaDate);
        if (parsedMeta) {
          detectedDate = parsedMeta;
          dateSource = "PDF Metadata";
        }
      }
    } catch (_) {}
  }

  return {
    title: workTitle,
    titleSourceNote,
    date: detectedDate,
    dateSource,
    thumbnailUrl,
    previewUrl
  };
}

function extractDateFromText(text) {
  if (!text) return null;

  const isoMatch = text.match(/\b(20\d{2}|19\d{2})[-./](0?[1-9]|1[0-2])[-./](0?[1-9]|[12]\d|3[01])\b/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2].padStart(2, "0")}-${isoMatch[3].padStart(2, "0")}`;
  }

  const dmyMatch = text.match(/\b(0?[1-9]|[12]\d|3[01])[-./](0?[1-9]|1[0-2])[-./](20\d{2}|19\d{2})\b/);
  if (dmyMatch) {
    return `${dmyMatch[3]}-${dmyMatch[2].padStart(2, "0")}-${dmyMatch[1].padStart(2, "0")}`;
  }

  const trMonths = {
    ocak: "01",
    şubat: "02",
    subat: "02",
    mart: "03",
    nisan: "04",
    mayıs: "05",
    mayis: "05",
    haziran: "06",
    temmuz: "07",
    ağustos: "08",
    agustos: "08",
    eylül: "09",
    eylul: "09",
    ekim: "10",
    kasım: "11",
    kasim: "11",
    aralık: "12",
    aralik: "12"
  };

  const trRegex = new RegExp(
    `\\b(0?[1-9]|[12]\\d|3[01])\\s+(${Object.keys(trMonths).join("|")})\\s+(20\\d{2}|19\\d{2})\\b`,
    "i"
  );
  const trMatch = text.match(trRegex);
  if (trMatch) {
    const day = trMatch[1].padStart(2, "0");
    const month = trMonths[trMatch[2].toLocaleLowerCase("tr-TR")];
    const year = trMatch[3];
    if (month) return `${year}-${month}-${day}`;
  }

  return null;
}

function parsePdfMetaDate(metaStr) {
  const m = metaStr.match(/D:(\d{4})(\d{2})(\d{2})/);
  if (!m) return null;
  return `${m[1]}-${m[2]}-${m[3]}`;
}

function formatDateObj(dateObj) {
  if (isNaN(dateObj.getTime())) return new Date().toISOString().slice(0, 10);
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, "0");
  const d = String(dateObj.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function sanitizeFilename(name) {
  const maxLen = parseInt(maxLengthInput.value, 10) || 95;
  return name
    .replace(/[\\/:*?"<>|\r\n\t]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen)
    .trim();
}

function getEffectiveTitle(item) {
  const mode = titleSourceSelect.value;
  if (mode === "keepOriginal") {
    return item.originalBaseTitle || item.workTitle || "Isimsiz_Calisma";
  }
  if (mode === "workSubjectOrOriginal") {
    return item.workTitle || item.originalBaseTitle || "Isimsiz_Calisma";
  }
  // workSubject (varsayılan: PDF içindeki çalışmanın başlığı/konusu)
  return item.workTitle || item.originalBaseTitle || "Isimsiz_Calisma";
}

function buildFilename(item) {
  const format = formatSelect.value;
  const fallback = dateFallback.value;

  let activeDate = item.extractedDate;
  if (!activeDate) {
    if (fallback === "fileDate") activeDate = item.fileModifiedDate;
    else if (fallback === "today") activeDate = formatDateObj(new Date());
    else activeDate = "";
  }

  const cleanTitle = sanitizeFilename(getEffectiveTitle(item)) || "Isimsiz_Calisma";

  if (!activeDate || format === "only-title") {
    return `${cleanTitle}.pdf`;
  }

  switch (format) {
    case "date_title":
      return `${activeDate}_${cleanTitle.replace(/\s+/g, "_")}.pdf`;
    case "title-date":
      return `${cleanTitle} - ${activeDate}.pdf`;
    case "date-title":
    default:
      return `${activeDate} - ${cleanTitle}.pdf`;
  }
}

function ensureUniqueNames() {
  const seen = new Map();
  for (const item of processedItems) {
    const base = item.newName.replace(/\.pdf$/i, "");
    const key = base.toLowerCase();
    if (!seen.has(key)) {
      seen.set(key, 1);
      item.newName = `${base}.pdf`;
    } else {
      const count = seen.get(key) + 1;
      seen.set(key, count);
      item.newName = `${base} (${count}).pdf`;
    }
  }
}

function renderTable() {
  fileCountEl.textContent = processedItems.length;
  if (!processedItems.length) {
    resultsCard.classList.add("hidden");
    return;
  }

  resultsCard.classList.remove("hidden");
  resultsBody.innerHTML = "";

  for (const item of processedItems) {
    const tr = document.createElement("tr");
    const effectiveTitle = getEffectiveTitle(item);
    const noteText = item.workTitle
      ? (item.titleSourceNote || "Çalışma Başlığı")
      : "Başlık bulunamadı, dosya adı kullanıldı";

    const activeDateDisplay = item.extractedDate
      ? `<span class="badge">${item.extractedDate}</span><br><small class="hint">${item.dateSource}</small>`
      : `<span class="badge badge-warn">Yok</span><br><small class="hint">Yedek: ${item.fileModifiedDate}</small>`;

    const thumbHtml = item.thumbnailUrl
      ? `<img src="${item.thumbnailUrl}" alt="${escapeHtml(item.originalName)} ilk sayfa" class="page-thumb" data-id="${item.id}" title="Büyük önizleme için tıklayın" />`
      : `<div class="thumb-placeholder">Önizleme yok</div>`;

    tr.innerHTML = `
      <td>${thumbHtml}</td>
      <td><small class="orig-name">${escapeHtml(item.originalName)}</small></td>
      <td>${activeDateDisplay}</td>
      <td>
        <span class="title-cell">${escapeHtml(effectiveTitle)}</span>
        <small class="hint">${escapeHtml(noteText)}</small>
      </td>
      <td>
        <input type="text" class="rename-input" value="${escapeHtml(item.newName)}" data-id="${item.id}" />
      </td>
      <td class="action-cell">
        <button class="btn btn-primary btn-sm single-dl-btn" data-id="${item.id}" title="Tekil İndir">⬇️</button>
        <button class="btn btn-danger btn-sm remove-btn" data-id="${item.id}" title="Listeden Çıkar">✕</button>
      </td>
    `;

    resultsBody.appendChild(tr);
  }

  document.querySelectorAll(".page-thumb").forEach((img) => {
    img.addEventListener("click", (e) => {
      const target = processedItems.find((i) => i.id === e.currentTarget.dataset.id);
      if (target && (target.previewUrl || target.thumbnailUrl)) {
        openPreviewModal(`${target.newName} — 1. Sayfa (${APP_VERSION})`, target.previewUrl || target.thumbnailUrl);
      }
    });
  });

  document.querySelectorAll(".rename-input").forEach((input) => {
    input.addEventListener("change", (e) => {
      const target = processedItems.find((i) => i.id === e.target.dataset.id);
      if (target) {
        let val = e.target.value.trim();
        if (!val.toLowerCase().endsWith(".pdf")) val += ".pdf";
        target.newName = val;
        e.target.value = val;
      }
    });
  });

  document.querySelectorAll(".single-dl-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      const target = processedItems.find((i) => i.id === e.currentTarget.dataset.id);
      if (!target) return;
      const url = URL.createObjectURL(target.file);
      const a = document.createElement("a");
      a.href = url;
      a.download = target.newName;
      a.click();
      URL.revokeObjectURL(url);
    });
  });

  document.querySelectorAll(".remove-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      processedItems = processedItems.filter((i) => i.id !== e.currentTarget.dataset.id);
      renderTable();
    });
  });
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

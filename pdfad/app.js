const APP_NAME = "TopluPDF İsimlendir";
const APP_VERSION = "v1.7.4";

const JSZIP_CDN = "https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js";
const TESSERACT_CDN = "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";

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

// Dinamik kütüphane yükleyiciler (yalnızca gerektiğinde yüklenir)
const loadedScripts = new Map();
function loadExternalScript(src) {
  if (loadedScripts.has(src)) return loadedScripts.get(src);
  const promise = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      resolve();
      return;
    }
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      loadedScripts.delete(src);
      reject(new Error(`Betik yüklenemedi: ${src}`));
    };
    document.head.appendChild(script);
  });
  loadedScripts.set(src, promise);
  return promise;
}

// Tekil OCR worker havuzu ve sıralı OCR kilidi
let sharedOcrWorkerPromise = null;
let ocrQueueTail = Promise.resolve();

async function getOcrWorker() {
  if (!sharedOcrWorkerPromise) {
    sharedOcrWorkerPromise = (async () => {
      await loadExternalScript(TESSERACT_CDN);
      if (!window.Tesseract) throw new Error("Tesseract yüklenemedi");
      const worker = await Tesseract.createWorker("tur+eng");
      return worker;
    })().catch((err) => {
      sharedOcrWorkerPromise = null;
      throw err;
    });
  }
  return sharedOcrWorkerPromise;
}

function runOcrSerialized(canvas) {
  const task = ocrQueueTail.then(async () => {
    const worker = await getOcrWorker();
    return worker.recognize(canvas);
  });
  ocrQueueTail = task.catch(() => {});
  return task;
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
const cancelBtn = document.getElementById("cancelBtn");
const replaceFind = document.getElementById("replaceFind");
const replaceWith = document.getElementById("replaceWith");
const bulkReplaceBtn = document.getElementById("bulkReplaceBtn");
const toggleDuplicatesBtn = document.getElementById("toggleDuplicatesBtn");
const removeDuplicatesKeepFirstBtn = document.getElementById("removeDuplicatesKeepFirstBtn");
const removeDuplicatesKeepCleanBtn = document.getElementById("removeDuplicatesKeepCleanBtn");
const downloadReportBtn = document.getElementById("downloadReportBtn");
const resultSummary = document.getElementById("resultSummary");

const previewModal = document.getElementById("previewModal");
const modalBackdrop = document.getElementById("modalBackdrop");
const closeModalBtn = document.getElementById("closeModalBtn");
const modalTitle = document.getElementById("modalTitle");
const modalImage = document.getElementById("modalImage");
const prevPageBtn = document.getElementById("prevPageBtn");
const nextPageBtn = document.getElementById("nextPageBtn");
const previewPageLabel = document.getElementById("previewPageLabel");
let previewItemId = null;
let previewPageNumber = 1;

let processedItems = [];
let cancelRequested = false;
let isProcessing = false;
let showOnlyDuplicates = false;

async function openPreviewModal(item, pageNumber = 1) {
  if (!item) return;
  previewItemId = item.id;
  previewPageNumber = Math.max(1, Math.min(item.pageCount || 1, pageNumber));
  previewModal.classList.remove("hidden");
  modalTitle.textContent = item.newName;
  previewPageLabel.textContent = `${previewPageNumber} / ${item.pageCount || 1}`;
  prevPageBtn.disabled = previewPageNumber <= 1;
  nextPageBtn.disabled = previewPageNumber >= (item.pageCount || 1);
  modalImage.alt = `${item.originalName} ${previewPageNumber}. sayfa`;
  modalImage.src = previewPageNumber === 1 && item.thumbnailUrl ? item.thumbnailUrl : "";

  try {
    if (previewPageNumber === 1 && item.previewUrl) {
      modalImage.src = item.previewUrl;
      return;
    }
    const pdf = await pdfjsLib.getDocument({ data: await item.file.arrayBuffer() }).promise;
    const page = await pdf.getPage(previewPageNumber);
    const rendered = await renderPageToDataUrl(page, 1.25);
    if (previewPageNumber === 1) {
      item.previewUrl = rendered.dataUrl;
    }
    if (previewItemId === item.id) {
      modalImage.src = rendered.dataUrl;
    }
    try { await pdf.destroy(); } catch (_) {}
  } catch (err) {
    console.error("Sayfa önizlemesi açılamadı:", err);
    if (!modalImage.src) {
      modalTitle.textContent = "Sayfa önizlemesi oluşturulamadı";
    }
  }
}

function closePreviewModal() {
  previewModal.classList.add("hidden");
  modalImage.src = "";
  previewItemId = null;
}

prevPageBtn.addEventListener("click", () => {
  const item = processedItems.find((entry) => entry.id === previewItemId);
  if (item && previewPageNumber > 1) openPreviewModal(item, previewPageNumber - 1);
});
nextPageBtn.addEventListener("click", () => {
  const item = processedItems.find((entry) => entry.id === previewItemId);
  if (item && previewPageNumber < item.pageCount) openPreviewModal(item, previewPageNumber + 1);
});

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
  const files = Array.from(e.dataTransfer.files).filter(isPdfFile);
  if (files.length) handleFiles(files);
});

fileInput.addEventListener("change", (e) => {
  const files = Array.from(e.target.files).filter(isPdfFile);
  if (files.length) handleFiles(files);
  fileInput.value = "";
});

function applyCurrentRulesToAll() {
  processedItems = processedItems.map((item) => ({
    ...item,
    newName: item.keepOriginalName ? ensurePdfExtension(item.originalName) : buildFilename(item)
  }));
  ensureUniqueNames();
  renderTable();
}

function isPdfFile(file) {
  return file && (file.type === "application/pdf" || /\.pdf$/i.test(file.name));
}

reprocessBtn.addEventListener("click", applyCurrentRulesToAll);
cancelBtn.addEventListener("click", () => {
  cancelRequested = true;
  cancelBtn.disabled = true;
  statusText.textContent = "Durdurma isteği alındı; aktif dosyalar tamamlanıyor...";
});
bulkReplaceBtn.addEventListener("click", () => {
  const find = replaceFind.value;
  if (!find) {
    replaceFind.focus();
    return;
  }
  processedItems.forEach((item) => {
    if (item.keepOriginalName) return;
    const raw = item.newName.replace(/\.pdf$/i, "");
    item.newName = `${raw.split(find).join(replaceWith.value)}.pdf`;
  });
  ensureUniqueNames();
  renderTable();
});

toggleDuplicatesBtn.addEventListener("click", () => {
  showOnlyDuplicates = !showOnlyDuplicates;
  toggleDuplicatesBtn.classList.toggle("active", showOnlyDuplicates);
  toggleDuplicatesBtn.textContent = showOnlyDuplicates ? "📋 Tüm Dosyaları Göster" : "🔍 Sadece Kopyaları Göster";
  renderTable();
});

removeDuplicatesKeepFirstBtn.addEventListener("click", () => {
  removeDuplicatesByStrategy("first");
});

removeDuplicatesKeepCleanBtn.addEventListener("click", () => {
  removeDuplicatesByStrategy("cleanest");
});

downloadReportBtn.addEventListener("click", downloadCsvReport);
titleSourceSelect.addEventListener("change", applyCurrentRulesToAll);
formatSelect.addEventListener("change", applyCurrentRulesToAll);
dateFallback.addEventListener("change", applyCurrentRulesToAll);
maxLengthInput.addEventListener("change", applyCurrentRulesToAll);

clearBtn.addEventListener("click", () => {
  if (isProcessing) {
    alert("Önce devam eden işlemi durdurun.");
    return;
  }
  processedItems = [];
  showOnlyDuplicates = false;
  toggleDuplicatesBtn.classList.remove("active");
  toggleDuplicatesBtn.textContent = "🔍 Sadece Kopyaları Göster";
  resultsBody.innerHTML = "";
  resultsCard.classList.add("hidden");
});

downloadZipBtn.addEventListener("click", async () => {
  if (!processedItems.length || downloadZipBtn.disabled) return;
  downloadZipBtn.disabled = true;
  downloadZipBtn.textContent = "⏳ ZIP Hazırlanıyor...";
  try {
    await loadExternalScript(JSZIP_CDN);
    const zip = new JSZip();
    const names = new Set();
    const entries = processedItems.map((item) => ({
      item,
      name: uniqueDownloadName(item.keepOriginalName ? item.originalName : item.newName, names)
    }));

    for (let i = 0; i < entries.length; i++) {
      const { item, name } = entries[i];
      zip.file(name, item.file, { compression: "STORE" });
    }

    statusBar.classList.remove("hidden");
    statusText.textContent = `ZIP arşivi oluşturuluyor (${entries.length} PDF)...`;
    const blob = await zip.generateAsync(
      { type: "blob", compression: "STORE" },
      (meta) => {
        progressFill.style.width = `${Math.round(meta.percent)}%`;
      }
    );

    triggerDownload(blob, `toplupdf-isimlendir-${formatDateObj(new Date())}.zip`);
    statusText.textContent = `${entries.length} PDF ZIP arşivine eklendi.`;
    setTimeout(() => statusBar.classList.add("hidden"), 3000);
  } catch (err) {
    console.error("ZIP oluşturma hatası:", err);
    alert(`ZIP oluşturulamadı: ${err.message || err}`);
  } finally {
    downloadZipBtn.disabled = false;
    downloadZipBtn.textContent = "📦 Tümünü ZIP İndir";
  }
});

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function uniqueDownloadName(requestedName, seen) {
  const safe = ensurePdfExtension(requestedName);
  const base = safe.replace(/\.pdf$/i, "");
  let candidate = `${base}.pdf`;
  let n = 2;
  while (seen.has(candidate.toLocaleLowerCase("tr-TR"))) candidate = `${base} (${n++}).pdf`;
  seen.add(candidate.toLocaleLowerCase("tr-TR"));
  return candidate;
}

function ensurePdfExtension(name) {
  let value = String(name || "Belge").trim().replace(/[\\/:*?"<>|\r\n\t]+/g, " ").replace(/\s+/g, " ");
  value = value.replace(/(?:\.pdf)+$/i, "").trim() || "Belge";
  return `${value}.pdf`;
}

function downloadCsvReport() {
  const rows = [["Mevcut dosya adı", "Yeni dosya adı", "Orijinal isim korundu", "Tespit edilen başlık", "Başlık kaynağı", "Tarih", "Tarih kaynağı", "Sayfa sayısı", "Kopya Durumu"]];
  processedItems.forEach((item) =>
    rows.push([
      item.originalName,
      item.newName,
      item.keepOriginalName ? "Evet" : "Hayır",
      item.workTitle || "",
      item.titleSourceNote || "",
      item.extractedDate || "",
      item.dateSource || "",
      item.pageCount || "",
      item.duplicateGroupSize > 1 ? `Aynı içerik (${item.duplicateReason}: ${item.duplicateGroupSize} dosya)` : "Tekil"
    ])
  );
  const csv = "\uFEFF" + rows.map((row) => row.map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`).join(";")).join("\r\n");
  triggerDownload(new Blob([csv], { type: "text/csv;charset=utf-8" }), `toplupdf-rapor-${formatDateObj(new Date())}.csv`);
}

// Aynı içerik tespiti (birebir dosya özeti veya normalize metin parmak izi)
function getItemContentSignature(item) {
  if (item.textFingerprint && item.textFingerprint.length >= 24) {
    return { key: `txt:${item.textFingerprint}`, reason: "Aynı metin içeriği" };
  }
  if (item.fileHash) {
    return { key: `sha:${item.fileHash}`, reason: "Birebir aynı dosya" };
  }
  return { key: `id:${item.id}`, reason: "" };
}

function recomputeDuplicateGroups() {
  const groups = new Map();
  for (const item of processedItems) {
    const sig = getItemContentSignature(item);
    item.contentSignature = sig.key;
    item.duplicateReason = sig.reason;
    if (!groups.has(sig.key)) groups.set(sig.key, []);
    groups.get(sig.key).push(item);
  }

  // Aynı fileHash olup textFingerprint farklı düşen nadir durumları da birleştir
  const hashGroups = new Map();
  for (const item of processedItems) {
    if (!item.fileHash) continue;
    if (!hashGroups.has(item.fileHash)) hashGroups.set(item.fileHash, []);
    hashGroups.get(item.fileHash).push(item);
  }
  for (const [hash, list] of hashGroups.entries()) {
    if (list.length > 1) {
      const mergedKey = `sha:${hash}`;
      groups.set(mergedKey, list);
      for (const it of list) {
        it.contentSignature = mergedKey;
        it.duplicateReason = "Birebir aynı dosya";
      }
    }
  }

  for (const item of processedItems) {
    const siblings = groups.get(item.contentSignature) || [item];
    item.duplicateGroupSize = siblings.length;
    item.duplicateIndex = siblings.indexOf(item) + 1;
    item.duplicatePeers = siblings
      .filter((other) => other.id !== item.id)
      .map((other) => other.originalName);
  }
}

function scoreItemCleanliness(item) {
  let s = 0;
  if (item.workTitle && isPlausibleTitle(item.workTitle)) s += 50;
  if (item.extractedDate) s += 20;
  if (item.titleSourceNote && !item.titleSourceNote.startsWith("OCR")) s += 10;
  if (item.workTitle && item.workTitle.length >= 15 && item.workTitle.length <= 120) s += 10;
  return s;
}

function removeDuplicatesByStrategy(strategy) {
  recomputeDuplicateGroups();
  const seenGroup = new Map();
  if (strategy === "cleanest") {
    for (const item of processedItems) {
      if (item.duplicateGroupSize <= 1) continue;
      const prev = seenGroup.get(item.contentSignature);
      if (!prev || scoreItemCleanliness(item) > scoreItemCleanliness(prev)) {
        seenGroup.set(item.contentSignature, item);
      }
    }
  } else {
    for (const item of processedItems) {
      if (item.duplicateGroupSize <= 1) continue;
      if (!seenGroup.has(item.contentSignature)) {
        seenGroup.set(item.contentSignature, item);
      }
    }
  }

  const before = processedItems.length;
  processedItems = processedItems.filter((item) => {
    if (item.duplicateGroupSize <= 1) return true;
    const keeper = seenGroup.get(item.contentSignature);
    return keeper && keeper.id === item.id;
  });

  const removed = before - processedItems.length;
  showOnlyDuplicates = false;
  toggleDuplicatesBtn.classList.remove("active");
  toggleDuplicatesBtn.textContent = "🔍 Sadece Kopyaları Göster";
  ensureUniqueNames();
  renderTable();
  if (removed > 0) {
    statusBar.classList.remove("hidden");
    statusText.textContent = `${removed} adet aynı içerikli kopya PDF listeden çıkarıldı.`;
    setTimeout(() => statusBar.classList.add("hidden"), 3200);
  }
}

async function handleFiles(files) {
  if (isProcessing) {
    alert("Bir dosya grubu hâlihazırda işleniyor. Bitmesini veya durdurulmasını bekleyin.");
    return;
  }
  const validFiles = files.filter(isPdfFile);
  if (!validFiles.length) return;

  isProcessing = true;
  cancelRequested = false;
  cancelBtn.disabled = false;
  statusBar.classList.remove("hidden");
  progressFill.style.width = "0%";

  const total = validFiles.length;
  const resultsSlots = new Array(total).fill(null);
  let nextIndex = 0;
  let completed = 0;

  // Sistem donmasını önlemek için eşzamanlı işçi sayısını kontrollü tut
  const concurrency = Math.min(3, Math.max(2, Math.floor((navigator.hardwareConcurrency || 4) / 2)));

  async function processSingleFile(index) {
    const file = validFiles[index];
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
        titlePage: analysis.titlePage || 1,
        extractedDate: analysis.date,
        dateSource: analysis.dateSource,
        fileHash: analysis.fileHash || "",
        textFingerprint: analysis.textFingerprint || "",
        fileModifiedDate: formatDateObj(new Date(file.lastModified)),
        pageCount: analysis.pageCount || 0,
        thumbnailUrl: analysis.thumbnailUrl || "",
        previewUrl: "",
        keepOriginalName: false,
        newName: ""
      };
      item.newName = buildFilename(item);
      resultsSlots[index] = item;
    } catch (err) {
      console.error("PDF okuma hatası:", file.name, err);
      const item = {
        id: crypto.randomUUID(),
        file,
        originalName: file.name,
        originalBaseTitle,
        workTitle: "",
        titleSourceNote: "Okunamadı",
        titlePage: 1,
        extractedDate: null,
        dateSource: "Okunamadı",
        fileHash: "",
        textFingerprint: "",
        fileModifiedDate: formatDateObj(new Date(file.lastModified)),
        pageCount: 0,
        thumbnailUrl: "",
        previewUrl: "",
        keepOriginalName: false,
        newName: ""
      };
      item.newName = buildFilename(item);
      resultsSlots[index] = item;
    } finally {
      completed++;
      statusText.textContent = `Analiz ediliyor (${completed}/${total}): ${file.name}`;
      progressFill.style.width = `${Math.round((completed / total) * 100)}%`;
    }
  }

  try {
    const workers = Array.from({ length: Math.min(concurrency, total) }, async () => {
      while (!cancelRequested) {
        const current = nextIndex++;
        if (current >= total) break;
        await processSingleFile(current);
      }
    });
    await Promise.all(workers);

    for (const item of resultsSlots) {
      if (item) processedItems.push(item);
    }
  } finally {
    ensureUniqueNames();
    renderTable();
    isProcessing = false;
    cancelBtn.disabled = false;
    const dupCount = processedItems.filter((it) => it.duplicateGroupSize > 1).length;
    statusText.textContent = cancelRequested
      ? `İşlem durduruldu. ${completed} dosya işlendi.`
      : dupCount > 0
        ? `Tamamlandı! ${completed} dosya işlendi (${dupCount} aynı içerikli kopya tespit edildi).`
        : `Tamamlandı! ${completed} dosya işlendi.`;
    setTimeout(() => statusBar.classList.add("hidden"), 4000);
  }
}

async function renderPageToDataUrl(page, scale, topRatio = 1) {
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { alpha: false });
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height * topRatio));
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport }).promise;
  return { canvas, dataUrl: canvas.toDataURL("image/jpeg", 0.78) };
}

/**
 * PDF metin katmanından veya OCR'dan gelen kopuk harfleri/boşlukları derli toplu hale getirir.
 */
function normalizeSpacingArtifacts(text) {
  let s = String(text || "").replace(/\s+/g, " ").trim();
  if (!s) return "";

  for (let i = 0; i < 5; i++) {
    s = s.replace(/([\p{L}]{2,})\s+([\p{L}])\s+([\p{L}]{2,})/gu, "$1$2$3");
    s = s.replace(/([\p{L}]{2,})\s+([\p{L}])\b/gu, (match, prev, single) => {
      if (/^[oa]$/i.test(single)) return match;
      return prev + single;
    });
  }

  for (let i = 0; i < 4; i++) {
    s = s.replace(/\b([\p{L}])\s+([\p{L}]{2,})/gu, (match, single, next) => {
      if (/^[oa]$/i.test(single)) return match;
      return single + next;
    });
  }

  s = s.replace(/([\p{L}]{3,}(?:ğı|ği|ğu|ğü|sı|si|su|sü|nı|ni|nu|nü|yı|yi|yu|yü))(olan|olarak|için|ile|ve|veya|ya|da|de|hakkında|üzerine|arasında|sonra|önce|kadar|gibi|büyük|yeni|eski|tarihi|türk)\b/giu, "$1 $2");

  s = s.replace(/\s+([,.;:!?])/g, "$1");
  s = s.replace(/([,;:])([^\s\d”’'")\]])/g, "$1 $2");
  s = s.replace(/(['’])\s+([\p{L}])/gu, "$1$2");

  return s.replace(/\s+/g, " ").trim();
}

function buildLinesFromTextItems(textContentItems, pageHeight = 842) {
  const rawItems = textContentItems
    .filter((it) => it.str && it.str.trim().length > 0)
    .map((it) => {
      const fontSize = Math.hypot(it.transform[0], it.transform[1]);
      return {
        str: it.str.trim(),
        x: it.transform[4],
        y: it.transform[5],
        width: it.width || (it.str.trim().length * fontSize * 0.48),
        fontSize
      };
    });

  rawItems.sort((a, b) => b.y - a.y || a.x - b.x);
  const lines = [];
  for (const item of rawItems) {
    const existingLine = lines.find((l) => Math.abs(l.y - item.y) < 4.5);
    if (existingLine) {
      const gap = item.x - existingLine.lastX;
      const spaceThreshold = Math.max(2.6, item.fontSize * 0.24);
      const joiner = gap < spaceThreshold ? "" : " ";
      existingLine.text += joiner + item.str;
      existingLine.lastX = Math.max(existingLine.lastX, item.x + item.width);
      existingLine.maxFont = Math.max(existingLine.maxFont, item.fontSize);
      existingLine.minX = Math.min(existingLine.minX, item.x);
    } else {
      lines.push({
        y: item.y,
        minX: item.x,
        lastX: item.x + item.width,
        text: item.str,
        maxFont: item.fontSize,
        relY: pageHeight > 0 ? 1 - (item.y / pageHeight) : 0.5
      });
    }
  }
  return lines.map((l) => ({
    ...l,
    clean: normalizeSpacingArtifacts(l.text)
  }));
}

function cleanOcrTitleText(text) {
  const raw = String(text || "").replace(/[|\\_~=<>]+/g, " ").replace(/[“”‘’]/g, "'");
  const allowedShort = new Set([
    "ve", "ile", "ya", "da", "de", "ki", "bu", "bir", "the", "of", "and", "in", "on",
    "to", "for", "by", "is", "an", "at", "or", "по", "из", "на", "и", "в", "к", "от"
  ]);
  const normalizedRaw = normalizeSpacingArtifacts(raw);
  const tokens = normalizedRaw.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || [];
  const cleaned = [];
  for (const token of tokens) {
    const letters = (token.match(/[\p{L}]/gu) || []).length;
    const digits = (token.match(/[\p{N}]/gu) || []).length;
    const lower = token.toLocaleLowerCase("tr-TR");
    if (digits && !letters) {
      if (token.length <= 4) cleaned.push(token);
      continue;
    }
    if (letters < 2) continue;
    if (letters === 2 && !allowedShort.has(lower)) continue;
    if (letters >= 3) {
      if (!/[aeıioöuüâîûəёаеиоуыэюя]/iu.test(token)) continue;
    }
    cleaned.push(token);
  }
  return normalizeSpacingArtifacts(cleaned.join(" "));
}

function isPlausibleTitle(text) {
  const value = String(text || "").trim();
  if (value.length < 9 || value.length > 180) return false;
  if (isNoiseOrMetadataLine(value)) return false;

  const letters = (value.match(/[\p{L}]/gu) || []).length;
  const visible = (value.match(/[\p{L}\p{N}]/gu) || []).length;
  const tokens = value.split(/\s+/).filter(Boolean);
  const meaningful = tokens.filter((token) => {
    const n = (token.match(/[\p{L}]/gu) || []).length;
    return n >= 3 || (n === 2 && /^(ve|ile|ya|da|de|ki|bu|bir|the|of|and|in|on|to|по|из|на|и|в)$/iu.test(token));
  });
  if (letters < 8 || !visible || letters / visible < 0.68) return false;
  if (tokens.length < 2 || meaningful.length < 2) return false;
  if (meaningful.length / tokens.length < 0.55) return false;
  if (/[\p{S}]{2,}/u.test(value)) return false;

  const sentenceBreaks = value.match(/[.!?]\s+[\p{Lu}]/gu) || [];
  if (sentenceBreaks.length >= 1) return false;
  if (/[.!?]$/.test(value) && tokens.length > 10) return false;
  if (/^[\p{Ll}]/u.test(value)) return false;

  return true;
}

function isNoiseOrMetadataLine(text) {
  if (!text) return true;
  const t = text.trim();
  if (t.length < 4) return true;
  if (/^[\d\s./:;-]+$/.test(t)) return true;
  if (/\.{4,}/.test(t)) return true;
  if (/^(sayfa|page|cilt|vol\.?|sayı|no\.?|issue|ss\.?|pp\.?)\s*[:.]?\s*\d+/i.test(t)) return true;
  if (/^(doi|issn|e-?issn|isbn|orcid|http|https|www\.)/i.test(t)) return true;
  if (/10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+/i.test(t)) return true;
  if (/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(t)) return true;
  if (/^(özet|abstract|anahtar kelimeler|keywords|giriş|introduction|kaynakça|references|içindekiler|contents)\s*:?$/i.test(t)) return true;
  if (/^(araştırma makalesi|derleme makalesi|research article|review article|kitap incelemesi|book review)$/i.test(t)) return true;

  if (/(jüri üyeleri|tarafından kabul edil|kabul edilmiştir|enstitü yönetim kurulu|sayılı kararıyla|anabilim dalı|ana bilim dalı|bilim dalı|sosyal bilimler enstitüsü|fen bilimleri enstitüsü|eğitim bilimleri enstitüsü|sağlık bilimleri enstitüsü|yüksek lisans tezi|doktora tezi|danışman|tez savunma|editorial board|head of foreign|public,\s*media relations|publication and utilization department|all rights reserved|her hakkı saklıdır)/i.test(t)) {
    return true;
  }

  if (/(üniversitesi|fakültesi|enstitüsü|yüksekokulu|bakanlığı|müdürlüğü|dergisi|journal|press|university|institute|öğretim görevlisi|öğretim üyesi|prof\.?\s*dr|doç\.?\s*dr|dr\.?\s*öğr)\b/i.test(t) && t.length < 110 && !/\b(nedir|nasıl|üzerine|hakkında|incelemesi|analizi|tarihi|mimarisi|menşei)\b/i.test(t)) {
    return true;
  }

  const words = t.split(/\s+/);
  if (words.length >= 2 && words.length <= 3 && t.length < 36) {
    const looksLikePersonName = words.every((w, i) =>
      i < words.length - 1
        ? /^[\p{Lu}][\p{Ll}çğıöşü]+$/u.test(w)
        : /^[\p{Lu}ÇĞİÖŞÜ]{2,}$/u.test(w)
    );
    if (looksLikePersonName) return true;
  }

  return false;
}

function extractWorkSubjectTitle(lines, pageNo = 1) {
  if (!lines || !lines.length) return "";
  const candidates = [];

  const bodyFonts = lines.map((l) => l.maxFont).filter((f) => f > 6);
  const maxPageFont = bodyFonts.length ? Math.max(...bodyFonts) : 12;

  for (let idx = 0; idx < lines.length; idx++) {
    const line = lines[idx];
    if (isNoiseOrMetadataLine(line.clean)) continue;
    if (pageNo === 1 && typeof line.relY === "number" && line.relY > 0.65) continue;

    let mergedText = line.clean;
    let avgFont = line.maxFont;
    let consumed = 0;

    for (let j = idx + 1; j < Math.min(lines.length, idx + 4); j++) {
      const nextLine = lines[j];
      if (isNoiseOrMetadataLine(nextLine.clean)) break;
      const yGap = Math.abs(lines[j - 1].y - nextLine.y);
      const fontDiff = Math.abs(nextLine.maxFont - line.maxFont);
      if (yGap < 28 && fontDiff < 2.2 && (mergedText + " " + nextLine.clean).length <= 155) {
        mergedText = normalizeSpacingArtifacts(mergedText + " " + nextLine.clean);
        avgFont = Math.max(avgFont, nextLine.maxFont);
        consumed++;
      } else {
        break;
      }
    }

    if (!isPlausibleTitle(mergedText)) continue;

    let score = avgFont * 4.2;
    if (avgFont >= maxPageFont * 0.92) score += 24;
    if (mergedText.length >= 14 && mergedText.length <= 135) score += 16;
    else if (mergedText.length > 135) score -= 10;

    if (typeof line.relY === "number") {
      if (line.relY >= 0.08 && line.relY <= 0.55) score += 22;
      else if (line.relY > 0.55 && line.relY <= 0.65) score += 4;
      else if (line.relY > 0.65) score -= 25;
    }

    const upperLetters = (mergedText.match(/[\p{Lu}]/gu) || []).length;
    const allLetters = (mergedText.match(/[\p{L}]/gu) || []).length;
    if (allLetters > 10 && upperLetters / allLetters > 0.85 && mergedText.split(/\s+/).length >= 3) {
      score += 18;
    }

    if (/(üzerine|hakkında|incelemesi|değerlendirmesi|analizi|tarihi|coğrafyası|mimarisi|kültürü|seyyah|seyahat|kiliseler|bölgesi|süreci|araştırması|menşei|seyirleri|sicili|kaynak)/i.test(mergedText)) {
      score += 12;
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

function buildTextFingerprint(text) {
  const cleaned = normalizeSpacingArtifacts(text)
    .toLocaleLowerCase("tr-TR")
    .replace(/\b(sayfa|page|cilt|vol|sayı|no|issn|doi)\b\s*[:.]?\s*\d*/gi, " ")
    .replace(/[^\p{L}\p{N}]+/gu, "")
    .slice(0, 700);
  return cleaned;
}

async function analyzePdf(file) {
  const buffer = await file.arrayBuffer();
  let fileHash = "";
  try {
    const digest = await crypto.subtle.digest("SHA-256", buffer);
    fileHash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  } catch (_) {}

  const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
  const pageCount = pdf.numPages || 0;
  const pagesToInspect = Math.min(3, pageCount);
  let thumbnailUrl = "";
  let bestTitle = "";
  let bestScore = -Infinity;
  let titleSourceNote = "";
  let titlePage = 1;
  let combinedText = "";
  let foundStrongFirstPageTitle = false;

  for (let pageNo = 1; pageNo <= pagesToInspect; pageNo++) {
    if (cancelRequested) break;
    const page = await pdf.getPage(pageNo);
    const viewport = page.getViewport({ scale: 1 });

    if (pageNo === 1) {
      try {
        const thumb = await renderPageToDataUrl(page, 0.36);
        thumbnailUrl = thumb.dataUrl;
      } catch (renderErr) {
        console.warn("Önizleme oluşturulamadı:", file.name, renderErr);
      }
    }

    const textContent = await page.getTextContent();
    const lines = buildLinesFromTextItems(textContent.items, viewport.height);
    let pageText = lines.map((line) => line.clean).join("\n");
    let pageTitle = extractWorkSubjectTitle(lines, pageNo);
    if (pageTitle && !isPlausibleTitle(pageTitle)) pageTitle = "";
    let source = pageTitle ? "PDF metni" : "";
    const pageScore = pageTitle ? scoreTitleCandidate(pageTitle, pageNo, lines) : -Infinity;

    if ((!pageTitle || pageText.trim().length < 35) && enableOcrCheckbox.checked) {
      try {
        statusText.textContent = `OCR ile başlık aranıyor (${pageNo}/${pagesToInspect}): ${file.name}`;
        const ocrRendered = await renderPageToDataUrl(page, 1.25, 0.65);
        const ocrResult = await runOcrSerialized(ocrRendered.canvas);
        const ocrText = ocrResult.data.text || "";
        if (ocrText.trim().length > pageText.trim().length) pageText = ocrText;

        const sourceLines = Array.isArray(ocrResult.data.lines) && ocrResult.data.lines.length
          ? ocrResult.data.lines
          : ocrText.split("\n").map((text) => ({ text, confidence: 50 }));
        const ocrLines = sourceLines
          .filter((line) => Number(line.confidence ?? 50) >= 20)
          .map((line, i) => ({
            y: 1000 - i * 18,
            minX: 50,
            maxFont: 14,
            relY: Math.min(0.62, 0.08 + i * 0.035),
            clean: cleanOcrTitleText(line.text || "")
          }))
          .filter((line) => line.clean.length > 2);

        const ocrTitle = extractWorkSubjectTitle(ocrLines, pageNo);
        if (
          ocrTitle &&
          isPlausibleTitle(ocrTitle) &&
          (!pageTitle || !isPlausibleTitle(pageTitle) || scoreTitleCandidate(ocrTitle, pageNo, ocrLines) > pageScore)
        ) {
          pageTitle = ocrTitle;
          source = "OCR · temizlenmiş metin";
        }
      } catch (ocrErr) {
        console.warn("OCR başarısız:", file.name, pageNo, ocrErr);
      }
    }

    combinedText += `\n${pageText}`;

    if (pageTitle && isPlausibleTitle(pageTitle)) {
      const score = scoreTitleCandidate(pageTitle, pageNo, lines) + (source.startsWith("OCR") ? -2 : 0);
      if (pageNo === 1) {
        bestScore = score;
        bestTitle = pageTitle;
        titleSourceNote = source;
        titlePage = 1;
        foundStrongFirstPageTitle = true;
      } else if (!foundStrongFirstPageTitle && score > bestScore) {
        bestScore = score;
        bestTitle = pageTitle;
        titleSourceNote = source;
        titlePage = pageNo;
      }
    }

    if (foundStrongFirstPageTitle && pageNo === 1) break;
    if (bestScore > 65 && pageNo >= 2) break;
  }

  let detectedDate = extractDateFromText(combinedText);
  let dateSource = detectedDate ? "Belge içeriği" : "Bulunamadı";
  if (!detectedDate) {
    try {
      const meta = await pdf.getMetadata();
      const rawMetaDate = meta?.info?.CreationDate || meta?.info?.ModDate;
      if (rawMetaDate) {
        const parsedMeta = parsePdfMetaDate(rawMetaDate);
        if (parsedMeta) {
          detectedDate = parsedMeta;
          dateSource = "PDF metadata (yayın tarihi olmayabilir)";
        }
      }
    } catch (_) {}
  }

  const textFingerprint = buildTextFingerprint(combinedText);
  try { await pdf.destroy(); } catch (_) {}
  return {
    title: bestTitle,
    titleSourceNote,
    titlePage,
    date: detectedDate,
    dateSource,
    thumbnailUrl,
    pageCount,
    fileHash,
    textFingerprint
  };
}

function scoreTitleCandidate(title, pageNo, lines) {
  const normalized = String(title || "").trim();
  if (!isPlausibleTitle(normalized)) return -100;
  const words = normalized.split(/\s+/).length;
  let score = Math.min(normalized.length, 120) * 0.3 + Math.min(words, 16) * 1.5;
  if (pageNo === 1) score += 35;
  else if (pageNo === 2) score += 10;
  else score -= 15;
  if (/(üzerine|hakkında|incelemesi|değerlendirmesi|analizi|tarihi|coğrafyası|mimarisi|kültürü|süreci|araştırması|menşei|seyirleri|sicili|kaynak)/i.test(normalized)) score += 10;
  if (normalized.length > 150) score -= 20;
  return score;
}

function extractDateFromText(text) {
  if (!text) return null;

  const validDate = (year, month, day) => {
    const date = new Date(Number(year), Number(month) - 1, Number(day));
    return date.getFullYear() === Number(year) && date.getMonth() === Number(month) - 1 && date.getDate() === Number(day);
  };
  const isoMatch = text.match(/\b(20\d{2}|19\d{2})[-./](0?[1-9]|1[0-2])[-./](0?[1-9]|[12]\d|3[01])\b/);
  if (isoMatch && validDate(isoMatch[1], isoMatch[2], isoMatch[3])) {
    return `${isoMatch[1]}-${isoMatch[2].padStart(2, "0")}-${isoMatch[3].padStart(2, "0")}`;
  }

  const dmyMatch = text.match(/\b(0?[1-9]|[12]\d|3[01])[-./](0?[1-9]|1[0-2])[-./](20\d{2}|19\d{2})\b/);
  if (dmyMatch && validDate(dmyMatch[3], dmyMatch[2], dmyMatch[1])) {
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
    if (month && validDate(year, month, day)) return `${year}-${month}-${day}`;
  }

  return null;
}

function parsePdfMetaDate(metaStr) {
  const m = metaStr.match(/D:(\d{4})(\d{2})(\d{2})/);
  if (!m) return null;
  const date = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (date.getFullYear() !== Number(m[1]) || date.getMonth() !== Number(m[2]) - 1 || date.getDate() !== Number(m[3])) return null;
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
  const requested = Number.parseInt(maxLengthInput.value, 10);
  const maxLen = Number.isFinite(requested) ? Math.min(200, Math.max(20, requested)) : 95;
  const cleaned = normalizeSpacingArtifacts(name)
    .replace(/[\\/:*?"<>|\r\n\t]+/g, " ")
    .replace(/[. ]+$/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen)
    .trim();
  return cleaned || "Isimsiz_Calisma";
}

function getEffectiveTitle(item) {
  const mode = titleSourceSelect.value;
  if (mode === "keepOriginal") {
    return item.originalBaseTitle || item.workTitle || "Isimsiz_Calisma";
  }
  if (mode === "workSubjectOrOriginal") {
    return item.workTitle || item.originalBaseTitle || "Isimsiz_Calisma";
  }
  return item.workTitle || item.originalBaseTitle || "Isimsiz_Calisma";
}

function buildFilename(item) {
  if (item.keepOriginalName) {
    return ensurePdfExtension(item.originalName);
  }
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
  const seen = new Set();
  for (const item of processedItems) {
    const safe = ensurePdfExtension(item.keepOriginalName ? item.originalName : item.newName);
    const base = safe.replace(/\.pdf$/i, "");
    let candidate = `${base}.pdf`;
    let suffix = 2;
    while (seen.has(candidate.toLocaleLowerCase("tr-TR"))) {
      candidate = `${base} (${suffix++}).pdf`;
    }
    seen.add(candidate.toLocaleLowerCase("tr-TR"));
    item.newName = candidate;
  }
}

function renderTable() {
  recomputeDuplicateGroups();
  fileCountEl.textContent = processedItems.length;
  if (!processedItems.length) {
    resultsCard.classList.add("hidden");
    return;
  }

  resultsCard.classList.remove("hidden");
  resultsBody.innerHTML = "";

  const duplicateItems = processedItems.filter((item) => item.duplicateGroupSize > 1);
  const hasDuplicates = duplicateItems.length > 0;
  removeDuplicatesKeepFirstBtn.classList.toggle("hidden", !hasDuplicates);
  removeDuplicatesKeepCleanBtn.classList.toggle("hidden", !hasDuplicates);

  const visibleItems = showOnlyDuplicates ? duplicateItems : processedItems;
  const needsReview = processedItems.filter((item) => !item.keepOriginalName && (!item.workTitle || !item.extractedDate)).length;
  const keptOrigCount = processedItems.filter((item) => item.keepOriginalName).length;
  const dupNote = hasDuplicates ? ` · ⚠️ ${duplicateItems.length} aynı içerikli kopya dosya tespit edildi` : "";
  const keptNote = keptOrigCount > 0 ? ` · 📌 ${keptOrigCount} dosyada orijinal isim korundu` : "";
  resultSummary.textContent = `${processedItems.length} dosya hazır · ${needsReview} dosyada başlık veya tarih kontrolü önerilir${keptNote}${dupNote}.`;

  const fragment = document.createDocumentFragment();

  for (const item of visibleItems) {
    const tr = document.createElement("tr");
    if (item.duplicateGroupSize > 1) tr.classList.add("duplicate-row");
    if (item.keepOriginalName) tr.classList.add("kept-original-row");

    const effectiveTitle = normalizeSpacingArtifacts(getEffectiveTitle(item));
    const noteText = item.keepOriginalName
      ? "Orijinal dosya adı korundu"
      : item.workTitle
        ? item.titleSourceNote || "Çalışma Başlığı"
        : "Başlık bulunamadı, dosya adı kullanıldı";

    const activeDateDisplay = item.extractedDate
      ? `<span class="badge">${item.extractedDate}</span><br><small class="hint">${item.dateSource}</small>`
      : `<span class="badge badge-warn">Yok</span><br><small class="hint">Yedek: ${item.fileModifiedDate}</small>`;

    const dupBadgeHtml = item.duplicateGroupSize > 1
      ? `<br><span class="badge badge-dup" title="Eşleşen diğer dosyalar: ${escapeHtml(item.duplicatePeers.join(", "))}">⚠️ Aynı İçerik (${item.duplicateIndex}/${item.duplicateGroupSize})</span>`
      : "";

    const thumbHtml = item.thumbnailUrl
      ? `<img src="${item.thumbnailUrl}" loading="lazy" alt="${escapeHtml(item.originalName)} ilk sayfa" class="page-thumb" data-id="${item.id}" title="Büyük önizleme için tıklayın" />`
      : `<div class="thumb-placeholder">Önizleme yok</div>`;

    tr.innerHTML = `
      <td>${thumbHtml}</td>
      <td>
        <small class="orig-name">${escapeHtml(item.originalName)}</small>
        ${dupBadgeHtml}
      </td>
      <td>${activeDateDisplay}</td>
      <td>
        <span class="title-cell">${escapeHtml(effectiveTitle)}</span>
        <small class="hint">${escapeHtml(noteText)} · ${item.titlePage || 1}. sayfa</small>
      </td>
      <td>
        <div class="rename-cell-wrap">
          <input type="text" class="rename-input" value="${escapeHtml(item.newName)}" data-id="${item.id}" ${item.keepOriginalName ? "disabled" : ""} />
          <label class="keep-original-label ${item.keepOriginalName ? "active" : ""}">
            <input type="checkbox" class="keep-original-checkbox" data-id="${item.id}" ${item.keepOriginalName ? "checked" : ""} />
            <span>Orijinal isim kalsın</span>
          </label>
        </div>
      </td>
      <td class="action-cell">
        <button class="btn btn-primary btn-sm single-dl-btn" data-id="${item.id}" title="Tekil İndir">⬇️</button>
        <button class="btn btn-danger btn-sm remove-btn" data-id="${item.id}" title="Listeden Çıkar">✕</button>
      </td>
    `;

    fragment.appendChild(tr);
  }

  resultsBody.appendChild(fragment);

  document.querySelectorAll(".page-thumb").forEach((img) => {
    img.addEventListener("click", (e) => {
      const target = processedItems.find((i) => i.id === e.currentTarget.dataset.id);
      if (target && (target.previewUrl || target.thumbnailUrl)) {
        openPreviewModal(target, 1);
      }
    });
  });

  document.querySelectorAll(".rename-input").forEach((input) => {
    input.addEventListener("change", (e) => {
      const target = processedItems.find((i) => i.id === e.target.dataset.id);
      if (target && !target.keepOriginalName) {
        const val = ensurePdfExtension(e.target.value);
        target.newName = val;
        ensureUniqueNames();
        renderTable();
      }
    });
  });

  document.querySelectorAll(".keep-original-checkbox").forEach((chk) => {
    chk.addEventListener("change", (e) => {
      const target = processedItems.find((i) => i.id === e.target.dataset.id);
      if (!target) return;
      target.keepOriginalName = Boolean(e.target.checked);
      target.newName = target.keepOriginalName
        ? ensurePdfExtension(target.originalName)
        : buildFilename(target);
      ensureUniqueNames();
      renderTable();
    });
  });

  document.querySelectorAll(".single-dl-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      const target = processedItems.find((i) => i.id === e.currentTarget.dataset.id);
      if (!target) return;
      triggerDownload(target.file, target.newName);
    });
  });

  document.querySelectorAll(".remove-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      processedItems = processedItems.filter((i) => i.id !== e.currentTarget.dataset.id);
      if (!processedItems.some((i) => i.duplicateGroupSize > 1)) {
        showOnlyDuplicates = false;
        toggleDuplicatesBtn.classList.remove("active");
        toggleDuplicatesBtn.textContent = "🔍 Sadece Kopyaları Göster";
      }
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


const howToUseCard = document.getElementById("howToUseCard");
const toggleGuideBtn = document.getElementById("toggleGuideBtn");
const closeGuideBtn = document.getElementById("closeGuideBtn");

if (toggleGuideBtn && howToUseCard) {
  toggleGuideBtn.addEventListener("click", () => {
    howToUseCard.classList.toggle("hidden");
  });
}

if (closeGuideBtn && howToUseCard) {
  closeGuideBtn.addEventListener("click", () => {
    howToUseCard.classList.add("hidden");
  });
}

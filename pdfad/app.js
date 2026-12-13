const APP_NAME = "TopluPDF İsimlendir";
const APP_VERSION = "v1.8.2";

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

const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;

// Düğme her zaman görünür (uygulama zaten yüklüyse gizlenir); tarayıcı yükleme istemi sunmuyorsa yönerge gösterilir.
if (isStandalone()) installBtn.classList.add("hidden");
else installBtn.classList.remove("hidden");

window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredPrompt = e;
  installBtn.classList.remove("hidden");
});

window.addEventListener("appinstalled", () => {
  deferredPrompt = null;
  installBtn.classList.add("hidden");
});

installBtn.addEventListener("click", async () => {
  if (deferredPrompt) {
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    installBtn.classList.add("hidden");
    return;
  }
  const ua = navigator.userAgent || "";
  if (/iphone|ipad|ipod/i.test(ua)) {
    alert("iPhone/iPad'e yüklemek için Safari'de Paylaş (⬆️) simgesine dokunup \"Ana Ekrana Ekle\" seçeneğini seçin.");
  } else {
    alert("Yüklemek için tarayıcı menüsünden (⋮) \"Uygulamayı yükle\" veya \"Ana ekrana ekle\" seçeneğini kullanın. Adres çubuğunda yükleme simgesi de görünebilir. Not: Yükleme için sayfanın HTTPS üzerinden açılması gerekir.");
  }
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

const docProfileSelect = document.getElementById("docProfile");
const profileHint = document.getElementById("profileHint");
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
const modalCanvas = document.getElementById("modalCanvas");
const modalTextLayer = document.getElementById("modalTextLayer");
const prevPageBtn = document.getElementById("prevPageBtn");
const nextPageBtn = document.getElementById("nextPageBtn");
const previewPageLabel = document.getElementById("previewPageLabel");
const selectedTextInput = document.getElementById("selectedTextInput");
const copySelectedTextBtn = document.getElementById("copySelectedTextBtn");
const applySelectedAsTitleBtn = document.getElementById("applySelectedAsTitleBtn");
const applySelectedAsNameBtn = document.getElementById("applySelectedAsNameBtn");
const previewSelectionStatus = document.getElementById("previewSelectionStatus");
const previewNewName = document.getElementById("previewNewName");
const dupCountEl = document.getElementById("dupCount");
const dupCountPill = document.getElementById("dupCountPill");

// Düğme etiketini (simge + metin) güvenle günceller.
function setBtnLabel(btn, icon, text) {
  if (!btn) return;
  btn.innerHTML = `<svg class="ic"><use href="#i-${icon}"/></svg><span></span>`;
  btn.lastElementChild.textContent = text;
}

let previewItemId = null;
let previewPageNumber = 1;
let previewPdfDoc = null;
let previewRenderToken = 0;
let previewRenderTask = null;
let previewZoom = 1;
const ZOOM_MIN = 0.5, ZOOM_MAX = 3, ZOOM_STEP = 0.25;

let processedItems = [];
let cancelRequested = false;
let isProcessing = false;
let showOnlyDuplicates = false;

const PROFILE_META = {
  general: {
    label: "Genel",
    hint: "Makale, bildiri ve raporlarda ana çalışma başlığı ile tarihi çıkarır."
  },
  thesis: {
    label: "Bilimsel Tez",
    hint: "Enstitü, danışman ve jüri satırlarını eleyerek doğrudan tez başlığını çıkarır."
  },
  book: {
    label: "Kitap",
    hint: "Kapak ve iç kapaktaki kitap adını öne çıkarır; yayınevi/ISBN satırlarını eler."
  },
  invoice: {
    label: "Fatura / Resmi Belge",
    hint: "Kurum/satıcı adı, fatura veya evrak numarası ile düzenleme tarihini çıkarır."
  }
};

function updateProfileUiHint() {
  const profile = docProfileSelect.value || "general";
  if (profileHint && PROFILE_META[profile]) {
    profileHint.textContent = PROFILE_META[profile].hint;
  }
}

updateProfileUiHint();

function renderTextSelectionLayer(textContent, viewport, containerEl) {
  containerEl.innerHTML = "";
  containerEl.style.width = `${viewport.width}px`;
  containerEl.style.height = `${viewport.height}px`;
  containerEl.style.setProperty("--scale-factor", String(viewport.scale || 1));

  const items = Array.isArray(textContent?.items) ? textContent.items : [];
  if (!items.length) {
    previewSelectionStatus.textContent =
      "Bu sayfada seçilebilir gömülü metin katmanı bulunamadı (taranmış sayfa olabilir); metni yukarıdaki kutuya elle yazabilir veya yapıştırabilirsiniz.";
    return;
  }

  previewSelectionStatus.textContent =
    "Sayfa üzerinde metni sürükleyip bırakın; seçilen metin yukarıdaki kutuya gelir. Seçilmiyorsa kutuya doğrudan yazıp 'Dosya Adı Yap' veya 'Başlık Yap' deyin.";

  if (typeof pdfjsLib.renderTextLayer === "function") {
    try {
      const textDivs = [];
      const task = pdfjsLib.renderTextLayer({
        textContentSource: textContent,
        container: containerEl,
        viewport,
        textDivs,
        enhanceTextSelection: true
      });
      if (task && task.promise) {
        task.promise.catch(() => {});
      }
      return;
    } catch (_) {}
  }

  const frag = document.createDocumentFragment();
  for (const item of items) {
    if (!item || typeof item.str !== "string" || !item.str.trim()) continue;
    const tx = pdfjsLib.Util.transform(viewport.transform, item.transform);
    const fontHeight = Math.hypot(tx[2], tx[3]) || Math.hypot(tx[0], tx[1]) || 12;
    const span = document.createElement("span");
    span.textContent = item.str;
    span.style.left = `${tx[4]}px`;
    span.style.top = `${tx[5] - fontHeight * 0.85}px`;
    span.style.fontSize = `${fontHeight}px`;
    if (tx[0] && tx[3] && Math.abs(tx[0]) !== Math.abs(tx[3])) {
      const scaleX = Math.hypot(tx[0], tx[1]) / fontHeight;
      if (Number.isFinite(scaleX) && scaleX > 0.1 && scaleX < 5) {
        span.style.transform = `scaleX(${scaleX})`;
      }
    }
    frag.appendChild(span);
  }
  containerEl.appendChild(frag);
}

const zoomInBtn = document.getElementById("zoomInBtn");
const zoomOutBtn = document.getElementById("zoomOutBtn");
const zoomFitBtn = document.getElementById("zoomFitBtn");

function updateZoomUi() {
  if (zoomFitBtn) zoomFitBtn.textContent = `${Math.round(previewZoom * 100)}%`;
  if (zoomInBtn) zoomInBtn.disabled = previewZoom >= ZOOM_MAX - 0.001;
  if (zoomOutBtn) zoomOutBtn.disabled = previewZoom <= ZOOM_MIN + 0.001;
}

let zoomTimer = null;
function setPreviewZoom(z) {
  const next = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(z * 100) / 100));
  if (next === previewZoom) return;
  previewZoom = next;
  updateZoomUi();
  clearTimeout(zoomTimer);
  zoomTimer = setTimeout(() => {
    const item = processedItems.find((entry) => entry.id === previewItemId);
    if (item) openPreviewModal(item, previewPageNumber);
  }, 120);
}

zoomInBtn?.addEventListener("click", () => setPreviewZoom(previewZoom + ZOOM_STEP));
zoomOutBtn?.addEventListener("click", () => setPreviewZoom(previewZoom - ZOOM_STEP));
zoomFitBtn?.addEventListener("click", () => setPreviewZoom(1));
document.getElementById("modalBody")?.addEventListener("wheel", (e) => {
  if (!e.ctrlKey) return;
  e.preventDefault();
  setPreviewZoom(previewZoom + (e.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP));
}, { passive: false });
document.addEventListener("keydown", (e) => {
  if (previewModal.classList.contains("hidden") || e.target.matches?.("input, textarea, select")) return;
  if (e.key === "+" || e.key === "=") setPreviewZoom(previewZoom + ZOOM_STEP);
  else if (e.key === "-") setPreviewZoom(previewZoom - ZOOM_STEP);
  else if (e.key === "0") setPreviewZoom(1);
});

function refreshPreviewHeader(item) {
  modalTitle.textContent = `Sayfa Önizleme — ${item.originalName}`;
  if (previewNewName) {
    previewNewName.textContent = item.keepOriginalName ? ensurePdfExtension(item.originalName) : item.newName;
  }
}

async function openPreviewModal(item, pageNumber = 1) {
  if (!item) return;
  const token = ++previewRenderToken;
  const staleTask = previewRenderTask;
  previewRenderTask = null;
  if (staleTask) {
    try { staleTask.cancel(); } catch (_) {}
    try { await staleTask.promise; } catch (_) {}
  }
  const targetPage = Math.max(1, Math.min(item.pageCount || 1, pageNumber));
  const isNewItem = previewItemId !== item.id;

  previewItemId = item.id;
  previewPageNumber = targetPage;
  updateZoomUi();
  previewModal.classList.remove("hidden");
  refreshPreviewHeader(item);
  previewPageLabel.textContent = `${previewPageNumber} / ${item.pageCount || 1}`;
  prevPageBtn.disabled = previewPageNumber <= 1;
  nextPageBtn.disabled = previewPageNumber >= (item.pageCount || 1);

  if (isNewItem) {
    previewZoom = 1;
    selectedTextInput.value = item.workTitle || "";
  }

  try {
    if (!previewPdfDoc || previewPdfDoc._forItemId !== item.id) {
      if (previewPdfDoc && typeof previewPdfDoc.destroy === "function") {
        try { await previewPdfDoc.destroy(); } catch (_) {}
      }
      const bufferCopy = await item.file.arrayBuffer();
      const doc = await pdfjsLib.getDocument({ data: bufferCopy }).promise;
      doc._forItemId = item.id;
      previewPdfDoc = doc;
    }

    if (token !== previewRenderToken || previewItemId !== item.id) return;

    const page = await previewPdfDoc.getPage(previewPageNumber);
    if (token !== previewRenderToken || previewItemId !== item.id) return;

    const baseViewport = page.getViewport({ scale: 1 });
    const maxStageWidth = Math.max(300, Math.min(820, (document.getElementById("modalBody")?.clientWidth || 820) - 36));
    const fitScale = Math.min(1.6, Math.max(0.85, maxStageWidth / baseViewport.width));
    const scale = Math.min(5, fitScale * previewZoom);
    const viewport = page.getViewport({ scale });

    const ctx = modalCanvas.getContext("2d", { alpha: false });
    modalCanvas.width = Math.max(1, Math.floor(viewport.width));
    modalCanvas.height = Math.max(1, Math.floor(viewport.height));
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, modalCanvas.width, modalCanvas.height);

    modalTextLayer.innerHTML = "";
    const renderTask = page.render({ canvasContext: ctx, viewport });
    previewRenderTask = renderTask;
    try {
      await renderTask.promise;
    } catch (renderErr) {
      if (renderErr && renderErr.name === "RenderingCancelledException") return;
      throw renderErr;
    } finally {
      if (previewRenderTask === renderTask) previewRenderTask = null;
    }
    const textContent = await page.getTextContent();

    if (token !== previewRenderToken || previewItemId !== item.id) return;
    renderTextSelectionLayer(textContent, viewport, modalTextLayer);
  } catch (err) {
    if (token !== previewRenderToken) return;
    console.error("Sayfa önizlemesi açılamadı:", err);
    previewSelectionStatus.textContent = "Sayfa önizlemesi yüklenemedi.";
  }
}

async function closePreviewModal() {
  previewRenderToken++;
  if (previewRenderTask) {
    try { previewRenderTask.cancel(); } catch (_) {}
    previewRenderTask = null;
  }
  previewModal.classList.add("hidden");
  modalTextLayer.innerHTML = "";
  previewItemId = null;
  if (previewPdfDoc && typeof previewPdfDoc.destroy === "function") {
    try { await previewPdfDoc.destroy(); } catch (_) {}
  }
  previewPdfDoc = null;
}

function captureCurrentSelectionToInput() {
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || !sel.rangeCount) return "";
  const range = sel.getRangeAt(0);
  if (!modalTextLayer.contains(range.commonAncestorContainer)) return "";
  const raw = cleanWhitespace(sel.toString());
  if (!raw) return "";
  selectedTextInput.value = raw;
  previewSelectionStatus.textContent = `Seçilen metin alındı: "${raw}"`;
  return raw;
}

document.addEventListener("mouseup", () => {
  if (!previewModal.classList.contains("hidden")) {
    setTimeout(captureCurrentSelectionToInput, 10);
  }
});
document.addEventListener("selectionchange", () => {
  if (!previewModal.classList.contains("hidden")) {
    captureCurrentSelectionToInput();
  }
});

copySelectedTextBtn.addEventListener("click", async () => {
  captureCurrentSelectionToInput();
  const textToCopy = cleanWhitespace(selectedTextInput.value);
  if (!textToCopy) {
    selectedTextInput.focus();
    return;
  }
  try {
    await navigator.clipboard.writeText(textToCopy);
    previewSelectionStatus.textContent = `Panoya kopyalandı: "${textToCopy}"`;
  } catch (_) {
    selectedTextInput.select();
    document.execCommand("copy");
    previewSelectionStatus.textContent = `Kopyalandı: "${textToCopy}"`;
  }
});

applySelectedAsTitleBtn.addEventListener("click", () => {
  captureCurrentSelectionToInput();
  const chosen = cleanWhitespace(selectedTextInput.value);
  const item = processedItems.find((entry) => entry.id === previewItemId);
  if (!item || !chosen) {
    selectedTextInput.focus();
    return;
  }
  item.workTitle = chosen;
  item.titleLocked = true;
  item.titleSourceNote = `Önizlemeden seçildi (${previewPageNumber}. sayfa)`;
  item.titlePage = previewPageNumber;
  if (!item.keepOriginalName) {
    item.newName = buildFilename(item);
  }
  ensureUniqueNames();
  renderTable();
  refreshPreviewHeader(item);
  previewSelectionStatus.textContent = `Başlık güncellendi ve dosya adı oluşturuldu: ${item.newName}`;
});

applySelectedAsNameBtn.addEventListener("click", () => {
  captureCurrentSelectionToInput();
  const chosen = cleanWhitespace(selectedTextInput.value);
  const item = processedItems.find((entry) => entry.id === previewItemId);
  if (!item || !chosen) {
    selectedTextInput.focus();
    return;
  }
  item.workTitle = chosen;
  item.titleLocked = true;
  item.nameLocked = true;
  item.titleSourceNote = `Önizlemeden isim seçildi (${previewPageNumber}. sayfa)`;
  item.titlePage = previewPageNumber;
  item.keepOriginalName = false;
  const cleanPart = sanitizeFilename(chosen, true);
  item.newName = ensurePdfExtension(cleanPart);
  ensureUniqueNames();
  renderTable();
  refreshPreviewHeader(item);
  previewSelectionStatus.textContent = `Yeni dosya adı uygulandı: ${item.newName}`;
});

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
  const activeProfile = docProfileSelect.value || "general";
  processedItems = processedItems.map((item) => ({
    ...item,
    docProfile: activeProfile,
    newName: item.keepOriginalName
      ? ensurePdfExtension(item.originalName)
      : item.nameLocked
        ? item.newName
        : buildFilename({ ...item, docProfile: activeProfile })
  }));
  ensureUniqueNames();
  renderTable();
}

async function reanalyzeExistingItemsForProfile() {
  updateProfileUiHint();
  if (!processedItems.length) return;
  if (isProcessing) {
    alert("Aktif analiz tamamlanana kadar bekleyin.");
    return;
  }

  const profile = docProfileSelect.value || "general";
  isProcessing = true;
  cancelRequested = false;
  cancelBtn.disabled = false;
  statusBar.classList.remove("hidden");
  progressFill.style.width = "0%";

  const total = processedItems.length;
  try {
    for (let i = 0; i < total; i++) {
      if (cancelRequested) break;
      const item = processedItems[i];
      statusText.textContent = `Profil (${PROFILE_META[profile]?.label || profile}) uygulanıyor (${i + 1}/${total}): ${item.originalName}`;
      progressFill.style.width = `${Math.round(((i + 1) / total) * 100)}%`;
      if (item.titleLocked) {
        item.docProfile = profile;
        continue;
      }
      try {
        const analysis = await analyzePdf(item.file, profile);
        item.docProfile = profile;
        item.workTitle = analysis.title;
        item.titleSourceNote = analysis.titleSourceNote || "";
        item.titlePage = analysis.titlePage || 1;
        item.extractedDate = analysis.date;
        item.dateSource = analysis.dateSource;
        item.invoiceMeta = analysis.invoiceMeta || null;
        if (!item.keepOriginalName && !item.nameLocked) {
          item.newName = buildFilename(item);
        }
      } catch (err) {
        console.warn("Profil yeniden analiz hatası:", item.originalName, err);
      }
    }
  } finally {
    ensureUniqueNames();
    renderTable();
    isProcessing = false;
    cancelBtn.disabled = false;
    statusText.textContent = `${PROFILE_META[profile]?.label || profile} profili uygulandı.`;
    setTimeout(() => statusBar.classList.add("hidden"), 2600);
  }
}

function isPdfFile(file) {
  return file && (file.type === "application/pdf" || /\.pdf$/i.test(file.name));
}

reprocessBtn.addEventListener("click", reanalyzeExistingItemsForProfile);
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
  const pattern = new RegExp(find.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "giu");
  let changed = 0;
  processedItems.forEach((item) => {
    if (item.keepOriginalName) return;
    const raw = item.newName.replace(/\.pdf$/i, "");
    const replaced = raw.replace(pattern, () => replaceWith.value);
    if (replaced !== raw) {
      item.newName = ensurePdfExtension(replaced);
      item.nameLocked = true;
      changed++;
    }
  });
  ensureUniqueNames();
  renderTable();
  statusBar.classList.remove("hidden");
  statusText.textContent = changed
    ? `${changed} dosya adında değişiklik yapıldı (büyük/küçük harf ayırt edilmez).`
    : "Aranan ifade hiçbir dosya adında bulunamadı.";
  progressFill.style.width = "100%";
  setTimeout(() => { if (!isProcessing) statusBar.classList.add("hidden"); }, 3200);
});

toggleDuplicatesBtn.addEventListener("click", () => {
  showOnlyDuplicates = !showOnlyDuplicates;
  toggleDuplicatesBtn.classList.toggle("active", showOnlyDuplicates);
  setBtnLabel(toggleDuplicatesBtn, showOnlyDuplicates ? "list" : "search", showOnlyDuplicates ? "Tüm Dosyaları Göster" : "Sadece Kopyaları Göster");
  renderTable();
});

removeDuplicatesKeepFirstBtn.addEventListener("click", () => {
  removeDuplicatesByStrategy("first");
});

removeDuplicatesKeepCleanBtn.addEventListener("click", () => {
  removeDuplicatesByStrategy("cleanest");
});

downloadReportBtn.addEventListener("click", downloadCsvReport);
docProfileSelect.addEventListener("change", reanalyzeExistingItemsForProfile);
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
  setBtnLabel(toggleDuplicatesBtn, "search", "Sadece Kopyaları Göster");
  resultsBody.innerHTML = "";
  resultsCard.classList.add("hidden");
});

downloadZipBtn.addEventListener("click", async () => {
  if (!processedItems.length || downloadZipBtn.disabled) return;
  commitAllRenameInputs();
  const totalBytes = processedItems.reduce((sum, it) => sum + (it.file?.size || 0), 0);
  if (totalBytes > 600 * 1024 * 1024 &&
      !confirm(`Toplam boyut yaklaşık ${Math.round(totalBytes / 1048576)} MB. ZIP tarayıcı belleğinde oluşturulur; tarayıcı yavaşlayabilir veya çökebilir. Dosyaları daha küçük gruplar halinde indirmeniz önerilir. Yine de devam edilsin mi?`)) return;
  downloadZipBtn.disabled = true;
  setBtnLabel(downloadZipBtn, "clock", "ZIP Hazırlanıyor...");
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
    setBtnLabel(downloadZipBtn, "zip", "Tümünü ZIP İndir");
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
  commitAllRenameInputs();
  const rows = [["Çalışma Grubu", "Mevcut dosya adı", "Yeni dosya adı", "Orijinal isim korundu", "Tespit edilen başlık / konu", "Başlık kaynağı", "Tarih", "Tarih kaynağı", "Sayfa sayısı", "Kopya Durumu"]];
  processedItems.forEach((item) =>
    rows.push([
      PROFILE_META[item.docProfile || "general"]?.label || "Genel",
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
  if (item.textFingerprint && item.textFingerprint.length >= 120) {
    return { key: `txt:${item.pageCount || 0}:${item.textFingerprint}`, reason: "Aynı metin içeriği" };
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
  if (item.workTitle && isPlausibleTitle(item.workTitle, item.docProfile || "general")) s += 50;
  if (item.extractedDate) s += 20;
  if (item.titleSourceNote && !item.titleSourceNote.startsWith("OCR")) s += 10;
  if (item.workTitle && item.workTitle.length >= 12 && item.workTitle.length <= 130) s += 10;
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

  const pendingRemoval = processedItems.filter((item) => {
    if (item.duplicateGroupSize <= 1) return false;
    const keeper = seenGroup.get(item.contentSignature);
    return !(keeper && keeper.id === item.id);
  });
  if (pendingRemoval.length) {
    const preview = pendingRemoval.slice(0, 8).map((i) => "• " + i.originalName).join("\n");
    const more = pendingRemoval.length > 8 ? "\n…" : "";
    const ok = confirm(`${pendingRemoval.length} dosya listeden (ve ZIP çıktısından) çıkarılacak:\n\n${preview}${more}\n\nOrijinal dosyalarınıza dokunulmaz. Devam edilsin mi?`);
    if (!ok) return;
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
  setBtnLabel(toggleDuplicatesBtn, "search", "Sadece Kopyaları Göster");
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

  const activeProfile = docProfileSelect.value || "general";
  isProcessing = true;
  cancelRequested = false;
  cancelBtn.disabled = false;
  statusBar.classList.remove("hidden");
  progressFill.style.width = "0%";

  const total = validFiles.length;
  const resultsSlots = new Array(total).fill(null);
  let nextIndex = 0;
  let completed = 0;

  const concurrency = Math.min(3, Math.max(2, Math.floor((navigator.hardwareConcurrency || 4) / 2)));

  async function processSingleFile(index) {
    const file = validFiles[index];
    const originalBaseTitle = file.name.replace(/\.pdf$/i, "").trim();

    try {
      const analysis = await analyzePdf(file, activeProfile);
      const item = {
        id: crypto.randomUUID(),
        file,
        docProfile: activeProfile,
        originalName: file.name,
        originalBaseTitle,
        workTitle: analysis.title,
        titleSourceNote: analysis.titleSourceNote || "",
        titlePage: analysis.titlePage || 1,
        invoiceMeta: analysis.invoiceMeta || null,
        extractedDate: analysis.date,
        dateSource: analysis.dateSource,
        fileHash: analysis.fileHash || "",
        textFingerprint: analysis.textFingerprint || "",
        fileModifiedDate: formatDateObj(new Date(file.lastModified)),
        pageCount: analysis.pageCount || 0,
        thumbnailUrl: analysis.thumbnailUrl || "",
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
        docProfile: activeProfile,
        originalName: file.name,
        originalBaseTitle,
        workTitle: "",
        titleSourceNote: "Okunamadı",
        titlePage: 1,
        invoiceMeta: null,
        extractedDate: null,
        dateSource: "Okunamadı",
        fileHash: "",
        textFingerprint: "",
        fileModifiedDate: formatDateObj(new Date(file.lastModified)),
        pageCount: 0,
        thumbnailUrl: "",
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

function cleanWhitespace(text) {
  return String(text || "").replace(/\s+/g, " ").trim();
}

// NOT: JS'de \b yalnızca ASCII'dir; ü, ö, ş, ç, ğ, ı "kelime harfi" sayılmaz ve
// "Dünya" içinde sahte kelime sınırı oluşur. Bu yüzden burada Unicode bakış-ileri/arkası kullanılır.
function normalizeSpacingArtifacts(text) {
  let s = cleanWhitespace(text);
  if (!s) return "";

  const keepSingle = /^[oa]$/i;
  for (let i = 0; i < 5; i++) {
    const before = s;
    // "Ank ara", "Ankar a ve" gibi harf aralığı artıklarını birleştir (yalnızca tek KÜÇÜK harf).
    s = s.replace(/(\p{L}{2,})\s+(\p{Ll})\s+(\p{L}{2,})/gu, (m, a, b, c) => (keepSingle.test(b) ? m : a + b + c));
    s = s.replace(/(\p{L}{2,})\s+(\p{Ll})(?![\p{L}\p{N}])/gu, (m, prev, single) => (keepSingle.test(single) ? m : prev + single));
    if (s === before) break;
  }

  // Büyük harfli ilk harf ("D ünya") yalnızca metnin başında birleştirilir; "Vitamin D", "Hepatit B" korunur.
  s = s.replace(/^(\p{L})\s+(\p{Ll}{2,})(?![\p{L}\p{N}])/u, (m, single, next) => (/^[oai]$/i.test(single) ? m : single + next));

  s = s.replace(/(\p{L}{3,}(?:ğı|ği|ğu|ğü|sı|si|su|sü|nı|ni|nu|nü|yı|yi|yu|yü))(olan|olarak|için|ile|ve|veya|ya|da|de|hakkında|üzerine|arasında|sonra|önce|kadar|gibi|büyük|yeni|eski|tarihi|türk)(?![\p{L}\p{N}])/giu, "$1 $2");

  s = s.replace(/\s+([,.;:!?])/g, "$1");
  s = s.replace(/([,;:])([^\s\d”’'")\]])/g, "$1 $2");
  s = s.replace(/(['’])\s+([\p{L}])/gu, "$1$2");

  return cleanWhitespace(s);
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

function isPlausibleTitle(text, profile = "general") {
  const value = String(text || "").trim();
  const minLen = profile === "book" ? 4 : profile === "invoice" ? 5 : 9;
  if (value.length < minLen || value.length > 190) return false;
  if (isNoiseOrMetadataLine(value, profile)) return false;

  const letters = (value.match(/[\p{L}]/gu) || []).length;
  const visible = (value.match(/[\p{L}\p{N}]/gu) || []).length;
  if (letters < 4 || !visible || letters / visible < 0.58) return false;

  if (profile === "book" || profile === "invoice") {
    return true;
  }

  const tokens = value.split(/\s+/).filter(Boolean);
  const meaningful = tokens.filter((token) => {
    const n = (token.match(/[\p{L}]/gu) || []).length;
    return n >= 3 || (n === 2 && /^(ve|ile|ya|da|de|ki|bu|bir|the|of|and|in|on|to|по|из|на|и|в)$/iu.test(token));
  });
  if (tokens.length < 2 || meaningful.length < 2) return false;
  if (meaningful.length / tokens.length < 0.55) return false;
  if (/[\p{S}]{2,}/u.test(value)) return false;

  const sentenceBreaks = value.match(/[.!?]\s+[\p{Lu}]/gu) || [];
  if (sentenceBreaks.length >= 1) return false;
  if (/[.!?]$/.test(value) && tokens.length > 10) return false;
  if (/^[\p{Ll}]/u.test(value)) return false;

  return true;
}

function isNoiseOrMetadataLine(text, profile = "general") {
  if (!text) return true;
  const t = text.trim();
  if (t.length < 3) return true;
  if (/^[\d\s./:;-]+$/.test(t)) return true;
  if (/\.{4,}/.test(t)) return true;
  if (/^(sayfa|page|cilt|vol\.?|sayı|no\.?|issue|ss\.?|pp\.?)\s*[:.]?\s*\d+/i.test(t)) return true;
  if (/^(doi|issn|e-?issn|isbn|orcid|http|https|www\.)/i.test(t)) return true;
  if (/10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+/i.test(t)) return true;
  if (/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(t)) return true;
  if (/^(özet|abstract|anahtar kelimeler|keywords|giriş|introduction|kaynakça|references|içindekiler|contents|önsöz|preface|sunuş)\s*:?$/i.test(t)) return true;
  if (/^(araştırma makalesi|derleme makalesi|research article|review article|kitap incelemesi|book review)$/i.test(t)) return true;

  if (/(jüri üyeleri|tarafından kabul edil|kabul edilmiştir|enstitü yönetim kurulu|sayılı kararıyla|anabilim dalı|ana bilim dalı|bilim dalı|sosyal bilimler enstitüsü|fen bilimleri enstitüsü|eğitim bilimleri enstitüsü|sağlık bilimleri enstitüsü|yüksek lisans tezi|doktora tezi|tıpta uzmanlık tezi|danışman|tez savunma|editorial board|head of foreign|public,\s*media relations|publication and utilization department|all rights reserved|her hakkı saklıdır)/i.test(t)) {
    return true;
  }

  if (profile === "book") {
    if (/(yayınları|yayınevi|kitabevi|matbaası|basımevi|baskı|basım|bandrol|sertifika no|dağıtım|kapak tasarımı|editör|çeviren|hazırlayan|isbn|kültür bakanlığı)(?![\p{L}\p{N}])/iu.test(t)) {
      return true;
    }
  }

  if (profile === "thesis") {
    if (/^(t\.?\s*c\.?|tc)\b/i.test(t) || /(?<![\p{L}\p{N}])(enstitüsü|fakültesi|üniversitesi|bölümü|ana\s*bilim\s*dalı|anabilim\s*dalı)(?![\p{L}\p{N}])/iu.test(t)) {
      return true;
    }
  }

  if (profile !== "invoice") {
    if (/(üniversitesi|fakültesi|enstitüsü|yüksekokulu|bakanlığı|müdürlüğü|dergisi|journal|press|university|institute|öğretim görevlisi|öğretim üyesi|prof\.?\s*dr|doç\.?\s*dr|dr\.?\s*öğr)(?![\p{L}\p{N}])/iu.test(t) && t.length < 110 && !/(?<![\p{L}\p{N}])(nedir|nasıl|üzerine|hakkında|incelemesi|analizi|tarihi|mimarisi|menşei)(?![\p{L}\p{N}])/iu.test(t)) {
      return true;
    }
  }

  const words = t.split(/\s+/);
  if (profile !== "invoice" && words.length >= 2 && words.length <= 3 && t.length < 36) {
    const looksLikePersonName = words.every((w, i) =>
      i < words.length - 1
        ? /^[\p{Lu}][\p{Ll}çğıöşü]+$/u.test(w)
        : /^[\p{Lu}ÇĞİÖŞÜ]{2,}$/u.test(w)
    );
    if (looksLikePersonName) return true;
  }

  return false;
}

function extractInvoiceSubject(lines, combinedText) {
  const fullText = normalizeSpacingArtifacts(combinedText || "");
  if (!fullText) return null;

  let vendor = "";
  const corporateRegex = /([A-ZÇĞİÖŞÜ0-9][A-ZÇĞİÖŞÜa-zçğıöşü0-9&.,'’ -]{3,75}?(?<![\p{L}\p{N}])(?:A\.?\s*Ş\.?|LTD\.?\s*ŞTİ\.?|LİMİTED\s+ŞİRKETİ|ANONİM\s+ŞİRKETİ|SAN\.?\s*VE\s*TİC\.?|HOLDİNG|BELEDİYESİ|BAKANLIĞI|MÜDÜRLÜĞÜ|BANKASI|SİGORTA|ENERJİ|TELEKOM|İLETİŞİM|ELEKTRİK|DOĞALGAZ|SU\s+VE\s+KANALİZASYON))/u;
  for (const line of lines.slice(0, 26)) {
    const t = line.clean;
    if (/^(sayın|alıcı|müşteri|teslimat|ettn|fatura|e-?arşiv|e-?fatura|vergi\s+dairesi|vkn|tckn)/i.test(t)) continue;
    const m = t.match(corporateRegex);
    if (m && m[1]) {
      vendor = m[1].replace(/\s+/g, " ").trim();
      break;
    }
  }

  if (!vendor) {
    const m = fullText.match(corporateRegex);
    if (m && m[1]) vendor = m[1].replace(/\s+/g, " ").trim();
  }

  let invoiceNo = "";
  const invNoMatch =
    fullText.match(/\b(?:fatura\s*(?:no|numarası)|belge\s*(?:no|numarası)|fiş\s*no|evrak\s*(?:no|sayı)|sayı)\s*[:#.-]?\s*([A-Z0-9]{3,4}20\d{2}[A-Z0-9]{4,14}|[A-Z0-9/-]{6,22})\b/i) ||
    fullText.match(/\b([A-Z]{2,4}20\d{2}\d{6,11})\b/);
  if (invNoMatch && invNoMatch[1]) {
    invoiceNo = invNoMatch[1].trim();
  }

  let docTypeLabel = "";
  if (/e-?arşiv\s*fatura/i.test(fullText)) docTypeLabel = "e-Arşiv Fatura";
  else if (/e-?fatura/i.test(fullText)) docTypeLabel = "e-Fatura";
  else if (/e-?smm|serbest\s*meslek\s*makbuzu/i.test(fullText)) docTypeLabel = "e-SMM";
  else if (/irsaliye/i.test(fullText)) docTypeLabel = "İrsaliye";
  else if (/dekont|tahsilat\s*makbuzu/i.test(fullText)) docTypeLabel = "Dekont";
  else if (/fatura/i.test(fullText)) docTypeLabel = "Fatura";

  const parts = [];
  if (vendor) parts.push(vendor);
  if (invoiceNo) parts.push(invoiceNo);
  else if (docTypeLabel) parts.push(docTypeLabel);

  if (!parts.length) return null;
  return {
    title: parts.join(" - "),
    vendor,
    invoiceNo,
    docTypeLabel
  };
}

function extractWorkSubjectTitle(lines, pageNo = 1, profile = "general") {
  if (!lines || !lines.length) return "";
  const candidates = [];

  const bodyFonts = lines.map((l) => l.maxFont).filter((f) => f > 6);
  const maxPageFont = bodyFonts.length ? Math.max(...bodyFonts) : 12;

  for (let idx = 0; idx < lines.length; idx++) {
    const line = lines[idx];
    if (isNoiseOrMetadataLine(line.clean, profile)) continue;
    const maxRelY = profile === "book" ? 0.78 : profile === "thesis" ? 0.72 : 0.65;
    if (pageNo === 1 && typeof line.relY === "number" && line.relY > maxRelY) continue;

    let mergedText = line.clean;
    let avgFont = line.maxFont;
    let consumed = 0;
    const maxMerge = profile === "book" ? 3 : 4;

    for (let j = idx + 1; j < Math.min(lines.length, idx + maxMerge); j++) {
      const nextLine = lines[j];
      if (isNoiseOrMetadataLine(nextLine.clean, profile)) break;
      const yGap = Math.abs(lines[j - 1].y - nextLine.y);
      const fontDiff = Math.abs(nextLine.maxFont - line.maxFont);
      const gapLimit = profile === "book" ? 36 : 28;
      if (yGap < gapLimit && fontDiff < 2.5 && (mergedText + " " + nextLine.clean).length <= 165) {
        mergedText = normalizeSpacingArtifacts(mergedText + " " + nextLine.clean);
        avgFont = Math.max(avgFont, nextLine.maxFont);
        consumed++;
      } else {
        break;
      }
    }

    if (!isPlausibleTitle(mergedText, profile)) continue;

    let score = avgFont * (profile === "book" ? 5.2 : 4.2);
    if (avgFont >= maxPageFont * 0.9) score += profile === "book" ? 36 : 24;

    if (profile === "book") {
      if (mergedText.length >= 5 && mergedText.length <= 90) score += 20;
      if (typeof line.relY === "number" && line.relY >= 0.08 && line.relY <= 0.62) score += 22;
    } else if (profile === "thesis") {
      if (mergedText.length >= 18 && mergedText.length <= 155) score += 22;
      if (typeof line.relY === "number" && line.relY >= 0.18 && line.relY <= 0.62) score += 26;
    } else {
      if (mergedText.length >= 14 && mergedText.length <= 135) score += 16;
      else if (mergedText.length > 135) score -= 10;
      if (typeof line.relY === "number") {
        if (line.relY >= 0.08 && line.relY <= 0.55) score += 22;
        else if (line.relY > 0.55 && line.relY <= 0.65) score += 4;
        else if (line.relY > 0.65) score -= 25;
      }
    }

    const upperLetters = (mergedText.match(/[\p{Lu}]/gu) || []).length;
    const allLetters = (mergedText.match(/[\p{L}]/gu) || []).length;
    if (allLetters > 8 && upperLetters / allLetters > 0.85 && mergedText.split(/\s+/).length >= 2) {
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
    .replace(/(?<![\p{L}\p{N}])(sayfa|page|cilt|vol|sayı|no|issn|doi)(?![\p{L}\p{N}])\s*[:.]?\s*\d*/giu, " ")
    .replace(/[^\p{L}\p{N}]+/gu, "")
    .slice(0, 3000);
  return cleaned;
}

async function analyzePdf(file, profile = "general") {
  const buffer = await file.arrayBuffer();
  let fileHash = "";
  try {
    const digest = await crypto.subtle.digest("SHA-256", buffer);
    fileHash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  } catch (_) {}

  const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
  try {
  const pageCount = pdf.numPages || 0;
  const pagesToInspect = Math.min(profile === "book" ? 4 : 3, pageCount);
  let thumbnailUrl = "";
  let bestTitle = "";
  let bestScore = -Infinity;
  let titleSourceNote = "";
  let titlePage = 1;
  let combinedText = "";
  let firstPageLines = [];
  let foundStrongFirstPageTitle = false;
  let invoiceMeta = null;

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
    if (pageNo === 1) firstPageLines = lines;

    let pageText = lines.map((line) => line.clean).join("\n");
    let pageTitle = extractWorkSubjectTitle(lines, pageNo, profile);
    if (pageTitle && !isPlausibleTitle(pageTitle, profile)) pageTitle = "";
    let source = pageTitle ? `${PROFILE_META[profile]?.label || "Genel"} · PDF metni` : "";
    const pageScore = pageTitle ? scoreTitleCandidate(pageTitle, pageNo, lines, profile) : -Infinity;

    if (pageText.trim().length < 35 && enableOcrCheckbox.checked) {
      try {
        statusText.textContent = `OCR ile başlık aranıyor (${pageNo}/${pagesToInspect}): ${file.name}`;
        const ocrRendered = await renderPageToDataUrl(page, 1.25, profile === "invoice" ? 0.85 : 0.68);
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
            relY: Math.min(0.65, 0.08 + i * 0.035),
            clean: cleanOcrTitleText(line.text || "")
          }))
          .filter((line) => line.clean.length > 2);

        if (pageNo === 1 && !firstPageLines.length) firstPageLines = ocrLines;

        const ocrTitle = extractWorkSubjectTitle(ocrLines, pageNo, profile);
        if (
          ocrTitle &&
          isPlausibleTitle(ocrTitle, profile) &&
          (!pageTitle || !isPlausibleTitle(pageTitle, profile) || scoreTitleCandidate(ocrTitle, pageNo, ocrLines, profile) > pageScore)
        ) {
          pageTitle = ocrTitle;
          source = `${PROFILE_META[profile]?.label || "Genel"} · OCR`;
        }
      } catch (ocrErr) {
        console.warn("OCR başarısız:", file.name, pageNo, ocrErr);
      }
    }

    combinedText += `\n${pageText}`;

    if (pageTitle && isPlausibleTitle(pageTitle, profile)) {
      const score = scoreTitleCandidate(pageTitle, pageNo, lines, profile) + (source.includes("OCR") ? -2 : 0);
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

    if (profile === "invoice" && pageNo === 1) break;
    if (foundStrongFirstPageTitle && pageNo === 1 && profile !== "book") break;
    if (bestScore > 65 && pageNo >= 2) break;
  }

  if (profile === "invoice") {
    const inv = extractInvoiceSubject(firstPageLines, combinedText);
    if (inv && inv.title) {
      bestTitle = inv.title;
      invoiceMeta = inv;
      titleSourceNote = inv.invoiceNo
        ? `Fatura / Kurum + No (${inv.invoiceNo})`
        : "Fatura / Kurum Bilgisi";
      titlePage = 1;
    }
  }

  let detectedDate = extractDateFromText(combinedText, profile);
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
  return {
    title: bestTitle,
    titleSourceNote,
    titlePage,
    invoiceMeta,
    date: detectedDate,
    dateSource,
    thumbnailUrl,
    pageCount,
    fileHash,
    textFingerprint
  };
  } finally {
    try { await pdf.destroy(); } catch (_) {}
  }
}

function scoreTitleCandidate(title, pageNo, lines, profile = "general") {
  const normalized = String(title || "").trim();
  if (!isPlausibleTitle(normalized, profile)) return -100;
  const words = normalized.split(/\s+/).length;
  let score = Math.min(normalized.length, 120) * 0.3 + Math.min(words, 16) * 1.5;
  if (pageNo === 1) score += 35;
  else if (pageNo === 2) score += profile === "book" ? 24 : 10;
  else score -= 15;
  if (/(üzerine|hakkında|incelemesi|değerlendirmesi|analizi|tarihi|coğrafyası|mimarisi|kültürü|süreci|araştırması|menşei|seyirleri|sicili|kaynak)/i.test(normalized)) score += 10;
  if (normalized.length > 155) score -= 20;
  return score;
}

function extractDateFromText(text, profile = "general") {
  if (!text) return null;

  const validDate = (year, month, day) => {
    const date = new Date(Number(year), Number(month) - 1, Number(day));
    return date.getFullYear() === Number(year) && date.getMonth() === Number(month) - 1 && date.getDate() === Number(day);
  };

  if (profile === "invoice") {
    const labeledMatch = text.match(/(?:fatura\s*tarihi|düzenleme\s*tarihi|belge\s*tarihi|işlem\s*tarihi|tarih)\s*[:.]?\s*(0?[1-9]|[12]\d|3[01])[-./](0?[1-9]|1[0-2])[-./](20\d{2}|19\d{2})/i);
    if (labeledMatch && validDate(labeledMatch[3], labeledMatch[2], labeledMatch[1])) {
      return `${labeledMatch[3]}-${labeledMatch[2].padStart(2, "0")}-${labeledMatch[1].padStart(2, "0")}`;
    }
  }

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

  if (profile === "thesis" || profile === "book") {
    const monthYearMatch = text.match(
      new RegExp(`\\b(${Object.keys(trMonths).join("|")})\\s+(20\\d{2}|19\\d{2})\\b`, "i")
    );
    if (monthYearMatch) {
      const month = trMonths[monthYearMatch[1].toLocaleLowerCase("tr-TR")];
      return `${monthYearMatch[2]}-${month}-01`;
    }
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

function sanitizeFilename(name, literal = false) {
  const requested = Number.parseInt(maxLengthInput.value, 10);
  const maxLen = Number.isFinite(requested) ? Math.min(200, Math.max(20, requested)) : 95;
  const cleaned = (literal ? cleanWhitespace(name) : normalizeSpacingArtifacts(name))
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

  const cleanTitle = sanitizeFilename(getEffectiveTitle(item), Boolean(item.titleLocked)) || "Isimsiz_Calisma";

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

function syncRenameInputs() {
  document.querySelectorAll(".rename-input").forEach((inp) => {
    const it = processedItems.find((i) => i.id === inp.dataset.id);
    if (it) inp.value = it.keepOriginalName ? ensurePdfExtension(it.originalName) : it.newName;
  });
}

// Satırdaki isim kutusunun değerini veriye işler. Tabloyu YENİDEN ÇİZMEZ; böylece
// kutudan çıkarken basılan düğmenin (indir, ZIP vb.) tıklaması kaybolmaz.
function commitRenameInput(input, sync = true) {
  const target = processedItems.find((i) => i.id === input.dataset.id);
  if (!target || target.keepOriginalName) return false;
  const val = ensurePdfExtension(input.value);
  if (val === target.newName) {
    if (sync) input.value = val;
    return false;
  }
  target.newName = val;
  target.nameLocked = true;
  ensureUniqueNames();
  if (sync) syncRenameInputs();
  return true;
}

function commitAllRenameInputs() {
  let changed = false;
  document.querySelectorAll(".rename-input:not([disabled])").forEach((input) => {
    if (commitRenameInput(input, false)) changed = true;
  });
  if (changed) syncRenameInputs();
  return changed;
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
  if (dupCountEl) dupCountEl.textContent = duplicateItems.length;
  if (dupCountPill) dupCountPill.classList.toggle("hidden", !hasDuplicates);

  const visibleItems = showOnlyDuplicates ? duplicateItems : processedItems;
  const needsReview = processedItems.filter((item) => !item.keepOriginalName && (!item.workTitle || !item.extractedDate)).length;
  const keptOrigCount = processedItems.filter((item) => item.keepOriginalName).length;
  const currentProfileLabel = PROFILE_META[docProfileSelect.value || "general"]?.label || "Genel";
  const dupNote = hasDuplicates ? ` · ⚠️ ${duplicateItems.length} aynı içerikli kopya dosya tespit edildi` : "";
  const keptNote = keptOrigCount > 0 ? ` · 📌 ${keptOrigCount} dosyada orijinal isim korundu` : "";
  resultSummary.textContent = `Profil: ${currentProfileLabel} · ${processedItems.length} dosya hazır · ${needsReview} dosyada başlık veya tarih kontrolü önerilir${keptNote}${dupNote}.`;

  const fragment = document.createDocumentFragment();

  for (const item of visibleItems) {
    const tr = document.createElement("tr");
    if (item.duplicateGroupSize > 1) tr.classList.add("duplicate-row");
    if (item.keepOriginalName) tr.classList.add("kept-original-row");

    const effectiveTitle = item.titleLocked ? cleanWhitespace(getEffectiveTitle(item)) : normalizeSpacingArtifacts(getEffectiveTitle(item));
    const profileTag = PROFILE_META[item.docProfile || "general"]?.label || "Genel";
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
      ? `<img src="${item.thumbnailUrl}" loading="lazy" alt="${escapeHtml(item.originalName)} ilk sayfa" class="page-thumb" data-id="${item.id}" title="Metin seçmek ve büyük önizlemek için tıklayın" />`
      : `<div class="thumb-placeholder">Önizleme yok</div>`;

    const dateBadge = item.extractedDate
      ? `<span class="badge" title="${escapeHtml(item.dateSource || "")}">${escapeHtml(item.extractedDate)}</span>`
      : `<span class="badge badge-warn" title="Tarih bulunamadı">Yedek: ${escapeHtml(item.fileModifiedDate)}</span>`;
    const dupInline = item.duplicateGroupSize > 1
      ? `<span class="badge badge-dup" title="Eşleşen diğer dosyalar: ${escapeHtml(item.duplicatePeers.join(", "))}">Kopya ${item.duplicateIndex}/${item.duplicateGroupSize}</span>`
      : "";
    const thumbWrap = `<div class="thumb-wrap">${thumbHtml}${item.pageCount ? `<span class="thumb-pages">${item.pageCount}s</span>` : ""}</div>`;

    tr.innerHTML = `
      <td>${thumbWrap}</td>
      <td>
        <span class="orig-name">${escapeHtml(item.originalName)}</span>
        <div class="orig-meta">${dateBadge}${dupInline}</div>
      </td>
      <td>
        <div class="rename-cell-wrap">
          <input type="text" class="rename-input" value="${escapeHtml(item.newName)}" data-id="${item.id}" ${item.keepOriginalName ? "disabled" : ""} aria-label="Yeni dosya adı" />
          <div class="detected-line"><strong>${escapeHtml(effectiveTitle)}</strong> · <span class="badge badge-profile">${escapeHtml(profileTag)}</span> ${escapeHtml(noteText)} · ${item.titlePage || 1}. sayfa</div>
          <label class="keep-original-label ${item.keepOriginalName ? "active" : ""}">
            <input type="checkbox" class="keep-original-checkbox" data-id="${item.id}" ${item.keepOriginalName ? "checked" : ""} />
            <span>Orijinal isim kalsın</span>
          </label>
        </div>
      </td>
      <td class="action-cell">
        <button class="btn btn-primary btn-sm single-dl-btn" data-id="${item.id}" title="Değişikliği uygula ve indir" aria-label="Uygula ve indir"><svg class="ic"><use href="#i-download"/></svg><span class="btn-label">İndir</span></button>
        <button class="btn btn-danger btn-sm remove-btn" data-id="${item.id}" title="Listeden Çıkar" aria-label="Listeden çıkar"><svg class="ic"><use href="#i-x"/></svg><span class="btn-label">Çıkar</span></button>
      </td>
    `;

    fragment.appendChild(tr);
  }

  resultsBody.appendChild(fragment);

  document.querySelectorAll(".page-thumb").forEach((img) => {
    img.addEventListener("click", (e) => {
      const target = processedItems.find((i) => i.id === e.currentTarget.dataset.id);
      if (target) {
        openPreviewModal(target, 1);
      }
    });
  });

  document.querySelectorAll(".rename-input").forEach((input) => {
    input.addEventListener("change", (e) => commitRenameInput(e.target));
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        commitRenameInput(e.target);
      }
    });
  });

  document.querySelectorAll(".keep-original-checkbox").forEach((chk) => {
    chk.addEventListener("change", (e) => {
      const target = processedItems.find((i) => i.id === e.target.dataset.id);
      if (!target) return;
      target.keepOriginalName = Boolean(e.target.checked);
      target.nameLocked = false;
      target.newName = target.keepOriginalName
        ? ensurePdfExtension(target.originalName)
        : buildFilename(target);
      ensureUniqueNames();
      renderTable();
    });
  });

  document.querySelectorAll(".single-dl-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      const btnEl = e.currentTarget;
      const input = btnEl.closest("tr")?.querySelector(".rename-input");
      if (input) commitRenameInput(input);
      const target = processedItems.find((i) => i.id === btnEl.dataset.id);
      if (!target) return;
      triggerDownload(target.file, ensurePdfExtension(target.keepOriginalName ? target.originalName : target.newName));
    });
  });

  document.querySelectorAll(".remove-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      processedItems = processedItems.filter((i) => i.id !== e.currentTarget.dataset.id);
      if (!processedItems.some((i) => i.duplicateGroupSize > 1)) {
        showOnlyDuplicates = false;
        toggleDuplicatesBtn.classList.remove("active");
        setBtnLabel(toggleDuplicatesBtn, "search", "Sadece Kopyaları Göster");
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


// ---- v1.8.0: kural özeti (mobil) ve açılır kural paneli ----
const rulesCard = document.getElementById("rulesCard");
const rulesToggleBtn = document.getElementById("rulesToggleBtn");
const ruleChips = document.getElementById("ruleChips");

function selectedText(sel) {
  return sel?.options?.[sel.selectedIndex]?.text || "";
}

function updateRuleChips() {
  if (!ruleChips) return;
  ruleChips.innerHTML = "";
  const add = (text, cls = "") => {
    const el = document.createElement("span");
    el.className = `chip ${cls}`.trim();
    el.textContent = text;
    ruleChips.appendChild(el);
  };
  add(PROFILE_META[docProfileSelect.value]?.label || "Genel");
  add(selectedText(formatSelect), "mono");
  add(enableOcrCheckbox.checked ? "OCR Açık" : "OCR Kapalı", enableOcrCheckbox.checked ? "chip-green" : "");
}

function setRulesCollapsed(collapsed) {
  if (!rulesCard || !rulesToggleBtn) return;
  rulesCard.classList.toggle("rules-card-collapsed", collapsed);
  rulesToggleBtn.textContent = collapsed ? "Düzenle" : "Tamam";
  rulesToggleBtn.setAttribute("aria-expanded", String(!collapsed));
}

if (rulesToggleBtn) {
  rulesToggleBtn.addEventListener("click", () => {
    setRulesCollapsed(!rulesCard.classList.contains("rules-card-collapsed"));
  });
}
[docProfileSelect, titleSourceSelect, formatSelect, dateFallback, enableOcrCheckbox].forEach((el) => {
  el.addEventListener("change", updateRuleChips);
});
updateRuleChips();
setRulesCollapsed(true);

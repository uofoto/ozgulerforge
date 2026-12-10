// PDF.js worker yapılandırması
if (window.pdfjsLib) {
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
}

// Service Worker kaydı (PWA)
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch((err) => {
      console.warn("SW kaydı başarısız:", err);
    });
  });
}

// PWA Kurulum (Install Prompt)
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

// DOM Elemanları
const dropZone = document.getElementById("dropZone");
const fileInput = document.getElementById("fileInput");
const selectFilesBtn = document.getElementById("selectFilesBtn");
const statusBar = document.getElementById("statusBar");
const statusText = document.getElementById("statusText");
const progressFill = document.getElementById("progressFill");
const resultsCard = document.getElementById("resultsCard");
const resultsBody = document.getElementById("resultsBody");
const fileCountEl = document.getElementById("fileCount");

const formatSelect = document.getElementById("formatSelect");
const dateFallback = document.getElementById("dateFallback");
const maxLengthInput = document.getElementById("maxLength");
const enableOcrCheckbox = document.getElementById("enableOcr");

const reprocessBtn = document.getElementById("reprocessBtn");
const clearBtn = document.getElementById("clearBtn");
const downloadZipBtn = document.getElementById("downloadZipBtn");

// İşlenen dosyaların bellekteki listesi
let processedItems = [];

// Olay Dinleyicileri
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

reprocessBtn.addEventListener("click", () => {
  processedItems = processedItems.map((item) => {
    const newName = buildFilename(item);
    return { ...item, newName };
  });
  ensureUniqueNames();
  renderTable();
});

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
    a.download = `isimlendirilmis-pdfler-${today}.zip`;
    a.click();
    URL.revokeObjectURL(url);
  } finally {
    downloadZipBtn.disabled = false;
    downloadZipBtn.textContent = "📦 Tümünü ZIP İndir";
  }
});

// Ana İşleme Fonksiyonu
async function handleFiles(files) {
  statusBar.classList.remove("hidden");
  progressFill.style.width = "0%";

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    statusText.textContent = `Analiz ediliyor (${i + 1}/${files.length}): ${file.name}`;
    progressFill.style.width = `${Math.round(((i + 0.5) / files.length) * 100)}%`;

    try {
      const analysis = await analyzePdf(file);
      const item = {
        id: crypto.randomUUID(),
        file,
        originalName: file.name,
        extractedTitle: analysis.title,
        extractedDate: analysis.date,
        dateSource: analysis.dateSource,
        fileModifiedDate: formatDateObj(new Date(file.lastModified)),
        newName: ""
      };
      item.newName = buildFilename(item);
      processedItems.push(item);
    } catch (err) {
      console.error("PDF okuma hatası:", file.name, err);
      const fallbackTitle = sanitizeFilename(file.name.replace(/\.pdf$/i, ""));
      const item = {
        id: crypto.randomUUID(),
        file,
        originalName: file.name,
        extractedTitle: fallbackTitle,
        extractedDate: null,
        dateSource: "Okunamadı",
        fileModifiedDate: formatDateObj(new Date(file.lastModified)),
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
  setTimeout(() => statusBar.classList.add("hidden"), 2500);
}

// PDF İçinden İlk Başlık ve Tarih Çıkarma
async function analyzePdf(file) {
  const buffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
  const page = await pdf.getPage(1);
  const textContent = await page.getTextContent();

  // Metin öğelerini Y koordinatına (yukarıdan aşağı) ve X koordinatına göre sırala
  const rawItems = textContent.items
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

  // Aynı satırdaki parçaları birleştir (Y farkı < 4px)
  rawItems.sort((a, b) => b.y - a.y || a.x - b.x);
  const lines = [];
  for (const item of rawItems) {
    const existingLine = lines.find((l) => Math.abs(l.y - item.y) < 4.5);
    if (existingLine) {
      existingLine.text += " " + item.str;
      existingLine.maxFont = Math.max(existingLine.maxFont, item.fontSize);
    } else {
      lines.push({
        y: item.y,
        text: item.str,
        maxFont: item.fontSize
      });
    }
  }

  let fullText = lines.map((l) => l.text).join("\n");

  // Eğer sayfada seçilebilir metin yoksa ve OCR açıksa Tesseract çalıştır
  if (fullText.trim().length < 10 && enableOcrCheckbox.checked && window.Tesseract) {
    statusText.textContent = `OCR çalıştırılıyor: ${file.name} (taranmış belge)...`;
    const viewport = page.getViewport({ scale: 2.0 });
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    await page.render({ canvasContext: ctx, viewport }).promise;

    const ocrResult = await Tesseract.recognize(canvas, "tur+eng");
    fullText = ocrResult.data.text || "";
    const ocrLines = fullText
      .split("\n")
      .map((t) => t.trim())
      .filter((t) => t.length > 2);

    const title = pickBestTitleFromStrings(ocrLines) || file.name.replace(/\.pdf$/i, "");
    const date = extractDateFromText(fullText);
    return {
      title,
      date,
      dateSource: date ? "Belge İçeriği (OCR)" : "Bulunamadı"
    };
  }

  // İlk başlığı belirle:
  // Sayfanın üst yarısındaki anlamlı satırlar içinden en büyük puntolu veya ilk anlamlı başlık satırını seç
  const meaningfulLines = lines
    .map((l) => ({
      ...l,
      clean: l.text.replace(/\s+/g, " ").trim()
    }))
    .filter((l) => isValidTitleCandidate(l.clean));

  let selectedTitle = "";
  if (meaningfulLines.length > 0) {
    // İlk 12 anlamlı satır içinde maksimum puntoyu bul
    const topCandidates = meaningfulLines.slice(0, 12);
    const maxFont = Math.max(...topCandidates.map((c) => c.maxFont));
    // Maksimum puntoya yakın (%90+) ilk satırı başlık olarak al
    const prominentLine = topCandidates.find((c) => c.maxFont >= maxFont * 0.9);
    selectedTitle = prominentLine ? prominentLine.clean : topCandidates[0].clean;
  } else {
    selectedTitle = file.name.replace(/\.pdf$/i, "");
  }

  // Tarih tespiti (önce metin içi, sonra PDF metadata)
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
    title: selectedTitle,
    date: detectedDate,
    dateSource
  };
}

function isValidTitleCandidate(text) {
  if (!text || text.length < 3) return false;
  // Sadece rakam, tarih veya sembollerden oluşan satırları başlık sayma
  if (/^[\d\s./:-]+$/.test(text)) return false;
  // Sayfa numarası kalıplarını ele
  if (/^(sayfa|page)\s*\d+/i.test(text)) return false;
  return true;
}

function pickBestTitleFromStrings(strList) {
  return strList.find((s) => isValidTitleCandidate(s)) || "";
}

// Metin İçinden Tarih Çıkarma (GG.AA.YYYY, YYYY-AA-GG, "10 Aralık 2026" vb.)
function extractDateFromText(text) {
  if (!text) return null;

  // 1. YYYY-MM-DD veya YYYY.MM.DD veya YYYY/MM/DD
  const isoMatch = text.match(/\b(20\d{2}|19\d{2})[-./](0?[1-9]|1[0-2])[-./](0?[1-9]|[12]\d|3[01])\b/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2].padStart(2, "0")}-${isoMatch[3].padStart(2, "0")}`;
  }

  // 2. DD.MM.YYYY veya DD/MM/YYYY veya DD-MM-YYYY
  const dmyMatch = text.match(/\b(0?[1-9]|[12]\d|3[01])[-./](0?[1-9]|1[0-2])[-./](20\d{2}|19\d{2})\b/);
  if (dmyMatch) {
    return `${dmyMatch[3]}-${dmyMatch[2].padStart(2, "0")}-${dmyMatch[1].padStart(2, "0")}`;
  }

  // 3. Türkçe Ay İsimleri (ör: 10 Aralık 2026)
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
  // Format genelde: D:20261210082500+03'00'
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
  const maxLen = parseInt(maxLengthInput.value, 10) || 65;
  return name
    .replace(/[\\/:*?"<>|\r\n\t]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen)
    .trim();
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

  const cleanTitle = sanitizeFilename(item.extractedTitle) || "Isimsiz_Belge";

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

    const activeDateDisplay = item.extractedDate
      ? `<span class="badge">${item.extractedDate}</span><br><small class="hint">${item.dateSource}</small>`
      : `<span class="badge badge-warn">Yok</span><br><small class="hint">Yedek: ${item.fileModifiedDate}</small>`;

    tr.innerHTML = `
      <td><small>${escapeHtml(item.originalName)}</small></td>
      <td>${activeDateDisplay}</td>
      <td>${escapeHtml(item.extractedTitle)}</td>
      <td>
        <input type="text" class="rename-input" value="${escapeHtml(item.newName)}" data-id="${item.id}" />
      </td>
      <td>
        <button class="btn btn-primary btn-sm single-dl-btn" data-id="${item.id}" title="Tekil İndir">⬇️</button>
        <button class="btn btn-danger btn-sm remove-btn" data-id="${item.id}" title="Listeden Çıkar">✕</button>
      </td>
    `;

    resultsBody.appendChild(tr);
  }

  // Manuel isim düzenleme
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

  // Tekil indirme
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

  // Satır silme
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

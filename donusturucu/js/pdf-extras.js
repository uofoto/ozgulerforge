// PDF sıkıştırma ve sayfa düzenleme araçları.
// PDF.js sayfa önizlemelerini üretir; pdf-lib düzenlenmiş PDF'i yerel olarak yazar.
import { stampDocument } from './pdf-stamp.js';

export function initPdfExtras({ $, $$, el, fmtSize, stemOf, openWithPdfJs, loadPdfLib, setStatus, withBusy, makeResult, destroyPdf, friendlyPdfError, shareQuietly, attachCancel, warnLarge, yieldUi }) {
  initPdfCompression($('[data-tool="compress"]'));
  initPageEditor($('[data-tool="pages"]'));

  // Kademeli sıkıştırma basamakları. "Metni koru" basamakları yalnızca gömülü JPEG görselleri küçültür;
  // "görsele çevir" basamakları (yalnızca hedef boyuta ulaşmak için) her sayfayı resme çevirir.
  const KEEP_STEPS = [{ maxSide: 1600, jpeg: 0.68 }, { maxSide: 1200, jpeg: 0.55 }, { maxSide: 900, jpeg: 0.45 }, { maxSide: 700, jpeg: 0.36 }];
  const RASTER_STEPS = [{ dpi: 150, jpeg: 0.7 }, { dpi: 110, jpeg: 0.55 }, { dpi: 80, jpeg: 0.45 }, { dpi: 60, jpeg: 0.38 }];

  // Gömülü DCT (JPEG) görselleri yeniden boyutlandırıp yeniden sıkıştırır; küçülmüyorsa dokunmaz.
  async function shrinkEmbeddedImages(PDFLib, bytes, profile, onProgress) {
    const { PDFDocument, PDFName, PDFRawStream, PDFArray, PDFBool } = PDFLib;
    const doc = await PDFDocument.load(bytes, { updateMetadata: false });
    const ctx = doc.context;
    const N = n => PDFName.of(n);
    const entries = ctx.enumerateIndirectObjects().filter(([, o]) => o instanceof PDFRawStream && o.dict.get(N('Subtype')) === N('Image'));
    let replaced = 0;
    for (let i = 0; i < entries.length; i++) {
      const [ref, obj] = entries[i];
      onProgress?.(i + 1, entries.length);
      const d = obj.dict;
      const filter = d.get(N('Filter'));
      const isDct = filter === N('DCTDecode') || (filter instanceof PDFArray && filter.size() === 1 && filter.get(0) === N('DCTDecode'));
      if (!isDct || obj.contents.length < 20 * 1024) continue;
      const im = d.get(N('ImageMask'));
      if (im instanceof PDFBool && im.asBoolean()) continue;
      if (d.has(N('Decode')) || d.get(N('Mask')) instanceof PDFArray) continue;
      // Yalnızca RGB/Gri (DeviceRGB, DeviceGray ya da bunların ICC profili) görseller; CMYK atlanır.
      let cs = d.get(N('ColorSpace')), comps = 0;
      if (cs === N('DeviceRGB')) comps = 3; else if (cs === N('DeviceGray')) comps = 1;
      else if (cs instanceof PDFArray && cs.get(0) === N('ICCBased')) {
        const icc = ctx.lookup(cs.get(1));
        const n = icc?.dict?.get(N('N'));
        comps = n?.asNumber ? n.asNumber() : 0;
      }
      if (comps !== 3 && comps !== 1) continue;
      const w = d.get(N('Width'))?.asNumber?.(), h = d.get(N('Height'))?.asNumber?.();
      if (!w || !h) continue;
      try {
        const bmp = await createImageBitmap(new Blob([obj.contents], { type: 'image/jpeg' }), { imageOrientation: 'none', colorSpaceConversion: 'none' });
        const k = Math.min(1, profile.maxSide / Math.max(bmp.width, bmp.height));
        const nw = Math.max(1, Math.round(bmp.width * k)), nh = Math.max(1, Math.round(bmp.height * k));
        const cv = document.createElement('canvas'); cv.width = nw; cv.height = nh;
        const c2 = cv.getContext('2d', { alpha: false });
        c2.fillStyle = '#fff'; c2.fillRect(0, 0, nw, nh);
        c2.drawImage(bmp, 0, 0, nw, nh); bmp.close?.();
        const blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', profile.jpeg));
        cv.width = cv.height = 0;
        if (!blob) continue;
        const out = new Uint8Array(await blob.arrayBuffer());
        if (out.length >= obj.contents.length * 0.9) continue; // anlamlı kazanç yok
        const nd = ctx.obj({ Type: 'XObject', Subtype: 'Image', Width: nw, Height: nh, ColorSpace: 'DeviceRGB', BitsPerComponent: 8, Filter: 'DCTDecode' });
        const sm = d.get(N('SMask')); if (sm) nd.set(N('SMask'), sm);
        const mk = d.get(N('Mask')); if (mk) nd.set(N('Mask'), mk);
        ctx.assign(ref, PDFRawStream.of(nd, out));
        replaced++;
      } catch { /* bu görseli olduğu gibi bırak */ }
    }
    doc.setProducer('Kontak Studio'); doc.setCreator('Kontak Studio');
    return { bytes: await doc.save({ useObjectStreams: true }), replaced, total: entries.length };
  }

  function initPdfCompression(section) {
    if (!section) return;
    const state = { file: null, doc: null, bytes: null, token: 0, busy: false };
    const info = $('.pdf-fileinfo', section);
    const opts = $('.pdf-opts', section);
    const target = $('[data-opt="target"]', section);
    const runBtn = $('[data-act="run"]', section);
    const rasterBtn = $('[data-act="raster"]', section);
    const clearBtn = $('[data-act="clear"]', section);
    const compare = $('.pdf-size-compare', section);
    const result = makeResult($('.pdf-result', section));
    const cancel = attachCancel(runBtn);
    const reset = () => {
      state.token++;
      state.file = null;
      state.bytes = null;
      destroyPdf(state.doc);
      state.doc = null;
      info.hidden = true;
      opts.hidden = true;
      compare.hidden = true;
      runBtn.disabled = true;
      rasterBtn.hidden = true;
      clearBtn.disabled = true;
      result.clear();
      setStatus(section, '');
    };
    $$('[data-target]', section).forEach(b => b.addEventListener('click', () => { target.value = b.dataset.target; }));

    bindPdfInput(section, async files => {
      if (state.busy) { setStatus(section, 'İşlem sürerken yeni PDF seçilemez.'); return; }
      reset();
      const token = state.token;
      const file = files[0];
      state.file = file;
      warnLarge(section, [file]);
      setStatus(section, 'PDF inceleniyor…');
      try {
        state.bytes = await file.arrayBuffer();
        const doc = await openWithPdfJs(state.bytes.slice(0));
        if (token !== state.token) { destroyPdf(doc); return; }
        state.doc = doc;
        info.textContent = `${file.name} · ${doc.numPages} sayfa · ${fmtSize(file.size)}`;
        info.hidden = false;
        opts.hidden = false;
        runBtn.disabled = false;
        clearBtn.disabled = false;
        setStatus(section, '');
      } catch (e) {
        if (token !== state.token) return;
        reset();
        setStatus(section, 'PDF açılamadı: ' + friendlyPdfError(e), true);
      }
    });
    section._hasLoadedFiles = () => !!state.file;
    clearBtn.addEventListener('click', () => { if (window.__app) window.__app.sharedPdfFiles = []; reset(); });

    // Sayfaları görsele çevirir (metin kaybolur). pdf.js'te scale 1 = 72 DPI; çıktı sayfası özgün boyutta kalır.
    async function rasterize(step, token, setLabel) {
      const { PDFDocument } = await loadPdfLib();
      const out = await PDFDocument.create();
      for (let pageNo = 1; pageNo <= state.doc.numPages; pageNo++) {
        cancel.check();
        if (token !== state.token) throw Object.assign(new Error('İşlem iptal edildi.'), { cancelled: true });
        setLabel(`Sayfa ${pageNo}/${state.doc.numPages}…`);
        const page = await state.doc.getPage(pageNo);
        const base = page.getViewport({ scale: 1 });
        const scale = Math.min(step.dpi / 72, 3000 / Math.max(base.width, base.height));
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.ceil(viewport.width));
        canvas.height = Math.max(1, Math.ceil(viewport.height));
        const context = canvas.getContext('2d', { alpha: false });
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvas, canvasContext: context, viewport, background: '#ffffff' }).promise;
        const jpeg = await new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Sayfa görseli oluşturulamadı.')), 'image/jpeg', step.jpeg));
        const embedded = await out.embedJpg(new Uint8Array(await jpeg.arrayBuffer()));
        const outPage = out.addPage([base.width, base.height]);
        outPage.drawImage(embedded, { x: 0, y: 0, width: base.width, height: base.height });
        canvas.width = 0; canvas.height = 0;
        page.cleanup();
        await yieldUi();
      }
      out.setProducer('Kontak Studio'); out.setCreator('Kontak Studio');
      return new Blob([await out.save({ useObjectStreams: true })], { type: 'application/pdf' });
    }

    async function execute(forceRaster) {
      if (!state.file || !state.doc) return;
      state.busy = true;
      clearBtn.disabled = true;
      cancel.start();
      const token = state.token;
      const targetBytes = Number(String(target.value).replace(',', '.')) > 0 ? Number(String(target.value).replace(',', '.')) * 1048576 : 0;
      compare.hidden = true; rasterBtn.hidden = true;
      result.clear();
      try {
        await withBusy(runBtn, 'Küçültülüyor…', async setLabel => {
          const PDFLib = await loadPdfLib();
          let best = null;
          const consider = (blob, kind, replaced = 0) => { if (!best || blob.size < best.blob.size) best = { blob, kind, replaced }; };
          const done = () => targetBytes && best && best.blob.size <= targetBytes;
          if (!forceRaster) {
            // Önce metin korunur. Hedef yoksa tek (dengeli) deneme; hedef varsa hedefe ulaşana dek kademeli.
            const steps = targetBytes ? KEEP_STEPS : KEEP_STEPS.slice(0, 1);
            for (let k = 0; k < steps.length; k++) {
              const r = await shrinkEmbeddedImages(PDFLib, state.bytes, steps[k], (i, n) => {
                cancel.check();
                setLabel(`Görseller ${i}/${n}…`);
                setStatus(section, `Görseller küçültülüyor · deneme ${k + 1}/${steps.length} · ${i}/${n}`);
              });
              consider(new Blob([r.bytes], { type: 'application/pdf' }), 'keep', r.replaced);
              if (done()) break;
              await yieldUi();
            }
          }
          if (forceRaster || (targetBytes && !done())) {
            const steps = forceRaster && !targetBytes ? [RASTER_STEPS[1]] : RASTER_STEPS;
            for (let k = 0; k < steps.length; k++) {
              setStatus(section, `Sayfalar görsele çevriliyor · deneme ${k + 1}/${steps.length}`);
              consider(await rasterize(steps[k], token, setLabel), 'raster');
              if (done()) break;
            }
          }
          showResult(best, targetBytes);
        });
      } catch (e) {
        setStatus(section, e?.cancelled ? 'İşlem iptal edildi.' : 'PDF küçültülemedi: ' + friendlyPdfError(e), !e?.cancelled);
      } finally {
        cancel.end();
        state.busy = false;
        clearBtn.disabled = !state.file;
      }
    }

    function showResult(best, targetBytes) {
      const blob = best.blob;
      const reduction = state.file.size - blob.size;
      const percent = state.file.size ? Math.abs(reduction / state.file.size * 100).toFixed(1) : '0.0';
      $('[data-size-before]', compare).textContent = fmtSize(state.file.size);
      compare.hidden = false;
      const stem = stemOf(state.file.name);
      if (reduction <= 0) {
        // Küçülmeyen çıktı sunulmaz; orijinal zaten en iyisi.
        $('[data-size-after]', compare).textContent = fmtSize(state.file.size);
        $('[data-size-delta]', compare).textContent = 'Küçülmedi; orijinal dosya korundu.';
        result.clear();
        setStatus(section, 'Bu PDF daha fazla küçültülemedi.');
        return;
      }
      $('[data-size-after]', compare).textContent = fmtSize(blob.size);
      $('[data-size-delta]', compare).textContent = `${fmtSize(reduction)} (%${percent}) küçüldü.`;
      result.show([{ name: `${stem}-kucuk.pdf`, blob }], `${stem}-kucuk.zip`);
      const parts = [];
      if (best.kind === 'raster') parts.push('Sayfalar görsele çevrildi; metin artık seçilemez ve aranamaz.');
      else parts.push(best.replaced ? 'Metin ve bağlantılar korundu.' : 'Küçültülebilir görsel yoktu; yalnızca yapı en iyilendi, metin korundu.');
      if (targetBytes && blob.size > targetBytes) parts.push(`Hedefe (${fmtSize(targetBytes)}) ulaşılamadı; ulaşılabilen en küçük sonuç sunuldu.`);
      // Hedefsiz otomatik modda kazanç azsa, metni feda ederek denemeyi öner.
      if (!targetBytes && best.kind === 'keep' && reduction / state.file.size < 0.1) {
        parts.push('Kazanç az. Metin seçilebilirliği gerekmiyorsa aşağıdaki düğmeyle daha fazla küçültebilirsiniz.');
        rasterBtn.hidden = false;
      }
      setStatus(section, parts.join(' '));
    }

    runBtn.addEventListener('click', () => execute(false));
    rasterBtn.addEventListener('click', () => execute(true));
  }

  function bindPdfInput(section, onFiles) {
    const drop = $('.pt-drop', section);
    const input = $('input[type="file"]', section);
    const handle = (files, { fromShared = false } = {}) => {
      const pdfs = [...(files || [])].filter(f => f.type === 'application/pdf' || /\.pdf$/i.test(f.name));
      if (!pdfs.length) { setStatus(section, 'Lütfen bir PDF dosyası seçin.', true); return; }
      if (!fromShared) shareQuietly('pdf', pdfs);
      if (pdfs.length > 1) setStatus(section, 'Bu araç tek PDF ile çalışır; ilk dosya kullanılacak.');
      onFiles(pdfs);
    };
    section._applySharedFiles = files => handle(files, { fromShared: true });
    input.addEventListener('change', () => { handle(input.files); input.value = ''; });
    ['dragenter', 'dragover'].forEach(type => drop.addEventListener(type, e => { e.preventDefault(); e.stopPropagation(); drop.classList.add('over'); }));
    ['dragleave', 'drop'].forEach(type => drop.addEventListener(type, e => { e.preventDefault(); drop.classList.remove('over'); }));
    drop.addEventListener('drop', e => { e.stopPropagation(); handle(e.dataTransfer?.files); });
  }

  function initPageEditor(section) {
    if (!section) return;
    const state = { file: null, bytes: null, doc: null, pages: [], token: 0, nextId: 1, draggingId: null, loading: false, busy: false };
    const drop = $('.pt-drop', section);
    const input = $('input[type="file"]', section);
    const info = $('.pdf-fileinfo', section);
    const grid = $('.pdf-page-grid', section);
    const runBtn = $('[data-act="run"]', section);
    const clearBtn = $('[data-act="clear"]', section);
    const result = makeResult($('.pdf-result', section));
    const tools = $('.pdf-opts', section);
    const rotateAllBtn = $('[data-act="rotateall"]', section);
    const numbersOpt = $('[data-opt="pageNumbers"]', section), numberPos = $('[data-opt="numberPosition"]', section);
    const markOpt = $('[data-opt="watermark"]', section), opacityOpt = $('[data-opt="opacity"]', section);

    const reset = () => {
      state.token++;
      if (tools) tools.hidden = true;
      if (numbersOpt) { numbersOpt.checked = false; markOpt.value = ''; }
      state.file = null; state.bytes = null; state.pages = []; state.loading = false; state.busy = false;
      destroyPdf(state.doc);
      state.doc = null;
      info.hidden = true; info.textContent = '';
      grid.replaceChildren(); grid.hidden = true;
      runBtn.disabled = true; clearBtn.disabled = true;
      result.clear(); setStatus(section, '');
    };
    const findCard = id => [...grid.children].find(card => card.dataset.pageId === String(id));
    const updatePositions = () => {
      state.pages.forEach((item, index) => {
        const card = findCard(item.id);
        if (!card) return;
        $('[data-page-label]', card).textContent = `Sayfa ${index + 1}`;
        $('[data-page-action="up"]', card).disabled = index === 0;
        $('[data-page-action="down"]', card).disabled = index === state.pages.length - 1;
        $('[data-page-action="delete"]', card).disabled = state.pages.length <= 1;
      });
      runBtn.disabled = !state.file || !state.pages.length || state.loading || state.busy;
      if (rotateAllBtn) rotateAllBtn.disabled = !state.file || state.loading || state.busy;
      clearBtn.disabled = !state.file || state.loading || state.busy;
    };
    const cardFor = item => {
      const canvas = el('canvas', { class: 'pdf-page-thumb', 'aria-label': 'Sayfa önizlemesi' });
      const card = el('article', { class: 'pdf-page-card', role: 'listitem', draggable: 'true', 'data-page-id': item.id },
        el('div', { class: 'pdf-page-card-head' }, el('strong', { 'data-page-label': true }, 'Sayfa')),
        canvas,
        el('div', { class: 'pdf-page-actions' },
          el('button', { type: 'button', class: 'btn ghost small', 'data-page-action': 'up', 'aria-label': 'Sayfayı yukarı taşı', title: 'Yukarı taşı' }, '↑'),
          el('button', { type: 'button', class: 'btn ghost small', 'data-page-action': 'down', 'aria-label': 'Sayfayı aşağı taşı', title: 'Aşağı taşı' }, '↓'),
          el('button', { type: 'button', class: 'btn ghost small', 'data-page-action': 'rotate', 'aria-label': 'Sayfayı 90 derece döndür', title: '90° sağa döndür' }, '↻'),
          el('button', { type: 'button', class: 'btn ghost small', 'data-page-action': 'duplicate', 'aria-label': 'Sayfayı çoğalt', title: 'Çoğalt' }, '⧉'),
          el('button', { type: 'button', class: 'btn ghost small', 'data-page-action': 'delete', 'aria-label': 'Sayfayı sil', title: 'Sil' }, '×')));
      return card;
    };
    const renderThumb = async (item, card, token) => {
      const page = await state.doc.getPage(item.sourcePage + 1);
      if (token !== state.token) return;
      const rotation = ((page.rotate || 0) + item.rotation) % 360;
      const base = page.getViewport({ scale: 1, rotation });
      const scale = Math.min(0.5, 160 / base.width, 210 / base.height);
      const viewport = page.getViewport({ scale, rotation });
      const canvas = $('.pdf-page-thumb', card);
      canvas.width = Math.max(1, Math.ceil(viewport.width));
      canvas.height = Math.max(1, Math.ceil(viewport.height));
      await page.render({ canvasContext: canvas.getContext('2d'), viewport, background: '#ffffff' }).promise;
      page.cleanup();
    };
    const renderAll = async token => {
      grid.replaceChildren(); grid.hidden = false;
      for (let i = 0; i < state.pages.length; i++) {
        if (token !== state.token) return;
        const item = state.pages[i];
        const card = cardFor(item);
        grid.append(card);
        updatePositions();
        setStatus(section, `Sayfa önizlemesi hazırlanıyor… ${i + 1}/${state.pages.length}`);
        await renderThumb(item, card, token);
      }
      updatePositions();
      setStatus(section, `${state.pages.length} sayfa hazır. Sıralayıp düzenleyebilirsiniz.`);
    };
    const loadFile = async (file, { fromShared = false } = {}) => {
      if (state.busy) { setStatus(section, 'PDF kaydedilirken yeni dosya seçilemez.'); return; }
      if (!fromShared && file) shareQuietly('pdf', [file]);
      reset();
      const token = state.token;
      state.loading = true;
      state.file = file;
      setStatus(section, 'PDF sayfaları yükleniyor…');
      try {
        state.bytes = await file.arrayBuffer();
        const doc = await openWithPdfJs(state.bytes.slice(0));
        if (token !== state.token) { destroyPdf(doc); return; }
        state.doc = doc;
        state.pages = Array.from({ length: doc.numPages }, (_, i) => ({ id: state.nextId++, sourcePage: i, rotation: 0 }));
        info.textContent = `${file.name} · ${doc.numPages} sayfa · ${fmtSize(file.size)}`;
        info.hidden = false; grid.hidden = false; clearBtn.disabled = true;
        warnLarge(section, [file]);
        if (tools) tools.hidden = false;
        await renderAll(token);
        if (token === state.token) { state.loading = false; updatePositions(); }
      } catch (e) {
        if (token !== state.token) return;
        reset(); setStatus(section, 'PDF açılamadı: ' + friendlyPdfError(e), true);
      }
    };
    input.addEventListener('change', () => { const file = input.files?.[0]; input.value = ''; if (file) loadFile(file); });
    ['dragenter', 'dragover'].forEach(type => drop.addEventListener(type, e => { e.preventDefault(); e.stopPropagation(); drop.classList.add('over'); }));
    ['dragleave', 'drop'].forEach(type => drop.addEventListener(type, e => { e.preventDefault(); drop.classList.remove('over'); }));
    drop.addEventListener('drop', e => {
      e.stopPropagation();
      const file = [...(e.dataTransfer?.files || [])].find(f => f.type === 'application/pdf' || /\.pdf$/i.test(f.name));
      if (file) loadFile(file); else setStatus(section, 'Lütfen bir PDF dosyası seçin.', true);
    });
    section._hasLoadedFiles = () => !!state.file || !!state.loading;
    if (!section._applySharedFiles) section._applySharedFiles = files => { if (files?.[0]) loadFile(files[0], { fromShared: true }); };
    clearBtn.addEventListener('click', () => { if (window.__app) window.__app.sharedPdfFiles = []; reset(); });

    rotateAllBtn?.addEventListener('click', async () => {
      if (state.busy || state.loading || !state.pages.length) return;
      result.clear(); rotateAllBtn.disabled = true;
      try {
        for (const item of state.pages) {
          item.rotation = (item.rotation + 90) % 360;
          const card = findCard(item.id);
          if (card) await renderThumb(item, card, state.token);
        }
        setStatus(section, 'Tüm sayfalar 90° sağa döndürüldü.');
      } catch (err) { setStatus(section, 'Önizleme güncellenemedi: ' + friendlyPdfError(err), true); }
      finally { rotateAllBtn.disabled = false; }
    });

    const moveItem = (from, to) => {
      if (from < 0 || to < 0 || from >= state.pages.length || to >= state.pages.length || from === to) return;
      const [item] = state.pages.splice(from, 1);
      state.pages.splice(to, 0, item);
      const card = findCard(item.id);
      const beforeItem = state.pages[to + 1];
      const before = beforeItem ? findCard(beforeItem.id) : null;
      grid.insertBefore(card, before);
      result.clear(); updatePositions();
      setStatus(section, 'Sayfa sırası güncellendi.');
    };
    grid.addEventListener('click', async e => {
      if (state.busy || state.loading) return;
      const button = e.target.closest('[data-page-action]');
      if (!button) return;
      const card = button.closest('.pdf-page-card');
      const index = state.pages.findIndex(item => item.id === Number(card?.dataset.pageId));
      if (index < 0) return;
      const item = state.pages[index];
      const action = button.dataset.pageAction;
      result.clear();
      if (action === 'up') moveItem(index, index - 1);
      else if (action === 'down') moveItem(index, index + 1);
      else if (action === 'rotate') {
        item.rotation = (item.rotation + 90) % 360;
        button.disabled = true;
        try { await renderThumb(item, card, state.token); setStatus(section, `${$('[data-page-label]', card).textContent} 90° sağa döndürüldü.`); }
        catch (err) { setStatus(section, 'Önizleme güncellenemedi: ' + (err?.message || 'Bilinmeyen hata.'), true); }
        finally { button.disabled = false; }
      } else if (action === 'duplicate') {
        const clone = { ...item, id: state.nextId++ };
        state.pages.splice(index + 1, 0, clone);
        const newCard = cardFor(clone);
        card.after(newCard); updatePositions();
        try { await renderThumb(clone, newCard, state.token); setStatus(section, `${state.pages.length} sayfa. Sayfa çoğaltıldı.`); }
        catch (err) { setStatus(section, 'Önizleme güncellenemedi: ' + (err?.message || 'Bilinmeyen hata.'), true); }
      } else if (action === 'delete') {
        if (state.pages.length <= 1) { setStatus(section, 'PDF’te en az bir sayfa kalmalı.'); return; }
        state.pages.splice(index, 1); card.remove(); updatePositions();
        setStatus(section, `Sayfa silindi · ${state.pages.length} sayfa kaldı.`);
      }
    });
    grid.addEventListener('dragstart', e => {
      const card = e.target.closest('.pdf-page-card');
      if (!card || e.target.closest('button')) { e.preventDefault(); return; }
      state.draggingId = Number(card.dataset.pageId);
      card.classList.add('is-dragging');
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', String(state.draggingId));
    });
    grid.addEventListener('dragend', e => { e.target.closest('.pdf-page-card')?.classList.remove('is-dragging'); state.draggingId = null; });
    grid.addEventListener('dragover', e => { if (e.target.closest('.pdf-page-card')) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; } });
    grid.addEventListener('drop', e => {
      const target = e.target.closest('.pdf-page-card');
      if (!target || !state.draggingId) return;
      e.preventDefault();
      const from = state.pages.findIndex(item => item.id === state.draggingId);
      const to = state.pages.findIndex(item => item.id === Number(target.dataset.pageId));
      moveItem(from, to);
    });

    runBtn.addEventListener('click', async () => {
      if (!state.file || !state.pages.length) return;
      state.busy = true; grid.inert = true; input.disabled = true; clearBtn.disabled = true;
      result.clear();
      try {
        await withBusy(runBtn, 'PDF oluşturuluyor…', async setLabel => {
          const PDFLib = await loadPdfLib();
          const { PDFDocument, degrees } = PDFLib;
          const src = await PDFDocument.load(state.bytes, { updateMetadata: false });
          const originals = src.getPages();
          const out = await PDFDocument.create();
          // copyPages çağrısı başına ortak kaynaklar (font, görsel) bir kez kopyalanır. Her sayfa için ayrı çağrı
          // dosyayı katlayarak şişirirdi; bu yüzden tüm sayfalar tek turda, aynı sayfanın tekrarları ek turlarda kopyalanır.
          const rounds = []; const seen = new Map();
          state.pages.forEach((item, i) => {
            const n = seen.get(item.sourcePage) || 0; seen.set(item.sourcePage, n + 1);
            (rounds[n] ||= []).push(i);
          });
          const copies = new Array(state.pages.length);
          for (let r = 0; r < rounds.length; r++) {
            setLabel(`Sayfalar kopyalanıyor… ${r + 1}/${rounds.length}`);
            setStatus(section, `Düzenlenmiş PDF oluşturuluyor… ${r + 1}/${rounds.length}`);
            const idxs = rounds[r];
            const got = await out.copyPages(src, idxs.map(i => state.pages[i].sourcePage));
            idxs.forEach((i, k) => { copies[i] = got[k]; });
          }
          for (let i = 0; i < state.pages.length; i++) {
            const item = state.pages[i];
            const angle = ((originals[item.sourcePage].getRotation().angle + item.rotation) % 360 + 360) % 360;
            copies[i].setRotation(degrees(angle));
            out.addPage(copies[i]);
          }
          await stampDocument(PDFLib, out, { numbers: !!numbersOpt?.checked, numberPosition: numberPos?.value, mark: markOpt?.value, opacity: Number(opacityOpt?.value) || 0.22 }, setLabel);
          out.setProducer('Kontak Studio'); out.setCreator('Kontak Studio');
          const blob = new Blob([await out.save({ useObjectStreams: true })], { type: 'application/pdf' });
          const stem = stemOf(state.file.name);
          result.show([{ name: `${stem}-sayfa-duzenlendi.pdf`, blob }], `${stem}-sayfa-duzenlendi.zip`);
          setStatus(section, `Düzenleme tamamlandı · ${state.pages.length} sayfa. Orijinal PDF korunur.`);
        });
      } catch (e) { setStatus(section, 'Düzenlenmiş PDF oluşturulamadı: ' + friendlyPdfError(e), true); }
      finally {
        state.busy = false; grid.inert = false; input.disabled = false;
        updatePositions();
      }
    });
  }
}

const PREVIEW_SELECTOR = [
  '.pdf-upload-page', '.pdf-upload-image', '.pdf-result-image', '.pdf-page-thumb',
  '.thumb', '.pdf-thumb', '#edPreview', '#rdCanvas',
].join(',');

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function initPreviewZoom() {
  if (document.querySelector('#previewZoomDialog')) return;

  const dialog = document.createElement('dialog');
  dialog.id = 'previewZoomDialog';
  dialog.className = 'preview-zoom-dialog';
  dialog.setAttribute('aria-label', 'Görsel ve PDF önizlemesi');

  const shell = document.createElement('div');
  shell.className = 'preview-zoom-shell';
  const toolbar = document.createElement('header');
  toolbar.className = 'preview-zoom-toolbar';
  const title = document.createElement('h2');
  title.className = 'preview-zoom-title';
  title.id = 'previewZoomTitle';
  const controls = document.createElement('div');
  controls.className = 'preview-zoom-controls';
  const stage = document.createElement('div');
  stage.className = 'preview-zoom-stage';
  stage.tabIndex = 0;
  stage.setAttribute('aria-label', 'Önizleme. Yakınlaştırmak için tekerleği veya parmak hareketlerini kullanın.');
  const content = document.createElement('div');
  content.className = 'preview-zoom-content';
  const hint = document.createElement('p');
  hint.className = 'preview-zoom-hint';
  hint.textContent = 'Yakınlaştır: + / tekerlek / iki parmak · Uzaklaştır: − · Görseli sürükleyerek gezinin';
  const live = document.createElement('span');
  live.className = 'sr-only';
  live.setAttribute('aria-live', 'polite');
  live.setAttribute('aria-atomic', 'true');

  const makeButton = (label, text, className = 'btn ghost small') => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    button.setAttribute('aria-label', label);
    button.title = label;
    button.textContent = text;
    return button;
  };
  const minus = makeButton('Uzaklaştır', '−');
  const percent = document.createElement('output');
  percent.className = 'preview-zoom-percent';
  percent.setAttribute('aria-label', 'Yakınlaştırma düzeyi');
  percent.textContent = '100%';
  const plus = makeButton('Yakınlaştır', '+');
  const fit = makeButton('Ekrana sığdır', 'Sığdır');
  const actual = makeButton('Gerçek boyut (%100)', '100%');
  const close = makeButton('Önizlemeyi kapat', 'Kapat', 'btn primary small');
  controls.append(minus, percent, plus, fit, actual, close);
  toolbar.append(title, controls);
  stage.append(content);
  shell.append(toolbar, stage, hint, live);
  dialog.append(shell);
  document.body.append(dialog);

  let media = null;
  let restore = null;
  let naturalWidth = 0;
  let naturalHeight = 0;
  let scale = 1;
  let fitScale = 1;
  let opener = null;
  let fitMode = true;
  let temporaryUrl = null;
  let activePointers = new Map();
  let panStart = null;
  let pinchStart = null;

  const announceScale = () => {
    const value = `${Math.round(scale * 100)}%`;
    percent.textContent = value;
    live.textContent = `Yakınlaştırma ${value}`;
  };

  const layoutMedia = () => {
    if (!media || !naturalWidth || !naturalHeight) return;
    const width = Math.max(1, naturalWidth * scale);
    const height = Math.max(1, naturalHeight * scale);
    media.style.setProperty('--preview-zoom-width', `${width}px`);
    content.style.width = `${Math.max(stage.clientWidth, width)}px`;
    content.style.height = `${Math.max(stage.clientHeight, height)}px`;
  };

  const setScale = (value, anchor = null, { asFit = false } = {}) => {
    if (!media) return;
    const next = clamp(value, 0.1, 8);
    const factor = next / scale;
    scale = next;
    fitMode = asFit;
    layoutMedia();
    announceScale();
    if (anchor && factor !== 1) {
      requestAnimationFrame(() => {
        const rect = stage.getBoundingClientRect();
        const x = anchor.clientX - rect.left;
        const y = anchor.clientY - rect.top;
        stage.scrollLeft = Math.max(0, (stage.scrollLeft + x) * factor - x);
        stage.scrollTop = Math.max(0, (stage.scrollTop + y) * factor - y);
      });
    }
  };

  const fitToStage = () => {
    if (!naturalWidth || !naturalHeight) return;
    const availableWidth = Math.max(100, stage.clientWidth - 24);
    const availableHeight = Math.max(100, stage.clientHeight - 24);
    fitScale = Math.min(1, availableWidth / naturalWidth, availableHeight / naturalHeight);
    stage.scrollTo({ left: 0, top: 0 });
    setScale(fitScale, null, { asFit: true });
  };

  const closeViewer = () => {
    if (dialog.open) dialog.close();
  };

  const cleanViewer = () => {
    if (restore) {
      const { element, placeholder, parent, next, styleAttribute } = restore;
      if (placeholder?.isConnected) {
        placeholder.parentNode.insertBefore(element, placeholder);
        placeholder.remove();
      } else if (parent?.isConnected) {
        parent.insertBefore(element, next?.parentNode === parent ? next : null);
      }
      if (styleAttribute == null) element.removeAttribute('style');
      else element.setAttribute('style', styleAttribute);
    }
    media?.classList.remove('preview-zoom-media');
    restore = null;
    content.replaceChildren();
    media = null;
    naturalWidth = naturalHeight = 0;
    if (temporaryUrl) URL.revokeObjectURL(temporaryUrl);
    temporaryUrl = null;
    activePointers.clear();
    panStart = pinchStart = null;
    if (opener?.isConnected) opener.focus({ preventScroll: true });
    opener = null;
  };

  const showElement = async (target, trigger) => {
    if (!target || dialog.open) return;
    opener = trigger || target;
    const file = target._zoomOriginalFile instanceof Blob ? target._zoomOriginalFile : null;
    let display = target;
    if (file && target.matches('.thumb')) {
      display = document.createElement('img');
      display.alt = target.alt || file.name || 'Yüklenen görsel';
      display.className = 'preview-zoom-media';
      temporaryUrl = URL.createObjectURL(file);
      display.src = temporaryUrl;
      try {
        if (display.decode) await display.decode();
        else await new Promise((resolve, reject) => { display.onload = resolve; display.onerror = reject; });
      } catch {
        if (temporaryUrl) URL.revokeObjectURL(temporaryUrl);
        temporaryUrl = null;
        display = target;
      }
    }

    const name = file?.name
      || target.alt
      || target.closest('.pdf-upload-preview-card')?.querySelector('.pdf-upload-preview-name')?.textContent
      || target.closest('.pdf-page-card')?.querySelector('[data-page-label]')?.textContent
      || 'Önizleme';
    title.textContent = name;
    if (display === target) {
      const parent = target.parentNode;
      const placeholder = document.createComment('zoom-preview-return');
      const styleAttribute = target.getAttribute('style');
      const next = target.nextSibling;
      parent?.insertBefore(placeholder, target);
      restore = { element: target, placeholder, parent, next, styleAttribute };
    }
    display.classList.add('preview-zoom-media');
    content.replaceChildren(display);
    media = display;
    dialog.showModal();

    if (display instanceof HTMLImageElement) {
      if (!display.complete && display.decode) await display.decode().catch(() => {});
      naturalWidth = display.naturalWidth;
      naturalHeight = display.naturalHeight;
    } else {
      naturalWidth = display.width;
      naturalHeight = display.height;
    }
    if (!naturalWidth || !naturalHeight) {
      closeViewer();
      return;
    }
    requestAnimationFrame(fitToStage);
  };

  const zoomFrom = (target, trigger) => {
    if (!target || !target.isConnected) return;
    showElement(target, trigger).catch(() => closeViewer());
  };

  const enhance = target => {
    if (!(target instanceof HTMLElement) || target.dataset.zoomEnhanced === 'true') return;
    target.dataset.zoomEnhanced = 'true';
    target.classList.add('zoomable-preview');
    target.title = target.title || 'Dokunarak veya tıklayarak büyüt';
    if (!target.hasAttribute('tabindex')) target.tabIndex = 0;
    if (!target.hasAttribute('role')) target.setAttribute('role', 'button');
    if (!target.hasAttribute('aria-label') && target.matches('canvas')) target.setAttribute('aria-label', 'Görsel önizlemesi · büyütmek için Enter');

    if (!target.matches('.thumb, .pdf-thumb')) {
      const button = makeButton('Önizlemeyi büyüt', '⤢ Büyüt', 'btn ghost small preview-zoom-trigger');
      button.hidden = target.hidden;
      button.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();
        zoomFrom(target, button);
      });
      target.insertAdjacentElement('afterend', button);
    }
  };

  const scan = root => {
    if (root instanceof Element && root.matches(PREVIEW_SELECTOR)) enhance(root);
    root.querySelectorAll?.(PREVIEW_SELECTOR).forEach(enhance);
  };

  document.addEventListener('click', event => {
    if (dialog.open) return;
    const target = event.target instanceof Element ? event.target.closest(PREVIEW_SELECTOR) : null;
    if (!target) return;
    event.preventDefault();
    event.stopPropagation();
    zoomFrom(target, target);
  }, true);

  document.addEventListener('keydown', event => {
    if (dialog.open) return;
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const target = event.target instanceof Element ? event.target.closest(PREVIEW_SELECTOR) : null;
    if (!target) return;
    event.preventDefault();
    zoomFrom(target, target);
  }, true);

  minus.addEventListener('click', () => setScale(scale / 1.25));
  plus.addEventListener('click', () => setScale(scale * 1.25));
  fit.addEventListener('click', fitToStage);
  actual.addEventListener('click', () => { stage.scrollTo({ left: 0, top: 0 }); setScale(1); });
  close.addEventListener('click', closeViewer);
  dialog.addEventListener('close', cleanViewer);
  dialog.addEventListener('click', event => { if (event.target === dialog) closeViewer(); });

  stage.addEventListener('wheel', event => {
    if (!dialog.open) return;
    event.preventDefault();
    const factor = Math.exp(-event.deltaY * 0.002);
    setScale(scale * factor, event);
  }, { passive: false });

  stage.addEventListener('pointerdown', event => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.preventDefault();
    stage.setPointerCapture?.(event.pointerId);
    activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (activePointers.size >= 2) {
      const points = [...activePointers.values()];
      const dx = points[0].x - points[1].x;
      const dy = points[0].y - points[1].y;
      pinchStart = { distance: Math.hypot(dx, dy), scale };
      panStart = null;
    } else {
      panStart = { x: event.clientX, y: event.clientY, left: stage.scrollLeft, top: stage.scrollTop };
    }
  });
  stage.addEventListener('pointermove', event => {
    if (!activePointers.has(event.pointerId)) return;
    activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (activePointers.size >= 2 && pinchStart) {
      const points = [...activePointers.values()];
      const dx = points[0].x - points[1].x;
      const dy = points[0].y - points[1].y;
      setScale(pinchStart.scale * Math.hypot(dx, dy) / Math.max(1, pinchStart.distance));
    } else if (panStart) {
      stage.scrollLeft = panStart.left - (event.clientX - panStart.x);
      stage.scrollTop = panStart.top - (event.clientY - panStart.y);
    }
  });
  const finishPointer = event => {
    activePointers.delete(event.pointerId);
    pinchStart = null;
    if (activePointers.size === 1) {
      const [point] = activePointers.values();
      panStart = { x: point.x, y: point.y, left: stage.scrollLeft, top: stage.scrollTop };
    } else panStart = null;
  };
  stage.addEventListener('pointerup', finishPointer);
  stage.addEventListener('pointercancel', finishPointer);
  stage.addEventListener('lostpointercapture', finishPointer);

  document.addEventListener('keydown', event => {
    if (!dialog.open) return;
    if (event.key === '+' || event.key === '=') { event.preventDefault(); setScale(scale * 1.25); }
    else if (event.key === '-') { event.preventDefault(); setScale(scale / 1.25); }
    else if (event.key === '0') { event.preventDefault(); fitToStage(); }
  });

  window.addEventListener('resize', () => { if (dialog.open && fitMode) fitToStage(); }, { passive: true });
  const observer = new MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'attributes') {
        const target = record.target;
        const button = target.nextElementSibling?.classList.contains('preview-zoom-trigger') ? target.nextElementSibling : null;
        if (button) button.hidden = target.hidden;
      } else {
        record.addedNodes.forEach(node => { if (node instanceof Element) scan(node); });
      }
    }
  });
  observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
  scan(document);
}

(() => {
  'use strict';

  const DATA_KEY = 'bahcem-local-data-v1';
  const originalSetItem = Storage.prototype.setItem;

  // Preserve every unknown record field (including ezif) when the original app saves data.
  Storage.prototype.setItem = function (key, value) {
    if (key === DATA_KEY) {
      try {
        const previous = JSON.parse(this.getItem(key) || '{}');
        const next = JSON.parse(value || '{}');
        ['photos', 'expenses', 'entries', 'tasks'].forEach((collection) => {
          if (!Array.isArray(next[collection])) return;
          const oldById = new Map((previous[collection] || []).map((item) => [String(item.id), item]));
          next[collection] = next[collection].map((item) => {
            const old = oldById.get(String(item.id));
            return old ? { ...old, ...item, ...(old.ezif !== undefined && item.ezif === undefined ? { ezif: old.ezif } : {}) } : item;
          });
        });
        value = JSON.stringify(next);
      } catch (_) {
        // Let the original application handle malformed values normally.
      }
    }
    return originalSetItem.call(this, key, value);
  };

  const escapeHtml = (text) => String(text ?? '').replace(/[&<>'"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char]));
  const readData = () => {
    try { return JSON.parse(localStorage.getItem(DATA_KEY) || '{}'); } catch (_) { return {}; }
  };
  const activeModule = () => {
    const selected = document.querySelector('[role="tab"][aria-selected="true"]');
    return selected?.textContent?.trim() || document.title.replace(' — Bahçe Günlüğün', '') || 'Bahçe';
  };
  const dataSummary = () => {
    const data = readData();
    const lines = [
      `Bahçem — ${activeModule()}`,
      '',
      `Fotoğraflar: ${(data.photos || []).length}`,
      `Bakım işleri: ${(data.tasks || []).length}`,
      `Harcamalar: ${(data.expenses || []).length}`,
      `Günlük notları: ${(data.entries || []).length}`
    ];
    const recent = [...(data.tasks || [])].slice(0, 3);
    if (recent.length) lines.push('', 'Son bakım kayıtları:', ...recent.map((item) => `• ${item.title || item.name || 'Bakım işi'}${item.taskDate ? ` (${item.taskDate})` : ''}`));
    const photos = [...(data.photos || [])].slice(0, 3);
    if (photos.length) lines.push('', 'Son fotoğraflar:', ...photos.map((item) => `• ${item.plantName || 'Bitki'}${item.ezif ? ` — Ezif: ${item.ezif}` : ''}`));
    return lines.join('\n');
  };

  let lightbox;
  let zoom = 1;
  const ensureLightbox = () => {
    if (lightbox) return lightbox;
    lightbox = document.createElement('div');
    lightbox.className = 'bahcem-lightbox';
    lightbox.innerHTML = `
      <div class="bahcem-lightbox__panel" role="dialog" aria-modal="true" aria-label="Fotoğraf görüntüleyici">
        <button class="bahcem-lightbox__close" type="button" aria-label="Kapat">×</button>
        <div class="bahcem-lightbox__viewport"><img alt="Büyütülmüş bahçe fotoğrafı"></div>
        <div class="bahcem-lightbox__controls">
          <button type="button" data-zoom="out" aria-label="Küçült">−</button>
          <span class="bahcem-lightbox__value">100%</span>
          <button type="button" data-zoom="in" aria-label="Büyüt">+</button>
          <button type="button" data-zoom="reset">Sıfırla</button>
        </div>
      </div>`;
    document.body.appendChild(lightbox);
    const image = lightbox.querySelector('img');
    const value = lightbox.querySelector('.bahcem-lightbox__value');
    const renderZoom = () => { image.style.transform = `scale(${zoom})`; value.textContent = `${Math.round(zoom * 100)}%`; };
    lightbox.addEventListener('click', (event) => {
      if (event.target === lightbox || event.target.closest('.bahcem-lightbox__close')) lightbox.classList.remove('is-open');
      const button = event.target.closest('[data-zoom]');
      if (!button) return;
      if (button.dataset.zoom === 'in') zoom = Math.min(3, +(zoom + 0.25).toFixed(2));
      if (button.dataset.zoom === 'out') zoom = Math.max(0.5, +(zoom - 0.25).toFixed(2));
      if (button.dataset.zoom === 'reset') zoom = 1;
      renderZoom();
    });
    lightbox.addEventListener('wheel', (event) => { event.preventDefault(); zoom = Math.max(0.5, Math.min(3, +(zoom + (event.deltaY < 0 ? 0.1 : -0.1)).toFixed(2))); renderZoom(); }, { passive: false });
    lightbox._open = (src, alt) => { image.src = src; image.alt = alt || 'Bahçe fotoğrafı'; zoom = 1; renderZoom(); lightbox.classList.add('is-open'); };
    return lightbox;
  };

  const enhanceImages = () => {
    document.querySelectorAll('img').forEach((image) => {
      if (image.closest('.bahcem-lightbox') || image.dataset.bahcemZoomReady || !image.src) return;
      if (image.width < 120 && image.height < 120) return;
      image.dataset.bahcemZoomReady = 'true';
      image.classList.add('bahcem-zoomable');
      image.setAttribute('title', 'Büyütmek için tıklayın');
      image.addEventListener('click', () => ensureLightbox()._open(image.currentSrc || image.src, image.alt));
    });
  };

  const addShareBar = () => {
    if (document.querySelector('.bahcem-share-bar')) return;
    const bar = document.createElement('div');
    bar.className = 'bahcem-share-bar';
    bar.innerHTML = `<span>Bu modülü paylaş</span><button type="button" data-share="whatsapp">WhatsApp</button><button type="button" data-share="email">E-posta</button>`;
    bar.addEventListener('click', (event) => {
      const button = event.target.closest('[data-share]');
      if (!button) return;
      const text = dataSummary();
      if (button.dataset.share === 'whatsapp') window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
      if (button.dataset.share === 'email') window.location.href = `mailto:?subject=${encodeURIComponent(`Bahçem — ${activeModule()}`)}&body=${encodeURIComponent(text)}`;
    });
    document.body.appendChild(bar);
  };

  const preserveEzifField = () => {
    const saveButton = [...document.querySelectorAll('button')].find((button) => /Fotoğrafı Kaydet/i.test(button.textContent || ''));
    const form = saveButton?.closest('form');
    if (!form || form.querySelector('[data-bahcem-ezif]')) return;
    const field = document.createElement('label');
    field.className = 'bahcem-ezif-field';
    field.innerHTML = `<span>Ezif bilgisi <small>(kaybolmaz)</small></span><input data-bahcem-ezif type="text" placeholder="Ezif bilgisini yazın" autocomplete="off">`;
    saveButton.closest('div')?.parentElement?.insertBefore(field, saveButton.closest('div')) || form.insertBefore(field, saveButton);
    form.addEventListener('submit', () => {
      const value = field.querySelector('input').value.trim();
      if (!value) return;
      window.setTimeout(() => {
        try {
          const data = readData();
          const photo = (data.photos || [])[0];
          if (photo) { photo.ezif = value; localStorage.setItem(DATA_KEY, JSON.stringify(data)); }
        } catch (_) {}
      }, 100);
    }, { once: true });
  };

  const observer = new MutationObserver(() => { enhanceImages(); addShareBar(); preserveEzifField(); });
  const start = () => { ensureLightbox(); enhanceImages(); addShareBar(); preserveEzifField(); observer.observe(document.body, { childList: true, subtree: true }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

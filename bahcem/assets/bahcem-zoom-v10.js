(() => {
  'use strict';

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

  const observer = new MutationObserver(() => { enhanceImages(); });
  const start = () => { ensureLightbox(); enhanceImages(); observer.observe(document.body, { childList: true, subtree: true }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

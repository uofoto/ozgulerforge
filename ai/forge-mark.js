// Oforge işareti: "OF" birleşik işareti (img/oforge-of.png; "f" siyah ve belirgin). Koyu temada beyaz "f" sürümü (img/oforge-of-dark.png) kullanılır. Durumlar CSS ile sürülür (fm-loop, fm-once, fm-hot).
window.FORGE_MARK = '<img class="fm fm-of-mark fm-of-light" src="./img/oforge-of.png" alt="" aria-hidden="true" draggable="false" decoding="async"><img class="fm fm-of-mark fm-of-dark" src="./img/oforge-of-dark.png" alt="" aria-hidden="true" draggable="false" decoding="async">';
window.hydrateForgeLogos = function (root) {
  (root || document).querySelectorAll('[data-forge-logo]:not([data-fm-ready])').forEach(function (el) {
    el.innerHTML = window.FORGE_MARK;
    el.setAttribute('data-fm-ready', '1');
    var m = el.getAttribute('data-fm');
    if (m) el.classList.add('fm-' + m);
  });
};

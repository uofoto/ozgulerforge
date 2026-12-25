// Oforge işareti: yeni logonun "O" halkası (img/oforge-mark.png). Durumlar CSS ile sürülür (fm-loop, fm-once, fm-hot).
window.FORGE_MARK = '<img class="fm fm-of-mark" src="./img/oforge-mark.png" alt="" aria-hidden="true" draggable="false" decoding="async">';
window.hydrateForgeLogos = function (root) {
  (root || document).querySelectorAll('[data-forge-logo]:not([data-fm-ready])').forEach(function (el) {
    el.innerHTML = window.FORGE_MARK;
    el.setAttribute('data-fm-ready', '1');
    var m = el.getAttribute('data-fm');
    if (m) el.classList.add('fm-' + m);
  });
};

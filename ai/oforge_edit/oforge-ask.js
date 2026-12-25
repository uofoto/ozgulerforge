// Oforge AI'ye soru bağlantısı: herhangi bir sayfaya <script src="…/oforge-ask.js" defer></script> eklenir.
// Sayfada bir cümle/paragraf seçilince küçük bir "Oforge AI'ye sor" balonu çıkar; basınca Oforge AI yeni sekmede
// açılır ve seçilen metin soru kutusuna alıntı olarak gelir (otomatik gönderilmez).
// Veri adresin # kısmında taşınır; sunucuya gitmez. Oforge AI tarafı: app.js içinde initIncomingShare (mode:'quote').
(() => {
  'use strict';
  if (window.__oforgeAsk) return;
  window.__oforgeAsk = true;

  const script = document.currentScript;
  const TARGET = (script && script.dataset.target) || 'https://ozgulerforge.com.tr/ai/';
  const MAX = 6000;
  const LABEL = "Oforge AI'ye sor";

  const style = document.createElement('style');
  style.textContent = `
    #oforgeAskBubble{position:fixed;z-index:2147483000;display:flex;align-items:center;gap:6px;border:1px solid rgba(148,163,184,.35);
      border-radius:999px;padding:9px 15px;background:rgba(255,255,255,.96);color:#1d4ed8;font:650 13px/1 system-ui,-apple-system,Segoe UI,sans-serif;
      box-shadow:0 6px 20px rgba(15,23,42,.18);cursor:pointer;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none}
    #oforgeAskBubble[hidden]{display:none}
    @media (prefers-color-scheme:dark){#oforgeAskBubble{background:rgba(30,41,59,.96);color:#93c5fd;border-color:rgba(148,163,184,.3)}}`;
  document.head.appendChild(style);

  const bubble = document.createElement('button');
  bubble.id = 'oforgeAskBubble';
  bubble.type = 'button';
  bubble.hidden = true;
  bubble.innerHTML = '<span aria-hidden="true">✦</span><span></span>';
  bubble.lastChild.textContent = LABEL;
  document.body.appendChild(bubble);

  let selected = '';
  const inField = (node) => {
    const el = node && (node.nodeType === 1 ? node : node.parentElement);
    return !!(el && el.closest('input,textarea,[contenteditable=""],[contenteditable="true"],#oforgeAskBubble'));
  };

  const place = () => {
    const sel = window.getSelection();
    selected = ((sel && sel.toString()) || '').replace(/\s+/g, ' ').trim();
    if (!sel || sel.rangeCount === 0 || selected.length < 3 || inField(sel.anchorNode)) { bubble.hidden = true; return; }
    const rect = sel.getRangeAt(0).getBoundingClientRect();
    if (!rect.width && !rect.height) { bubble.hidden = true; return; }
    bubble.hidden = false;
    const w = bubble.offsetWidth || 140, h = bubble.offsetHeight || 36;
    // Telefonun yerel seçim menüsü seçimin üstünde açılır: balon seçimin altına konur.
    let top = rect.bottom + 44;
    if (top + h > innerHeight - 12) top = rect.top - h - 84;
    top = Math.max(12, Math.min(innerHeight - h - 12, top));
    const left = rect.left + rect.width / 2 - w / 2;
    bubble.style.top = top + 'px';
    bubble.style.left = Math.max(12, Math.min(innerWidth - w - 12, left)) + 'px';
  };

  let timer = 0;
  document.addEventListener('selectionchange', () => { clearTimeout(timer); timer = setTimeout(place, 180); });
  document.addEventListener('pointerdown', (e) => { if (!e.target.closest('#oforgeAskBubble')) bubble.hidden = true; });
  window.addEventListener('scroll', () => { if (!bubble.hidden) bubble.hidden = true; }, { passive: true });
  bubble.addEventListener('mousedown', (e) => e.preventDefault());

  const b64url = (text) => {
    const bytes = new TextEncoder().encode(text);
    let bin = '';
    bytes.forEach((b) => { bin += String.fromCharCode(b); });
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  };

  bubble.addEventListener('click', () => {
    if (!selected) return;
    const payload = b64url(JSON.stringify({ mode: 'quote', title: document.title, text: selected.slice(0, MAX) }));
    bubble.hidden = true;
    window.getSelection()?.removeAllRanges();
    window.open(TARGET + '#ask=' + payload, '_blank', 'noopener');
  });
})();

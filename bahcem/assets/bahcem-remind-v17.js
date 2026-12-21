// Sürekli duran "Yedekle" düğmesini gizler; yalnızca yeni veri girildiğinde (ya da
// 14 gündür yedek alınmadığında) ekranda bir hatırlatma gösterir. Yedeği yine
// uygulamanın kendi düğmesi alır, böylece yedek biçimi değişmez.
(() => {
  'use strict';
  const store = window.bahcemStore;
  if (!store) return;

  const HIDE = 'data-bahcem-gizli';
  const SNOOZE = 'bahcem-remind-snooze';
  const LABEL = /^[^\p{L}]*yedekle[^\p{L}]*$/u;

  const css = document.createElement('style');
  css.textContent = `
    [${HIDE}],[${HIDE}-wrap]{position:absolute!important;width:1px!important;height:1px!important;margin:0!important;padding:0!important;border:0!important;overflow:hidden!important;clip:rect(0 0 0 0)!important;opacity:0!important;pointer-events:none!important}
    [data-bahcem-durum]{display:none!important}
    #bhNote{position:fixed;z-index:50;margin:0;padding:0;pointer-events:none;white-space:nowrap;text-align:right;
      font:italic 600 13px/1.1 "Cormorant Garamond",Georgia,serif;letter-spacing:.01em;color:#b42318}
    #bhNote.bh-ok{color:rgba(14,54,34,.55);font-weight:500}
    #bhNote[hidden]{display:none}
    @media (prefers-color-scheme:dark){#bhNote{color:#ff8f85}#bhNote.bh-ok{color:rgba(238,243,234,.6)}}
    .bh-remind{position:fixed;z-index:2147483000;left:12px;right:12px;top:calc(env(safe-area-inset-top,0px) + 10px);margin:0 auto;max-width:420px;
      display:flex;align-items:center;gap:12px;padding:10px 10px 10px 14px;border-radius:14px;
      background:#fbf8f0;color:#0E3622;border:1px solid rgba(14,54,34,.18);box-shadow:0 8px 24px rgba(14,54,34,.18);
      font:400 13px/1.35 Lato,system-ui,sans-serif;transform:translateY(-140%);opacity:0;transition:transform .35s ease,opacity .35s ease}
    .bh-remind.bh-on{transform:none;opacity:1}
    .bh-remind[hidden]{display:none}
    .bh-remind b{display:block;font:600 17px/1.15 "Cormorant Garamond",Georgia,serif}
    .bh-remind span{display:block;opacity:.75;font-size:12px}
    .bh-remind div{flex:1;min-width:0}
    .bh-remind button{font:700 13px Lato,system-ui,sans-serif;border-radius:999px;border:0;cursor:pointer;min-height:36px;padding:0 14px}
    .bh-go{background:#0E3622;color:#fff}
    .bh-later{background:transparent;color:#0E3622;padding:0 8px!important}
    @media (prefers-color-scheme:dark){.bh-remind{background:#16301f;color:#eef3ea;border-color:rgba(255,255,255,.14)}.bh-go{background:#d9e8cf;color:#0E3622}.bh-later{color:#eef3ea}}
    @media (prefers-reduced-motion:reduce){.bh-remind{transition:none}}`;
  document.head.appendChild(css);

  // --- Uygulamanın kendi "Yedekle" düğmesini bul ve gizle (tıklanabilir kalır) ---
  const original = () => document.querySelector(`[${HIDE}]`);
  const hideOriginal = () => {
    if (original() && document.contains(original())) return;
    const hit = [...document.querySelectorAll('button,[role="button"],a')].find((el) =>
      !el.closest('.bh-remind') && (LABEL.test((el.textContent || '').trim().toLocaleLowerCase('tr')) || LABEL.test((el.getAttribute('aria-label') || '').toLocaleLowerCase('tr'))));
    if (!hit) return;
    let target = hit;
    // Düğme tek başına bir kapsayıcıdaysa boşluk kalmasın diye kapsayıcıyı da gizle.
    while (target.parentElement && target.parentElement.children.length === 1 &&
      !['BODY', 'HTML'].includes(target.parentElement.tagName) && target.parentElement.id !== 'root') target = target.parentElement;
    hit.setAttribute(HIDE, '');
    if (target !== hit) target.setAttribute(`${HIDE}-wrap`, '');
  };

  // --- "Yedek durumu" kartını gizle; bilgi "Yedek" düğmesinin altına küçük bir nota taşınır ---
  const hideStatusCard = () => {
    if (document.querySelector('[data-bahcem-durum]') && document.contains(document.querySelector('[data-bahcem-durum]'))) return;
    const cards = [...document.querySelectorAll('section,div,article,aside')].filter((el) => {
      const t = (el.textContent || '').trim();
      return t.startsWith('Yedek durumu') && t.length < 160 && !el.closest('.bh-remind');
    });
    const card = cards.find((el) => !cards.some((o) => o !== el && el.contains(o)));
    if (card) card.setAttribute('data-bahcem-durum', '');
  };

  const note = document.createElement('p');
  note.id = 'bhNote';
  note.hidden = true;
  document.body.appendChild(note);
  const anchorButton = () => [...document.querySelectorAll('button,[role="button"],a')].find((el) =>
    !el.hasAttribute(HIDE) && !el.closest('.bh-remind') && /^[^\p{L}]*yedek[^\p{L}]*$/u.test((el.textContent || '').trim().toLocaleLowerCase('tr')));
  const noteText = (status) => {
    let info = null;
    try { info = JSON.parse(localStorage.getItem('bahcem-backup-info') || 'null'); } catch (_) {}
    if (!info) return 'Henüz yedek alınmadı';
    if (status.changed) return 'Yeni kayıtlar yedeklenmedi';
    const days = Math.floor((Date.now() - info.at) / 86400000);
    return 'Son yedek: ' + (days < 1 ? 'bugün' : days + ' gün önce');
  };
  const placeNote = () => {
    try {
      const data = store.data, btn = anchorButton();
      const status = data && store.backupStatus(data);
      if (!status || !btn) { note.hidden = true; return; }
      const r = btn.getBoundingClientRect();
      if (!r.width || r.bottom < 0 || r.top > innerHeight) { note.hidden = true; return; }
      note.textContent = noteText(status);
      note.classList.toggle('bh-ok', !status.due);
      note.hidden = false;
      note.style.top = (r.bottom + 4) + 'px';
      note.style.right = Math.max(8, innerWidth - r.right) + 'px';
    } catch (_) { note.hidden = true; }
  };
  let placeRaf = 0;
  const placeSoon = () => { cancelAnimationFrame(placeRaf); placeRaf = requestAnimationFrame(placeNote); };
  window.addEventListener('scroll', placeSoon, { passive: true });
  window.addEventListener('resize', placeSoon);

  // --- Hatırlatma kutusu ---
  let box = null;
  const build = () => {
    box = document.createElement('div');
    box.className = 'bh-remind';
    box.setAttribute('role', 'status');
    box.hidden = true;
    box.innerHTML = '<div><b></b><span></span></div><button type="button" class="bh-later">Sonra</button><button type="button" class="bh-go">Yedekle</button>';
    document.body.appendChild(box);
    box.querySelector('.bh-later').addEventListener('click', () => {
      try { sessionStorage.setItem(SNOOZE, store.signature(store.data)); } catch (_) {}
      hideBox();
    });
    box.querySelector('.bh-go').addEventListener('click', () => {
      const btn = document.querySelector(`[${HIDE}]`) || (hideOriginal(), document.querySelector(`[${HIDE}]`));
      if (btn) btn.click();
      else box.querySelector('span').textContent = 'Yedekleme bu ekrandan başlatılamadı; ana sayfaya dönüp tekrar dene.';
    });
  };
  const hideBox = () => {
    if (!box || box.hidden) return;
    box.classList.remove('bh-on');
    setTimeout(() => { if (!box.classList.contains('bh-on')) box.hidden = true; }, 380);
  };
  const showBox = (status) => {
    if (!box) build();
    box.querySelector('b').textContent = status.changed ? 'Yeni kayıtların yedeklenmedi' : 'Yedek almanın zamanı geldi';
    box.querySelector('span').textContent = status.text;
    box.hidden = false;
    requestAnimationFrame(() => requestAnimationFrame(() => box.classList.add('bh-on')));
  };

  const evaluate = () => {
    placeSoon();
    try {
      const data = store.data;
      if (!data) return hideBox();
      const status = store.backupStatus(data);
      if (!status || !status.due) return hideBox();
      let snoozed = null;
      try { snoozed = sessionStorage.getItem(SNOOZE); } catch (_) {}
      if (snoozed && snoozed === store.signature(data)) return hideBox();
      showBox(status);
    } catch (_) { hideBox(); }
  };

  let timer = 0;
  const soon = (ms) => { clearTimeout(timer); timer = setTimeout(evaluate, ms); };

  window.addEventListener('bahcem-backup', () => { try { sessionStorage.removeItem(SNOOZE); } catch (_) {} hideBox(); placeSoon(); });
  window.addEventListener('bahcem-saved', () => { soon(1200); placeSoon(); });   // kayıt bittikten kısa süre sonra
  document.addEventListener('visibilitychange', () => { if (!document.hidden) soon(400); });

  let raf = 0;
  new MutationObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { hideOriginal(); hideStatusCard(); placeNote(); }); })
    .observe(document.documentElement, { childList: true, subtree: true });

  (store.ready || Promise.resolve()).then(() => { hideOriginal(); hideStatusCard(); placeNote(); soon(2500); });
})();

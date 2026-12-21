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

  window.addEventListener('bahcem-backup', () => { try { sessionStorage.removeItem(SNOOZE); } catch (_) {} hideBox(); });
  window.addEventListener('bahcem-saved', () => soon(1200));   // kayıt bittikten kısa süre sonra
  document.addEventListener('visibilitychange', () => { if (!document.hidden) soon(400); });

  let raf = 0;
  new MutationObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(hideOriginal); })
    .observe(document.documentElement, { childList: true, subtree: true });

  (store.ready || Promise.resolve()).then(() => { hideOriginal(); soon(2500); });
})();

/**
 * OForge Ecosystem Bridge v18
 * Güncel uygulama logoları ve kompakt, responsive uygulama paneli.
 */
(function initOForgeBridge() {
  const VERSION = '18';
  if (window.__OFORGE_BRIDGE_VERSION__ === VERSION) return;

  // Eski sürüm aynı sayfada varsa kök düğümünü temizle.
  const oldRoot = document.getElementById('oforge-ecosystem-root');
  if (oldRoot) oldRoot.remove();

  window.__OFORGE_BRIDGE_LOADED__ = true;
  window.__OFORGE_BRIDGE_VERSION__ = VERSION;

  const PATH = location.pathname;
  const APPS = [
    { id: 'home', name: 'OForge Merkez', desc: 'Ana stüdyo vitrini', url: '/', color: '#e07a38', icon: '⌂', logo: '/assets/oforge-center-wordmark.webp', logoDark: '/assets/oforge-center-wordmark-dark.webp' },
    { id: 'ai', name: 'OForge AI', desc: 'Yapay zekâ çalışma alanı', url: '/ai/index.html', color: '#d97706', icon: '✦', logo: '/assets/oforge-ai-mark.webp' },
    { id: 'donusturucu', name: 'Kontak Studio', desc: 'Kayıpsız medya dönüştürücü', url: '/donusturucu/', color: '#635bff', icon: '⇄', logo: '/assets/app-kontak-studio-uniform.webp' },
    { id: 'hadiget', name: 'hadiGET', desc: 'Cihazlar arası hızlı aktarım', url: '/hadiget/', color: '#0ea5e9', icon: '↗', logo: '/assets/hadiget-logo-uniform.webp' },
    { id: 'filigran', name: 'Filigran', desc: 'Görünmez dijital imza', url: '/filigran/', color: '#0d9488', icon: '◈', logo: '/assets/app-filigran-uniform.webp' },
    { id: 'sescebi', name: 'Ses Cebi', desc: 'Kişisel ses arşivi', url: '/sescebi/', color: '#db2777', icon: '♫', logo: '/assets/app-ses-cebi-uniform.webp' },
    { id: 'posterforge', name: 'PosterForge', desc: 'Baskı ve poster tasarımı', url: '/posterforge/', color: '#ea580c', icon: '▣', logo: '/assets/app-posterforge-uniform.webp' },
    { id: 'fotoritm', name: 'Foto Ritim', desc: 'Müzik odaklı klip stüdyosu', url: '/fotoritm/', color: '#7c3aed', icon: '▶', logo: '/assets/app-foto-ritim-uniform.webp' },
    { id: 'pdfad', name: 'Pdfad', desc: 'Toplu PDF isimlendir ve ayıkla', url: '/pdfad/', color: '#2563eb', icon: '▤', logo: '/assets/app-pdfad-uniform.webp' }
  ];

  function detectIsDarkTheme() {
    const html = document.documentElement;
    if (document.getElementById('posterforge-bright-theme')) return false;
    if (html.classList.contains('dark')) return true;
    const themeAttr = (html.getAttribute('data-theme') || document.body?.getAttribute('data-theme') || '').toLowerCase();
    if (themeAttr === 'dark') return true;
    if (themeAttr === 'light') return false;
    try {
      const bg = getComputedStyle(document.body || html).backgroundColor;
      const m = bg && bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
      if (m) {
        const lum = (0.299 * Number(m[1]) + 0.587 * Number(m[2]) + 0.114 * Number(m[3])) / 255;
        return lum < 0.45;
      }
    } catch (_) {}
    return false;
  }

  function mountAppSwitcher() {
    const host = document.createElement('div');
    host.id = 'oforge-ecosystem-root';
    host.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:99999;font-family:system-ui,-apple-system,sans-serif;';

    const mobileQuery = window.matchMedia('(max-width: 899px)');
    const syncPosition = () => {
      host.style.bottom = mobileQuery.matches
        ? 'calc(76px + env(safe-area-inset-bottom, 0px))'
        : '16px';
    };
    syncPosition();
    if (mobileQuery.addEventListener) mobileQuery.addEventListener('change', syncPosition);
    else mobileQuery.addListener(syncPosition);

    document.body.appendChild(host);
    const shadow = host.attachShadow({ mode: 'open' });

    shadow.innerHTML = `
      <style>
        :host {
          all: initial;
          font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
          --panel-bg: rgba(255, 255, 255, .94);
          --panel-border: rgba(99, 91, 255, .16);
          --panel-shadow: 0 16px 38px -12px rgba(24, 24, 48, .18), 0 4px 12px rgba(24, 24, 48, .05);
          --text-main: #1e1e2f;
          --text-muted: #646882;
          --accent: #635bff;
          --card-bg: rgba(246, 247, 252, .82);
          --card-border: rgba(99, 91, 255, .10);
          --card-hover: #fff;
          --card-active-bg: rgba(99, 91, 255, .07);
          --fab-bg: rgba(255, 255, 255, .90);
          --fab-text: #1e1e2f;
          --fab-border: rgba(99, 91, 255, .20);
          --fab-shadow: 0 8px 22px -5px rgba(24, 24, 48, .16);
        }
        :host(.dark) {
          --panel-bg: rgba(15, 25, 44, .96);
          --panel-border: rgba(255, 255, 255, .12);
          --panel-shadow: 0 18px 42px -10px rgba(0, 0, 0, .48);
          --text-main: #f3f5fb;
          --text-muted: #a5b1c5;
          --accent: #a78bfa;
          --card-bg: rgba(255, 255, 255, .045);
          --card-border: rgba(255, 255, 255, .085);
          --card-hover: rgba(255, 255, 255, .09);
          --card-active-bg: rgba(167, 139, 250, .14);
          --fab-bg: rgba(18, 29, 49, .92);
          --fab-text: #f3f5fb;
          --fab-border: rgba(255, 255, 255, .15);
          --fab-shadow: 0 10px 26px rgba(0, 0, 0, .35);
        }
        *, *::before, *::after { box-sizing: border-box; }
        .wrap { position: relative; display: flex; flex-direction: column; align-items: flex-end; }
        .fab {
          display: inline-flex; align-items: center; gap: 7px;
          height: 36px; padding: 0 12px; border-radius: 999px;
          background: var(--fab-bg); color: var(--fab-text);
          border: 1px solid var(--fab-border); box-shadow: var(--fab-shadow);
          backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);
          font-size: 11px; font-weight: 650; letter-spacing: -.01em;
          cursor: pointer; transition: transform .18s ease, border-color .18s ease, box-shadow .18s ease;
        }
        .fab:hover { transform: translateY(-1px); border-color: var(--accent); }
        .dots { display: grid; grid-template-columns: repeat(3, 3px); gap: 2px; }
        .dots i { width: 3px; height: 3px; border-radius: 50%; background: var(--accent); display: block; }
        .drawer {
          position: absolute; bottom: 44px; right: 0;
          width: min(310px, calc(100vw - 28px));
          max-height: min(410px, calc(100dvh - 104px));
          overflow-y: auto; overscroll-behavior: contain;
          background: var(--panel-bg); color: var(--text-main);
          border: 1px solid var(--panel-border); border-radius: 17px; padding: 11px;
          box-shadow: var(--panel-shadow);
          backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px);
          display: none; flex-direction: column; gap: 8px;
          scrollbar-width: thin;
        }
        .drawer.open { display: flex; animation: pop .16s ease-out; }
        @keyframes pop { from { opacity: 0; transform: translateY(5px) scale(.985); } to { opacity: 1; transform: none; } }
        .head {
          display: flex; justify-content: space-between; align-items: center;
          padding: 1px 1px 7px; border-bottom: 1px solid var(--card-border);
          font-size: 10px; color: var(--text-muted); letter-spacing: .07em;
          text-transform: uppercase; font-weight: 750;
        }
        .head strong { color: var(--accent); }
        .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
        .item {
          min-height: 49px; display: flex; align-items: center; gap: 7px;
          padding: 6px 7px; min-width: 0; overflow: hidden;
          border-radius: 11px; text-decoration: none; color: var(--text-main);
          background: var(--card-bg); border: 1px solid var(--card-border);
          transition: background .15s, border-color .15s, transform .15s;
        }
        .item:hover { background: var(--card-hover); border-color: var(--accent); transform: translateY(-1px); }
        .item.active { border-color: var(--accent); background: var(--card-active-bg); }
        .ico {
          width: 35px; height: 35px; flex: 0 0 35px; min-width: 35px;
          display: grid; place-items: center; overflow: hidden;
          border-radius: 9px; font-size: 14px; font-weight: 700; color: #fff;
          background: transparent;
        }
        .ico.home-logo { width: 52px; flex-basis: 52px; min-width: 52px; }
        .ico.ai-logo { width: 35px; flex-basis: 35px; min-width: 35px; }
        .ico img {
          width: 100%; height: 100%; display: block; object-fit: contain;
          object-position: center; padding: 0; margin: 0; border: 0; border-radius: 0;
          background: transparent; box-shadow: none;
        }
        .meta { flex: 1 1 auto; min-width: 0; overflow: hidden; }
        .meta b {
          display: block; font-size: 10.5px; font-weight: 700; line-height: 1.2;
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        }
        .meta small {
          display: block; font-size: 9px; line-height: 1.2; margin-top: 2px;
          color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        }
        @media (max-width: 480px) {
          .drawer { width: min(300px, calc(100vw - 24px)); max-height: min(390px, calc(100dvh - 112px)); padding: 10px; }
          .grid { gap: 5px; }
          .item { min-height: 46px; padding: 5px 6px; gap: 6px; }
          .ico { width: 32px; height: 32px; flex-basis: 32px; min-width: 32px; }
          .ico.home-logo { width: 48px; flex-basis: 48px; min-width: 48px; }
          .ico.ai-logo { width: 32px; flex-basis: 32px; min-width: 32px; }
          .meta b { font-size: 10px; }
          .meta small { font-size: 8.5px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .drawer.open { animation: none; }
          .item, .fab { transition: none; }
        }
      </style>
      <div class="wrap">
        <div class="drawer" id="drawer" role="dialog" aria-label="OForge Ekosistem Menüsü">
          <div class="head"><span><strong>OForge</strong> Araçları</span></div>
          <div class="grid">
            ${APPS.map((app) => {
              const isCurrent = (app.id === 'home' && (PATH === '/' || PATH === '/index.html')) ||
                                (app.id !== 'home' && PATH.includes('/' + app.id));
              return `
                <a class="item ${isCurrent ? 'active' : ''}" href="${app.url}" title="${app.name} — ${app.desc}">
                  <span class="ico ${app.id === 'home' ? 'home-logo' : app.id === 'ai' ? 'ai-logo' : ''}" style="background:${app.logo ? 'transparent' : app.color}">${app.logo ? `<img src="${app.logo}" ${app.logoDark ? `data-dark-src="${app.logoDark}"` : ''} alt="${app.name} logosu" loading="eager" decoding="async">` : app.icon}</span>
                  <span class="meta"><b>${app.name}</b><small>${app.desc}</small></span>
                </a>
              `;
            }).join('')}
          </div>
        </div>
        <button type="button" class="fab" id="toggleBtn" aria-expanded="false" title="OForge Uygulamaları">
          <span class="dots"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span>
          <span>OForge</span>
        </button>
      </div>
    `;

    const syncTheme = () => {
      const dark = detectIsDarkTheme();
      host.classList.toggle('dark', dark);
      shadow.querySelectorAll('img[data-dark-src]').forEach((img) => {
        const lightSrc = img.getAttribute('data-light-src') || img.getAttribute('src');
        if (!img.hasAttribute('data-light-src')) img.setAttribute('data-light-src', lightSrc);
        img.setAttribute('src', dark ? img.getAttribute('data-dark-src') : lightSrc);
      });
    };
    syncTheme();
    const themeObs = new MutationObserver(syncTheme);
    themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] });
    if (document.body) themeObs.observe(document.body, { attributes: true, attributeFilter: ['class', 'data-theme'] });

    const btn = shadow.getElementById('toggleBtn');
    const drawer = shadow.getElementById('drawer');
    const syncModalVisibility = () => {
      const modalOpen = document.body.classList.contains('modal-open');
      host.style.display = modalOpen ? 'none' : '';
      if (modalOpen) {
        drawer.classList.remove('open');
        btn.setAttribute('aria-expanded', 'false');
      }
    };
    const modalObserver = new MutationObserver(syncModalVisibility);
    modalObserver.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    syncModalVisibility();

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      syncTheme();
      const open = drawer.classList.toggle('open');
      btn.setAttribute('aria-expanded', String(open));
    });

    document.addEventListener('click', (e) => {
      if (!host.contains(e.target)) {
        drawer.classList.remove('open');
        btn.setAttribute('aria-expanded', 'false');
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountAppSwitcher);
  } else {
    mountAppSwitcher();
  }
})();

/**
 * OForge Ecosystem Bridge
 * Mevcut uygulamalara sıfır müdahale ile çalışan izole ekosistem menüsü.
 */
(function initOForgeBridge() {
  if (window.__OFORGE_BRIDGE_LOADED__) return;
  window.__OFORGE_BRIDGE_LOADED__ = true;

  const PATH = location.pathname;
  const APPS = [
    { id: 'home', name: 'OForge Merkez', desc: 'Ana stüdyo vitrini', url: '/', color: '#e07a38', icon: '⌂' },
    { id: 'ai', name: 'OForge AI', desc: 'Yapay zekâ çalışma alanı', url: '/ai/', color: '#d97706', icon: '✦' },
    { id: 'donusturucu', name: 'Kontak Studio', desc: 'Kayıpsız medya dönüştürücü', url: '/donusturucu/', color: '#635bff', icon: '⇄', logo: '/assets/app-kontak-studio-uniform.webp' },
    { id: 'hadiget', name: 'hadiGET', desc: 'Cihazlar arası hızlı aktarım', url: '/hadiget/', color: '#0ea5e9', icon: '↗', logo: '/assets/hadiget-logo-uniform.webp' },
    { id: 'filigran', name: 'Filigran', desc: 'Görünmez dijital imza', url: '/filigran/', color: '#0d9488', icon: '◈', logo: '/assets/app-filigran-uniform.webp' },
    { id: 'sescebi', name: 'Ses Cebi', desc: 'Kişisel ses arşivi', url: '/sescebi/', color: '#db2777', icon: '♫', logo: '/assets/app-ses-cebi-uniform.webp' },
    { id: 'posterforge', name: 'PosterForge', desc: 'Baskı ve poster tasarımı', url: '/posterforge/', color: '#ea580c', icon: '▣', logo: '/assets/app-posterforge-uniform.webp' },
    { id: 'fotoritm', name: 'Foto Ritim', desc: 'Müzik odaklı klip stüdyosu', url: '/fotoritm/', color: '#7c3aed', icon: '▶', logo: '/assets/app-foto-ritim-uniform.webp' },
    { id: 'pdfad', name: 'Pdfad', desc: 'Toplu PDF isimlendir ve ayıkla', url: '/pdfad/', color: '#2563eb', icon: '▤', logo: '/assets/app-pdfad-uniform.webp' }
  ];

  /* --------------------------------------------------------------------------
   * 1. SAYFA TEMA ALGILAMA (Açık / Koyu Uyumlu Zarif Cam Panel)
   * -------------------------------------------------------------------------- */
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

  /* --------------------------------------------------------------------------
   * 2. İZOLE EVRENSEL UYGULAMA BAŞLATICI (Shadow DOM - CSS Çakışması Sıfır)
   * -------------------------------------------------------------------------- */
  function mountAppSwitcher() {
    const host = document.createElement('div');
    host.id = 'oforge-ecosystem-root';
    host.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:99999;font-family:system-ui,-apple-system,sans-serif;';
    // Mobil alt gezinme/Ayarlar alanını kapatmamak için güvenli alt boşluk.
    const mobileQuery = window.matchMedia('(max-width: 899px)');
    const syncPosition = () => {
      host.style.bottom = mobileQuery.matches ? 'calc(76px + env(safe-area-inset-bottom, 0px))' : '16px';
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
          --panel-bg: rgba(255, 255, 255, 0.92);
          --panel-border: rgba(99, 91, 255, 0.16);
          --panel-shadow: 0 18px 42px -10px rgba(24, 24, 48, 0.16), 0 4px 12px rgba(24, 24, 48, 0.05);
          --text-main: #1e1e2f;
          --text-muted: #646882;
          --accent: #635bff;
          --card-bg: rgba(246, 247, 252, 0.85);
          --card-border: rgba(99, 91, 255, 0.1);
          --card-hover: #ffffff;
          --card-active-bg: rgba(99, 91, 255, 0.07);
          --fab-bg: rgba(255, 255, 255, 0.88);
          --fab-text: #1e1e2f;
          --fab-border: rgba(99, 91, 255, 0.2);
          --fab-shadow: 0 8px 24px -4px rgba(24, 24, 48, 0.14);
        }
        :host(.dark) {
          --panel-bg: rgba(26, 25, 34, 0.92);
          --panel-border: rgba(255, 255, 255, 0.12);
          --panel-shadow: 0 22px 48px -8px rgba(0, 0, 0, 0.55);
          --text-main: #f3f2f8;
          --text-muted: #9e9cb0;
          --accent: #a78bfa;
          --card-bg: rgba(255, 255, 255, 0.04);
          --card-border: rgba(255, 255, 255, 0.08);
          --card-hover: rgba(255, 255, 255, 0.09);
          --card-active-bg: rgba(167, 139, 250, 0.14);
          --fab-bg: rgba(28, 27, 36, 0.88);
          --fab-text: #f3f2f8;
          --fab-border: rgba(255, 255, 255, 0.15);
          --fab-shadow: 0 10px 28px rgba(0, 0, 0, 0.4);
        }
        *, *::before, *::after { box-sizing: border-box; }
        .wrap { position: relative; display: flex; flex-direction: column; align-items: flex-end; }
        .fab {
          display: inline-flex; align-items: center; gap: 8px;
          height: 38px; padding: 0 14px; border-radius: 999px;
          background: var(--fab-bg); color: var(--fab-text);
          border: 1px solid var(--fab-border);
          box-shadow: var(--fab-shadow);
          backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);
          font-size: 12px; font-weight: 600; letter-spacing: -0.01em;
          cursor: pointer; transition: transform .18s ease, border-color .18s ease, box-shadow .18s ease;
        }
        .fab:hover { transform: translateY(-1px); border-color: var(--accent); }
        .dots { display: grid; grid-template-columns: repeat(3, 3.2px); gap: 2.2px; }
        .dots i { width: 3.2px; height: 3.2px; border-radius: 50%; background: var(--accent); display: block; }
        .drawer {
          position: absolute; bottom: 48px; right: 0;
          width: min(356px, calc(100vw - 32px));
          background: var(--panel-bg); color: var(--text-main);
          border: 1px solid var(--panel-border);
          border-radius: 20px; padding: 14px;
          box-shadow: var(--panel-shadow);
          backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px);
          display: none; flex-direction: column; gap: 10px;
        }
        .drawer.open { display: flex; animation: pop .16s ease-out; }
        @keyframes pop { from { opacity: 0; transform: translateY(6px) scale(.98); } to { opacity: 1; transform: none; } }
        .head {
          display: flex; justify-content: space-between; align-items: center;
          padding-bottom: 8px; border-bottom: 1px solid var(--card-border);
          font-size: 10.5px; color: var(--text-muted); letter-spacing: .07em; text-transform: uppercase; font-weight: 700;
        }
        .head strong { color: var(--accent); }
        .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
        .item {
          display: flex; align-items: center; gap: 9px; padding: 9px 10px;
          min-width: 0; overflow: hidden;
          border-radius: 13px; text-decoration: none; color: var(--text-main);
          background: var(--card-bg); border: 1px solid var(--card-border);
          transition: background .15s, border-color .15s, transform .15s;
        }
        .item:hover { background: var(--card-hover); border-color: var(--accent); transform: translateY(-1px); }
        .item.active { border-color: var(--accent); background: var(--card-active-bg); }
        .ico {
          width: 28px; height: 28px; border-radius: 8px; flex: none;
          display: grid; place-items: center; font-size: 13px; font-weight: 700; color: #fff;
        }
        .meta { flex: 1 1 auto; min-width: 0; overflow: hidden; }
        .meta b {
          display: block; font-size: 11.5px; font-weight: 650; line-height: 1.25;
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        }
        .meta small {
          display: block; font-size: 10px; line-height: 1.25; margin-top: 1px; color: var(--text-muted);
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        }

        .ico { width:48px; height:48px; min-width:48px; flex:0 0 48px; display:grid; place-items:center; overflow:hidden; box-sizing:border-box; }
        .ico img { width:100%; height:100%; max-width:100%; max-height:100%; display:block; object-fit:contain; object-position:center; padding:3px; box-sizing:border-box; background:#fff; border-radius:12px; }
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
                  <span class="ico" style="background:${app.color}">${app.logo ? `<img src="${app.logo}" alt="${app.name} logosu" loading="eager">` : app.icon}</span>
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
      host.classList.toggle('dark', detectIsDarkTheme());
    };
    syncTheme();

    const themeObs = new MutationObserver(syncTheme);
    themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] });
    if (document.body) {
      themeObs.observe(document.body, { attributes: true, attributeFilter: ['class', 'data-theme'] });
    }

    const btn = shadow.getElementById('toggleBtn');
    const drawer = shadow.getElementById('drawer');

    // Ses Cebi pencereleri açıkken OForge menüsünü gizle; kapanınca geri getir.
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

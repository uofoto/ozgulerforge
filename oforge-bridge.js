/**
 * OForge Ecosystem Bridge v1.1
 * Mevcut uygulamalara sıfır müdahale ile çalışan izole ekosistem ve veri aktarım katmanı.
 */
(function initOForgeBridge() {
  if (window.__OFORGE_BRIDGE_LOADED__) return;
  window.__OFORGE_BRIDGE_LOADED__ = true;

  const PATH = location.pathname;
  const APPS = [
    { id: 'home', name: 'OForge Merkez', desc: 'Ana stüdyo vitrini', url: '/', color: '#ff741b', icon: '⌂' },
    { id: 'ai', name: 'OForge AI', desc: 'Yapay zekâ çalışma alanı', url: '/ai/', color: '#ff9228', icon: '✦' },
    { id: 'donusturucu', name: 'Kontak Studio', desc: 'Kayıpsız medya dönüştürücü', url: '/donusturucu/', color: '#8b5cf6', icon: '⇄' },
    { id: 'hadiget', name: 'hadiGET', desc: 'Cihazlar arası hızlı aktarım', url: '/hadiget/', color: '#168cff', icon: '↗' },
    { id: 'filigran', name: 'Filigran', desc: 'Görünmez dijital imza', url: '/filigran/', color: '#0bb7c8', icon: '◈' },
    { id: 'sescebi', name: 'Ses Cebi', desc: 'Kişisel ses arşivi', url: '/sescebi/', color: '#ec4899', icon: '♫' },
    { id: 'posterforge', name: 'PosterForge', desc: 'Baskı ve poster tasarımı', url: '/posterforge/', color: '#ff741b', icon: '▣' },
    { id: 'fotoritm', name: 'Foto Ritim', desc: 'Müzik odaklı klip stüdyosu', url: '/fotoritm/', color: '#7c3aed', icon: '▶' }
  ];

  /* --------------------------------------------------------------------------
   * 1. ORTAK PAYLAŞIM KÖPRÜSÜ (hadiGET'in yerleşik 'hadiget-share' Cache API'si)
   * -------------------------------------------------------------------------- */
  async function sendBlobToHadiGet(blob, fileName) {
    const safeName = fileName || 'kontak-cikti.bin';
    if (!('caches' in window)) {
      await fallbackShareOrDownload(blob, safeName);
      return;
    }
    try {
      const cache = await caches.open('hadiget-share');
      const oldKeys = await cache.keys();
      await Promise.all(oldKeys.map((k) => cache.delete(k)));

      const headers = new Headers({
        'Content-Type': blob.type || 'application/octet-stream',
        'X-Name': encodeURIComponent(safeName),
        'X-Type': blob.type || 'application/octet-stream'
      });

      const reqUrl = new URL('/hadiget/_bridge_file_' + Date.now(), location.origin).href;
      await cache.put(reqUrl, new Response(blob, { headers }));

      const win = window.open('/hadiget/?share=1', '_blank', 'noopener');
      if (!win) {
        location.href = '/hadiget/?share=1';
      }
    } catch (err) {
      console.error('[oForge Bridge] Aktarım hatası:', err);
      await fallbackShareOrDownload(blob, safeName);
    }
  }

  async function fallbackShareOrDownload(blob, fileName) {
    try {
      const file = new File([blob], fileName, { type: blob.type || 'application/octet-stream' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: fileName });
        return;
      }
    } catch (_) {}
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  async function countPendingHadiGetFiles() {
    if (!('caches' in window)) return 0;
    try {
      const cache = await caches.open('hadiget-share');
      const keys = await cache.keys();
      return keys.length;
    } catch {
      return 0;
    }
  }

  /* --------------------------------------------------------------------------
   * 2. KONTAK STUDIO (/donusturucu/) ENTEGRASYONU (Sıfır Kod Değişikliği)
   * -------------------------------------------------------------------------- */
  function attachKontakBridge() {
    if (!PATH.includes('/donusturucu')) return;

    const injectButtons = () => {
      const appState = window.__app;
      if (!appState || !Array.isArray(appState.items)) return;

      const cards = document.querySelectorAll('#list > li.card[data-id]');
      cards.forEach((card) => {
        const itemId = Number(card.getAttribute('data-id'));
        const item = appState.items.find((x) => x.id === itemId);
        if (!item || !Array.isArray(item.results) || !item.results.length) return;

        const dlRows = card.querySelectorAll('.res .dl');
        dlRows.forEach((row, idx) => {
          if (row.dataset.oforgeBound === '1') return;
          const resObj = item.results[idx];
          if (!resObj || !resObj.blob) return;

          row.dataset.oforgeBound = '1';

          const sendBtn = document.createElement('button');
          sendBtn.type = 'button';
          sendBtn.className = 'btn small';
          sendBtn.style.cssText = 'border-color:rgba(22,140,255,.45);color:#168cff;font-weight:600;';
          sendBtn.innerHTML = '↗ hadiGET’e Aktar';
          sendBtn.title = 'Dosyayı indirmeden doğrudan hadiGET ile yakındaki cihaza gönder';

          sendBtn.addEventListener('click', async () => {
            const origText = sendBtn.innerHTML;
            sendBtn.disabled = true;
            sendBtn.textContent = 'Aktarılıyor…';
            await sendBlobToHadiGet(resObj.blob, resObj.name);
            sendBtn.textContent = '✓ hadiGET’e Gönderildi';
            setTimeout(() => {
              sendBtn.disabled = false;
              sendBtn.innerHTML = origText;
            }, 2200);
          });

          row.appendChild(sendBtn);
        });
      });
    };

    const observer = new MutationObserver(() => injectButtons());
    const startObserve = () => {
      const listEl = document.getElementById('list');
      if (listEl) {
        observer.observe(listEl, { childList: true, subtree: true });
        injectButtons();
      } else {
        setTimeout(startObserve, 400);
      }
    };
    startObserve();
  }

  /* --------------------------------------------------------------------------
   * 3. İZOLE EVRENSEL UYGULAMA BAŞLATICI (Shadow DOM - CSS Çakışması Sıfır)
   * -------------------------------------------------------------------------- */
  async function mountAppSwitcher() {
    const pendingCount = await countPendingHadiGetFiles();

    const host = document.createElement('div');
    host.id = 'oforge-ecosystem-root';
    host.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:99999;font-family:system-ui,-apple-system,sans-serif;';
    document.body.appendChild(host);

    const shadow = host.attachShadow({ mode: 'open' });
    shadow.innerHTML = `
      <style>
        :host { all: initial; font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
        .wrap { position: relative; display: flex; flex-direction: column; align-items: flex-end; }
        .fab {
          display: inline-flex; align-items: center; gap: 8px;
          height: 42px; padding: 0 14px; border-radius: 999px;
          background: rgba(11, 27, 52, 0.92); color: #f7f9ff;
          border: 1px solid rgba(190, 211, 242, 0.24);
          box-shadow: 0 10px 28px rgba(0,0,0,0.28);
          backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
          font-size: 12px; font-weight: 700; letter-spacing: -0.01em;
          cursor: pointer; transition: transform .18s ease, border-color .18s ease;
        }
        .fab:hover { transform: translateY(-2px); border-color: #ff8a24; }
        .dots { display: grid; grid-template-columns: repeat(3, 3.5px); gap: 2.5px; }
        .dots i { width: 3.5px; height: 3.5px; border-radius: 50%; background: #ff8a24; display: block; }
        .badge {
          background: #168cff; color: #fff; font-size: 10px; font-weight: 800;
          padding: 2px 6px; border-radius: 999px; margin-left: 2px;
        }
        .drawer {
          position: absolute; bottom: 52px; right: 0; width: 290px;
          background: #0b1b34; color: #f7f9ff;
          border: 1px solid rgba(190, 211, 242, 0.22);
          border-radius: 20px; padding: 14px;
          box-shadow: 0 22px 50px rgba(0,0,0,0.42);
          display: none; flex-direction: column; gap: 10px;
        }
        .drawer.open { display: flex; animation: pop .16s ease-out; }
        @keyframes pop { from { opacity: 0; transform: translateY(8px) scale(.97); } to { opacity: 1; transform: none; } }
        .head {
          display: flex; justify-content: space-between; align-items: center;
          padding-bottom: 8px; border-bottom: 1px solid rgba(190, 211, 242, 0.14);
          font-size: 11px; color: #a9b6cb; letter-spacing: .08em; text-transform: uppercase; font-weight: 700;
        }
        .head strong { color: #ff9b23; }
        .pending-box {
          display: flex; align-items: center; justify-content: space-between; gap: 8px;
          padding: 9px 11px; border-radius: 12px;
          background: rgba(22, 140, 255, 0.15); border: 1px solid rgba(22, 140, 255, 0.4);
          font-size: 11px; color: #e2eeff; text-decoration: none;
        }
        .pending-box:hover { background: rgba(22, 140, 255, 0.25); }
        .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; }
        .item {
          display: flex; align-items: center; gap: 9px; padding: 9px;
          border-radius: 12px; text-decoration: none; color: #f7f9ff;
          background: rgba(255,255,255,0.03); border: 1px solid rgba(190,211,242,0.1);
          transition: background .15s, border-color .15s;
        }
        .item:hover { background: rgba(255,255,255,0.08); border-color: rgba(255,155,35,0.45); }
        .item.active { border-color: #ff741b; background: rgba(255,116,27,0.12); }
        .ico {
          width: 28px; height: 28px; border-radius: 8px; flex: none;
          display: grid; place-items: center; font-size: 13px; font-weight: 800; color: #fff;
        }
        .meta { min-width: 0; }
        .meta b { display: block; font-size: 11.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .meta small { display: block; font-size: 9.5px; color: #a9b6cb; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      </style>
      <div class="wrap">
        <div class="drawer" id="drawer" role="dialog" aria-label="OForge Ekosistem Menüsü">
          <div class="head"><span><strong>OForge</strong> Ekosistem</span><span>v1.1</span></div>
          ${pendingCount > 0 && !PATH.includes('/hadiget') ? `
            <a class="pending-box" href="/hadiget/?share=1">
              <span>📦 Havuzda <b>${pendingCount} dosya</b> bekliyor</span>
              <strong>Gönder →</strong>
            </a>
          ` : ''}
          <div class="grid">
            ${APPS.map((app) => {
              const isCurrent = (app.id === 'home' && (PATH === '/' || PATH === '/index.html')) ||
                                (app.id !== 'home' && PATH.includes('/' + app.id));
              return `
                <a class="item ${isCurrent ? 'active' : ''}" href="${app.url}">
                  <span class="ico" style="background:${app.color}">${app.icon}</span>
                  <span class="meta"><b>${app.name}</b><small>${app.desc}</small></span>
                </a>
              `;
            }).join('')}
          </div>
        </div>
        <button type="button" class="fab" id="toggleBtn" aria-expanded="false" title="OForge Uygulamaları">
          <span class="dots"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span>
          <span>OForge</span>
          ${pendingCount > 0 && !PATH.includes('/hadiget') ? `<span class="badge">${pendingCount}</span>` : ''}
        </button>
      </div>
    `;

    const btn = shadow.getElementById('toggleBtn');
    const drawer = shadow.getElementById('drawer');

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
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

  window.OForgeBridge = {
    sendBlobToHadiGet,
    countPendingHadiGetFiles
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      mountAppSwitcher();
      attachKontakBridge();
    });
  } else {
    mountAppSwitcher();
    attachKontakBridge();
  }
})();

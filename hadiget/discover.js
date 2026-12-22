// Yakındaki cihazları bulma ve eşleşme bilgisini iletme (WebSocket).
//
// Sunucu yalnızca "kim var" listesini tutar ve kısa bağlantı kodlarını iki
// cihaz arasında taşır. Dosyalar ve metinler buradan geçmez; onlar WebRTC ile
// doğrudan akar. Bağlantı kurulunca bu soket kapatılır.
//
import { t } from './i18n.js';

// Eşleştirme sunucusunun adresi (worker/ klasöründeki Cloudflare Worker):
export const SERVER = 'wss://hadigit.uozguler.workers.dev/ws';

function randomId() {
  const a = new Uint8Array(8);
  crypto.getRandomValues(a);
  return [...a].map((b) => (b % 36).toString(36)).join('');
}

// Sekme başına bir kimlik: iki sekme aynı cihazda birbirini "ikinci cihaz" görür.
export function deviceId() {
  try {
    let id = sessionStorage.getItem('did');
    if (!id) {
      id = randomId();
      sessionStorage.setItem('did', id);
    }
    return id;
  } catch {
    return (deviceId.mem ??= randomId());
  }
}

export function deviceName(id = deviceId()) {
  const ua = navigator.userAgent;
  let base = t('dev.device');
  if (/iPhone/.test(ua)) base = 'iPhone';
  else if (/iPad/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) base = 'iPad';
  else if (/Android/.test(ua)) base = /Mobile/.test(ua) ? t('dev.androidPhone') : t('dev.androidTablet');
  else if (/Windows/.test(ua)) base = t('dev.windows');
  else if (/CrOS/.test(ua)) base = 'Chromebook';
  else if (/Mac/.test(ua)) base = 'Mac';
  else if (/Linux/.test(ua)) base = t('dev.linux');
  return `${base} · ${id.slice(0, 3).toUpperCase()}`;
}

export class Discovery {
  // o: { onStatus('connecting'|'online'|'offline'), onPeers(liste), onSignal(from, name, data), onGone(id) }
  constructor(o, code = null, name = null) {
    this.o = o;
    this.code = code;
    this.id = deviceId();
    this.name = name ? name.slice(0, 30) : deviceName(this.id);
    this.ws = null;
    this.closed = false;
    this.retry = 0;
    this.timers = new Set();
    this._onVis = () => {
      if (this.closed || document.visibilityState !== 'visible') return;
      if (this.ws?.readyState !== 1) this._open();
      else {
        // Uykudan dönüşte soket açık görünse de ölü olabilir: hemen yokla.
        const before = this.lastRx;
        this.ws.send('ping');
        this._later(() => { if (this.lastRx === before) this.reconnect(); }, 3000);
      }
    };
    document.addEventListener('visibilitychange', this._onVis);
    this._open();
  }

  _later(fn, ms) {
    const t = setTimeout(() => {
      this.timers.delete(t);
      fn();
    }, ms);
    this.timers.add(t);
  }

  _open() {
    if (this.closed) return;
    try { this.ws?.close(); } catch {}
    this.o.onStatus?.('connecting');
    const q = new URLSearchParams({ id: this.id, name: this.name });
    if (this.code) q.set('code', this.code);
    let ws;
    try {
      ws = new WebSocket(SERVER + '?' + q);
    } catch {
      this.o.onStatus?.('offline');
      return;
    }
    this.ws = ws;
    ws.onopen = () => {
      this.retry = 0;
      this.lastRx = Date.now();
      this.o.onStatus?.('online');
      this._beat();
    };
    ws.onmessage = (e) => {
      this.lastRx = Date.now();
      if (e.data === 'pong') return;
      let m;
      try { m = JSON.parse(e.data); } catch { return; }
      if (m.t === 'hello') this.o.onHello?.(m);
      else if (m.t === 'peers') this.o.onPeers?.(m.peers.filter((p) => p.id !== this.id));
      else if (m.t === 'sig') this.o.onSignal?.(m.from, m.name, m.data);
      else if (m.t === 'gone') this.o.onGone?.(m.id);
    };
    ws.onclose = () => {
      if (this.ws !== ws || this.closed) return;
      this.o.onStatus?.('offline');
      this.o.onPeers?.([]);
      const wait = Math.min(15000, 1000 * 2 ** this.retry++);
      this._later(() => this._open(), wait);
    };
    ws.onerror = () => {};
  }

  // Bağlantı boşta kalıp kapanmasın diye aralıklı 'ping'.
  // Cevap (pong) gelmezse bağlantı sessizce kopmuş demektir (uyku, ağ değişimi):
  // yenile. Aksi halde cihaz "çevrimiçi" görünür ama kimseyi göremez.
  _beat() {
    this._later(() => {
      if (this.ws?.readyState !== 1) return;
      this.ws.send('ping');
      this._later(() => this._checkAlive(), 8000);
      this._beat();
    }, 25000);
  }

  _checkAlive() {
    if (this.closed || this.ws?.readyState !== 1) return;
    if (Date.now() - this.lastRx > 30000) this.reconnect();
  }

  // Soketi tazele (elle "yenile"nin yaptığı şey).
  reconnect() {
    if (this.closed) return;
    this.retry = 0;
    this._open();
  }

  // Listeyi yeniden iste (bağlantı kopuksa yeniden bağlan).
  rescan() {
    if (this.closed) return;
    if (this.ws?.readyState === 1) this.ws.send(JSON.stringify({ t: 'list' }));
    else if (this.ws?.readyState !== 0) this._open();
  }

  send(to, data) {
    if (this.ws?.readyState !== 1) return false;
    this.ws.send(JSON.stringify({ t: 'sig', to, data }));
    return true;
  }

  stop() {
    this.closed = true;
    document.removeEventListener('visibilitychange', this._onVis);
    this.timers.forEach(clearTimeout);
    this.timers.clear();
    try { this.ws?.close(); } catch {}
    this.ws = null;
  }
}

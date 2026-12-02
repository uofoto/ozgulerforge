// WebRTC bağlantısı ve dosya aktarım protokolü.
//
// Tek bir güvenilir, sıralı veri kanalı kullanılır. Kanaldan iki tür ileti geçer:
//   - metin (JSON):  {t:'meta',id,name,size,type} → dosya başlıyor
//                    {t:'end',id}                 → dosya bitti
//                    {t:'cancel-send',id}         → gönderen vazgeçti
//                    {t:'cancel-recv',id}         → alan vazgeçti, gönderme dursun
//                    {t:'text',v}                 → kısa metin
//   - ikili: dosya parçaları (16 KB)
//
// Büyük dosyalar (OPFS varsa) belleğe değil, tarayıcının özel disk alanına yazılır;
// böylece birkaç GB'lık dosyalar da alınabilir.

import { descToCode, codeToDesc } from './signal.js';
import { t } from './i18n.js';

const CHUNK = 16 * 1024; // tarayıcılar arası en güvenli ileti boyutu
const SLICE = 1024 * 1024; // diskten tek seferde okunan miktar
const HIGH = 4 * 1024 * 1024; // gönderim tamponu bunu aşarsa bekle
const LOW = 1024 * 1024; // tampon bunun altına inince devam et
const OPFS_MIN = 64 * 1024 * 1024; // bundan büyük dosyalar diske yazılır
const MEMORY_FALLBACK_MAX = 256 * 1024 * 1024;
const MAX_FILE_SIZE = 10 * 1024 * 1024 * 1024; // metadata SDP veri kanalı sınırının altında kalsın
const ACK_TIMEOUT = 120000;
const VERIFY_CHUNK = 4 * 1024 * 1024; // SHA-256 doğrulama bloğu (4 MB)
const INBOX = 'hadiget-inbox';
const STUN = 'stun:stun.l.google.com:19302';

// --- alınan dosyanın depolanması ----------------------------------------

function memorySink(type) {
  const chunks = [];
  return {
    write: (b) => void chunks.push(b),
    finish: async () => new Blob(chunks, { type }),
    abort: async () => { chunks.length = 0; },
    cleanup: () => {},
  };
}

async function opfsSink(type, id) {
  const root = await navigator.storage.getDirectory();
  const dir = await root.getDirectoryHandle(INBOX, { create: true });
  const fname = `${id}-${Math.random().toString(36).slice(2)}`;
  const fh = await dir.getFileHandle(fname, { create: true });
  const w = await fh.createWritable(); // eski Safari'de yok → çağıran belleğe düşer
  const rm = async () => { try { await dir.removeEntry(fname); } catch {} };
  return {
    write: (b) => w.write(b),
    finish: async () => {
      await w.close();
      const f = await fh.getFile();
      return f.slice(0, f.size, type); // diske dayalı Blob, belleğe yüklenmez
    },
    abort: async () => { try { await w.abort(); } catch {} await rm(); },
    cleanup: rm,
  };
}

async function makeSink(meta) {
  if (meta.size >= OPFS_MIN) {
    if (navigator.storage?.getDirectory) {
      try {
        const estimate = await navigator.storage.estimate?.();
        if (Number.isFinite(estimate?.quota) && Number.isFinite(estimate?.usage) &&
            estimate.quota - estimate.usage < meta.size * 1.05) {
          throw new Error(t('err.disk'));
        }
        return await opfsSink(meta.type, meta.id);
      } catch (err) {
        if (err?.message === t('err.disk')) throw err;
      }
    }
    if (meta.size > MEMORY_FALLBACK_MAX) throw new Error(t('err.disk'));
  }
  return memorySink(meta.type);
}

// WebCrypto tek seferde hash aldığı için dosyayı 1 MB bloklarla doğrula.
// Böylece GB boyutundaki dosyanın tamamını belleğe almak gerekmez.
async function hashFileChunks(file, isCancelled = () => false) {
  const hashes = [];
  for (let off = 0; off < file.size; off += VERIFY_CHUNK) {
    if (isCancelled()) { const e = new Error('cancelled'); e.cancelled = true; throw e; }
    const bytes = await file.slice(off, off + VERIFY_CHUNK).arrayBuffer();
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    hashes.push([...digest].map((b) => b.toString(16).padStart(2, '0')).join(''));
  }
  return hashes;
}

function hexDigest(bytes) {
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// Önceki oturumlardan kalan geçici dosyaları sil (6 saatten eskiler).
export async function cleanInbox() {
  try {
    const root = await navigator.storage.getDirectory();
    const dir = await root.getDirectoryHandle(INBOX);
    for await (const [name, h] of dir.entries()) {
      try {
        const f = await h.getFile();
        if (Date.now() - f.lastModified > 6 * 3600 * 1000) await dir.removeEntry(name);
      } catch {}
    }
  } catch {}
}

export class Peer {
  constructor(opts = {}) {
    this.o = opts;
    this.dc = null;
    this.incoming = null;
    this.chain = Promise.resolve();
    this.seq = 0;
    this.cur = null; // şu an gönderilen aktarım
    this.pendingAcks = new Map();
    this.closed = false;
    this.lossTimer = null;
    const configuredIce = Array.isArray(opts.iceServers) ? opts.iceServers : [];
    this.pc = new RTCPeerConnection({
      iceServers: [...(opts.stun ? [{ urls: STUN }] : []), ...configuredIce],
      ...(opts.iceTransportPolicy === 'relay' ? { iceTransportPolicy: 'relay' } : {}),
    });
    this.pc.onconnectionstatechange = () => {
      const s = this.pc.connectionState;
      // Mobil dosya seçicisi / uygulama geçişi sırasında ağ durumu kısa süreli
      // değişebilir. 'failed' için hemen oturumu silme; toparlanmaya süre tanı.
      if (s === 'closed') this._lost();
      else if (s === 'failed') this._scheduleLost();
      else if (s === 'connected') this._clearLossTimer();
    };
  }

  // --- eşleşme ---------------------------------------------------------

  async createOffer() {
    this._setup(this.pc.createDataChannel('aktar', { ordered: true }));
    await this.pc.setLocalDescription(await this.pc.createOffer());
    await this._gather();
    return descToCode(this.pc.localDescription);
  }

  async acceptOffer(code) {
    this.pc.ondatachannel = (e) => this._setup(e.channel);
    await this.pc.setRemoteDescription(codeToDesc(code));
    await this.pc.setLocalDescription(await this.pc.createAnswer());
    await this._gather();
    return descToCode(this.pc.localDescription);
  }

  async acceptAnswer(code) {
    await this.pc.setRemoteDescription(codeToDesc(code));
  }

  _gather() {
    if (this.pc.iceGatheringState === 'complete') return Promise.resolve();
    return new Promise((resolve) => {
      const done = () => {
        clearTimeout(timer);
        this.pc.removeEventListener('icegatheringstatechange', onChange);
        resolve();
      };
      const onChange = () => {
        if (this.pc.iceGatheringState === 'complete') done();
      };
      const timer = setTimeout(done, 8000);
      this.pc.addEventListener('icegatheringstatechange', onChange);
    });
  }

  _setup(dc) {
    this.dc = dc;
    dc.binaryType = 'arraybuffer';
    dc.bufferedAmountLowThreshold = LOW;
    dc.onopen = () => { this._clearLossTimer(); this.o.onOpen?.(); };
    // Bazı mobil tarayıcılarda uygulama kısa süre arka plana geçince kanal
    // kapanış olayı gecikmeli/yanlış zamanda gelebilir. UI'ı hemen sıfırlama.
    dc.onclose = () => this._scheduleLost();
    dc.onmessage = (e) => this._onMessage(e);
  }

  _clearLossTimer() {
    clearTimeout(this.lossTimer);
    this.lossTimer = null;
  }

  _scheduleLost() {
    if (this.closed || this.lossTimer) return;
    this.lossTimer = setTimeout(() => {
      this.lossTimer = null;
      if (this.pc.connectionState === 'connected' && this.dc?.readyState === 'open') return;
      this._lost();
    }, 12000);
  }

  _lost() {
    if (this.closed) return;
    this._clearLossTimer();
    this.closed = true;
    for (const [, p] of this.pendingAcks) { clearTimeout(p.timer); p.reject(new Error(t('err.closed'))); }
    this.pendingAcks.clear();
    this.o.onClose?.();
  }

  close() {
    this._clearLossTimer();
    this.closed = true;
    for (const [id, p] of this.pendingAcks) { clearTimeout(p.timer); p.reject(new Error(t('err.closed'))); }
    this.pendingAcks.clear();
    try { this.dc?.close(); } catch {}
    try { this.pc.close(); } catch {}
  }

  // --- gönderme --------------------------------------------------------

  sendText(v) {
    this._need();
    this.dc.send(JSON.stringify({ t: 'text', v }));
  }

  // Dosyalar sırayla gider; aynı anda iki dosya birbirine karışmaz.
  // Dönen nesne: { id, cancel(), done: Promise }. İptalde done, .cancelled alanlı bir hatayla biter.
  sendFile(file, onProgress) {
    const tr = { id: String(++this.seq), cancelled: false, byPeer: false };
    tr.cancel = () => {
      if (tr.cancelled) return;
      tr.cancelled = true;
      if (this.cur === tr) {
        try { this.dc.send(JSON.stringify({ t: 'cancel-send', id: tr.id })); } catch {}
      }
      const pending = this.pendingAcks.get(tr.id);
      if (pending) { clearTimeout(pending.timer); this.pendingAcks.delete(tr.id); pending.reject(Object.assign(new Error('cancelled'), { cancelled: true, byPeer: tr.byPeer })); }
    };
    const run = () => this._sendFile(tr, file, onProgress);
    tr.done = this.chain.then(run, run);
    this.chain = tr.done.catch(() => {});
    return tr;
  }

  async _sendFile(tr, file, onProgress) {
    const stop = () => {
      const e = new Error('cancelled');
      e.cancelled = true;
      e.byPeer = tr.byPeer;
      return e;
    };
    if (tr.cancelled) throw stop();
    if (!Number.isSafeInteger(file.size) || file.size < 0 || file.size > MAX_FILE_SIZE) throw new Error(t('err.disk'));
    this._need();
    const dc = this.dc;
    this.cur = tr;
    try {
      // Aktarım başlamadan önce blok özetlerini hesapla; alıcı her bloğu
      // diske yazmadan önce doğrulayabilir.
      const hashes = await hashFileChunks(file, () => tr.cancelled);
      if (tr.cancelled) throw stop();
      const ack = this._waitForAck(tr);
      ack.catch((err) => { tr.remoteError = err; });
      dc.send(JSON.stringify({ t: 'meta', id: tr.id, name: file.name, size: file.size, type: file.type, verifyChunk: VERIFY_CHUNK, hashes }));
      tr.onStart?.();
      let off = 0;
      while (off < file.size) {
        if (tr.cancelled) throw stop();
        const buf = await file.slice(off, off + SLICE).arrayBuffer();
        for (let i = 0; i < buf.byteLength; i += CHUNK) {
          await this._drain();
          if (tr.cancelled) throw stop();
          if (tr.remoteError) throw tr.remoteError;
          dc.send(new Uint8Array(buf, i, Math.min(CHUNK, buf.byteLength - i)));
        }
        off += buf.byteLength;
        onProgress?.(off / file.size);
      }
      if (tr.cancelled) throw stop();
      if (tr.remoteError) throw tr.remoteError;
      dc.send(JSON.stringify({ t: 'end', id: tr.id }));
      if (file.size === 0) onProgress?.(1);
      await ack;
    } finally {
      const pending = this.pendingAcks.get(tr.id);
      if (pending) { clearTimeout(pending.timer); this.pendingAcks.delete(tr.id); pending.reject(new Error(t('err.closed'))); }
      if (this.cur === tr) this.cur = null;
    }
  }

  // Gelen dosyadan vazgeç.
  cancelIncoming(f) {
    if (this.incoming !== f) return;
    this.incoming = null;
    f.dead = true;
    try { this.dc.send(JSON.stringify({ t: 'cancel-recv', id: f.id })); } catch {}
    f.q.then(() => f.sink?.abort());
  }

  _need() {
    if (!this.dc || this.dc.readyState !== 'open') throw new Error(t('err.closed'));
  }

  _waitForAck(tr) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pendingAcks.delete(tr.id);
        reject(new Error(t('err.ack')));
      }, ACK_TIMEOUT);
      this.pendingAcks.set(tr.id, { resolve, reject, timer });
    });
  }

  async _drain() {
    const dc = this.dc;
    while (dc.bufferedAmount > HIGH) {
      this._need();
      await new Promise((resolve) => {
        let timer;
        const cleanup = () => {
          clearTimeout(timer);
          if (dc.onbufferedamountlow === done) dc.onbufferedamountlow = null;
        };
        const done = () => { cleanup(); resolve(); };
        dc.onbufferedamountlow = done;
        // Kanal kapanırsa veya tarayıcı olayı kaçırırsa sonsuza kadar bekleme.
        timer = setTimeout(() => { cleanup(); reject(new Error(t('err.closed'))); }, 10000);
      });
    }
  }

  // --- alma ------------------------------------------------------------

  _onMessage(e) {
    if (typeof e.data === 'string') {
      if (e.data.length > 220 * 1024) return;
      let m;
      try { m = JSON.parse(e.data); } catch { return; }
      if (m.t === 'meta') {
        const size = Number(m.size);
        const id = String(m.id ?? '');
        const hashes = Array.isArray(m.hashes) ? m.hashes : [];
        const valid = /^[0-9]{1,12}$/.test(id) && Number.isSafeInteger(size) && size >= 0 && size <= MAX_FILE_SIZE &&
          typeof m.name === 'string' && m.name.length <= 255 && !/[\u0000-\u001f\u007f]/.test(m.name) &&
          typeof m.type === 'string' && m.type.length <= 127 && Number(m.verifyChunk) === VERIFY_CHUNK &&
          hashes.length === Math.ceil(size / VERIFY_CHUNK) && hashes.length <= Math.ceil(MAX_FILE_SIZE / VERIFY_CHUNK) &&
          hashes.every((h) => typeof h === 'string' && /^[a-f0-9]{64}$/i.test(h));
        if (!valid || this.incoming) {
          try { this.dc.send(JSON.stringify({ t: 'nack', id, reason: 'invalid-or-busy' })); } catch {}
          return;
        }
        const f = { id, name: m.name || t('tr.fileDefault'), size, type: m.type, got: 0, dead: false, sink: null,
          verifyChunk: Number(m.verifyChunk) === VERIFY_CHUNK ? VERIFY_CHUNK : 0,
          hashes, verifyBuffer: new Uint8Array(VERIFY_CHUNK), verifyUsed: 0, verifyIndex: 0, verifyFailed: false };
        // Yeni istemcilerde SHA-256 blok doğrulaması zorunlu.
        if (!f.verifyChunk || f.hashes.length !== Math.ceil(f.size / VERIFY_CHUNK)) f.verifyFailed = true;
        this.incoming = f;
        f.q = makeSink(f).then((sink) => { f.sink = sink; }).catch((err) => {
          f.dead = true;
          if (this.incoming === f) this.incoming = null;
          try { this.dc.send(JSON.stringify({ t: 'nack', id: f.id, reason: 'storage' })); } catch {}
          this.o.onError?.(f, err);
        });
        this.o.onIncoming?.(f);
      } else if (m.t === 'ack' || m.t === 'nack') {
        const pending = this.pendingAcks.get(String(m.id));
        if (pending) {
          clearTimeout(pending.timer);
          this.pendingAcks.delete(String(m.id));
          if (m.t === 'ack') pending.resolve();
          else pending.reject(new Error(m.reason === 'integrity' ? t('err.integrity') : m.reason === 'incomplete' ? t('err.incomplete') : t('err.disk')));
        }
      } else if (m.t === 'end') {
        const f = this.incoming;
        if (!f || (m.id !== undefined && String(m.id) !== f.id)) return;
        this.incoming = null;
        if (f.got !== f.size) {
          f.q.then(() => f.sink?.abort());
          this.o.onError?.(f, new Error(t('err.incomplete')));
          try { this.dc.send(JSON.stringify({ t: 'nack', id: f.id, reason: 'incomplete' })); } catch {}
          return;
        }
        f.q = f.q.then(async () => {
          if (f.dead) return;
          try {
            if (f.verifyChunk && f.verifyUsed) {
              const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', f.verifyBuffer.slice(0, f.verifyUsed)));
              if (hexDigest(digest) !== f.hashes[f.verifyIndex]) f.verifyFailed = true;
              f.verifyIndex++;
              f.verifyUsed = 0;
            }
            if (f.verifyChunk && (f.verifyFailed || f.verifyIndex !== f.hashes.length)) {
              await f.sink.abort();
              this.o.onError?.(f, new Error(t('err.integrity')));
              try { this.dc.send(JSON.stringify({ t: 'nack', id: f.id, reason: 'integrity' })); } catch {}
              return;
            }
            const blob = await f.sink.finish();
            f.cleanup = f.sink.cleanup;
            this.o.onFile?.(f, blob);
            try { this.dc.send(JSON.stringify({ t: 'ack', id: f.id })); } catch {}
          } catch (err) {
            this.o.onError?.(f, new Error(t('err.disk')));
            try { this.dc.send(JSON.stringify({ t: 'nack', id: f.id, reason: 'storage' })); } catch {}
          }
        });
      } else if (m.t === 'cancel-send') {
        const f = this.incoming;
        if (f && f.id === String(m.id)) {
          this.incoming = null;
          f.dead = true;
          f.q.then(() => f.sink?.abort());
          this.o.onCancelled?.(f);
        }
      } else if (m.t === 'cancel-recv') {
        if (this.cur && this.cur.id === String(m.id)) {
          this.cur.byPeer = true;
          this.cur.cancelled = true;
          const pending = this.pendingAcks.get(this.cur.id);
          if (pending) { clearTimeout(pending.timer); this.pendingAcks.delete(this.cur.id); pending.reject(Object.assign(new Error('cancelled'), { cancelled: true, byPeer: true })); }
        }
      } else if (m.t === 'text') {
        this.o.onText?.(String(m.v));
      }
    } else if (this.incoming) {
      const f = this.incoming;
      f.got += e.data.byteLength;
      const buf = e.data;
      if (f.got > f.size) {
        f.dead = true; this.incoming = null;
        f.q.then(() => f.sink?.abort());
        try { this.dc.send(JSON.stringify({ t: 'nack', id: f.id, reason: 'size' })); } catch {}
        this.o.onError?.(f, new Error(t('err.incomplete')));
        return;
      }
      f.q = f.q.then(async () => {
        if (f.dead) return;
        try {
          if (f.verifyChunk) {
            let pos = 0;
            while (pos < buf.byteLength) {
              const take = Math.min(f.verifyChunk - f.verifyUsed, buf.byteLength - pos);
              f.verifyBuffer.set(new Uint8Array(buf, pos, take), f.verifyUsed);
              f.verifyUsed += take;
              pos += take;
              if (f.verifyUsed === f.verifyChunk) {
                const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', f.verifyBuffer));
                if (hexDigest(digest) !== f.hashes[f.verifyIndex]) f.verifyFailed = true;
                f.verifyIndex++;
                f.verifyUsed = 0;
              }
            }
          }
          await f.sink.write(buf);
        } catch {
          if (f.dead) return;
          f.dead = true;
          if (this.incoming === f) this.incoming = null;
          try { this.dc.send(JSON.stringify({ t: 'cancel-recv', id: f.id })); } catch {}
          await f.sink.abort();
          this.o.onError?.(f, new Error(t('err.disk')));
        }
      });
      this.o.onProgress?.(f);
    }
  }
}

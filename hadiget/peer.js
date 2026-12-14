// WebRTC bağlantısı ve dosya aktarım protokolü.
//
// Tek bir güvenilir, sıralı veri kanalı kullanılır. Kanaldan iki tür ileti geçer:
//   - metin (JSON):  {t:'meta',id,name,size,type} → dosya başlıyor
//                    {t:'end',id}                 → dosya bitti
//                    {t:'complete',id}            → alıcı doğruladı ve diske yazdı
//                    {t:'reject',id,reason}       → alıcı aktarımı reddetti
//                    {t:'cancel-send',id}         → gönderen vazgeçti
//                    {t:'cancel-recv',id}         → alan vazgeçti, gönderme dursun
//                    {t:'text',v}                 → kısa metin
//   - ikili: dosya parçaları (16 KB)
//
// Büyük dosyalar (OPFS varsa) belleğe değil, tarayıcının özel disk alanına yazılır;
// böylece birkaç GB'lık dosyalar da alınabilir.

import { descToCode, codeToDesc } from './signal.js';
import { t } from './i18n.js';

const SAFE_CHUNK = 16 * 1024; // SCTP bilgisi alınamayan eski tarayıcılar için güvenli geri dönüş
const MAX_CHUNK = 64 * 1024; // SCTP sınırını aşmadan daha az send() çağrısı
const SLICE = 4 * 1024 * 1024; // diskten tek seferde okunan miktar
const HIGH = 8 * 1024 * 1024; // gönderim tamponu bunu aşarsa bekle
const LOW = 2 * 1024 * 1024; // tampon bunun altına inince devam et

// SCTP maxMessageSize, karşı tarafın kabul ettiği en büyük mesaj boyutudur.
// Bilgi yoksa eski tarayıcılarla uyumluluk için 16 KB kullanılır.
export function getDataChunkSize(maxMessageSize) {
  if (maxMessageSize === Infinity) return MAX_CHUNK;
  if (typeof maxMessageSize !== 'number' || !Number.isFinite(maxMessageSize) || maxMessageSize <= 0) return SAFE_CHUNK;
  const limit = Math.min(MAX_CHUNK, Math.floor(maxMessageSize));
  return limit < 1024 ? limit : Math.floor(limit / 1024) * 1024;
}
const OPFS_MIN = 64 * 1024 * 1024; // OPFS yoksa bu boyutun üstü için RAM'e düşme
const VERIFY_CHUNK = 4 * 1024 * 1024; // SHA-256 doğrulama bloğu (4 MB)
const INBOX = 'hadiget-inbox';
const STUN = 'stun:stun.l.google.com:19302';
const pendingSinkPauses = new Map();

// --- alınan dosyanın depolanması ----------------------------------------

function memorySink(type) {
  const chunks = [];
  return {
    write: (b) => void chunks.push(b instanceof Uint8Array ? b.slice() : b), // tampon yeniden kullanılır: kopya al
    finish: async () => new Blob(chunks, { type }),
    abort: async () => { chunks.length = 0; },
    cleanup: () => {},
  };
}

async function opfsSink(type, id, expectedSize = 0) {
  const root = await navigator.storage.getDirectory();
  const dir = await root.getDirectoryHandle(INBOX, { create: true });
  const fname = `resume-${id}`;
  const fh = await dir.getFileHandle(fname, { create: true });
  const old = await fh.getFile();
  // SHA doğrulama bloklarıyla hizala; yarım kalan son blok yeniden alınır.
  const offset = Math.floor(old.size / VERIFY_CHUNK) * VERIFY_CHUNK;
  // Depolama kotası aktarım başlamadan kontrol edilir; mevcut doğrulanmış kısım korunur.
  const estimate = await navigator.storage.estimate?.().catch(() => null);
  if (estimate && Number.isFinite(estimate.quota) && Number.isFinite(estimate.usage)) {
    const available = Math.max(0, estimate.quota - estimate.usage);
    const required = Math.max(0, expectedSize - offset);
    if (available < required) throw new Error('storage-quota');
  }
  let writer = await fh.createWritable({ keepExistingData: true });
  if (offset !== old.size) await writer.truncate(offset);
  await writer.seek(offset);
  const rm = async () => { try { await dir.removeEntry(fname); } catch {} };
  return {
    offset,
    write: (b) => writer.write(b),
    pause: async () => { try { await writer.close(); } catch {} },
    finish: async () => {
      await writer.close();
      const f = await fh.getFile();
      return f.slice(0, f.size, type);
    },
    abort: async () => { try { await writer.close(); } catch {} await rm(); },
    cleanup: rm,
  };
}

async function makeSink(meta) {
  if (navigator.storage?.getDirectory) {
    try { return await opfsSink(meta.type, meta.id, meta.size); } catch (error) {
      // Büyük dosyada sessizce RAM'e düşmek sekmeyi çökertip veriyi kaybettirebilir.
      if (meta.size >= OPFS_MIN) throw error;
    }
  } else if (meta.size >= OPFS_MIN) {
    throw new Error('opfs-unavailable');
  }
  return { ...memorySink(meta.type), offset: 0, pause: async () => {} };
}

// WebCrypto tek seferde hash aldığı için dosyayı 1 MB bloklarla doğrula.
// Böylece GB boyutundaki dosyanın tamamını belleğe almak gerekmez.
async function hashFileChunks(file, onProgress) {
  const hashes = [];
  const read = (off) => file.slice(off, off + VERIFY_CHUNK).arrayBuffer();
  // Bir sonraki bloğu diskten okurken şimdikinin özetini hesapla (okuma ve hesap üst üste biner).
  let next = file.size ? read(0) : null;
  for (let off = 0; off < file.size; off += VERIFY_CHUNK) {
    const bytes = await next;
    next = off + VERIFY_CHUNK < file.size ? read(off + VERIFY_CHUNK) : null;
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    hashes.push([...digest].map((b) => b.toString(16).padStart(2, '0')).join(''));
    onProgress?.(Math.min(1, (off + bytes.byteLength) / file.size));
  }
  return hashes;
}

// Dolu (ya da son, kısmi) doğrulama bloğunu aynı anda hem özetle hem diske yaz.
async function flushVerifyBlock(f) {
  const view = f.verifyBuffer.subarray(0, f.verifyUsed);
  const [digest] = await Promise.all([crypto.subtle.digest('SHA-256', view), f.sink.write(view)]);
  if (hexDigest(new Uint8Array(digest)) !== f.hashes[f.verifyIndex]) f.verifyFailed = true;
  f.verifyIndex++;
  f.verifyUsed = 0;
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
    this.closed = false;
    this.lossTimer = null;
    this.pc = new RTCPeerConnection({
      iceServers: opts.stun ? [{ urls: STUN }] : [],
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
      const timer = setTimeout(done, 4000);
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
    // Arka plandaki sekmede zamanlayıcılar ve ağ olayları gecikir: daha uzun tolerans.
    const wait = typeof document !== 'undefined' && document.hidden ? 30000 : 12000;
    this.lossTimer = setTimeout(() => {
      this.lossTimer = null;
      if (this.pc.connectionState === 'connected' && this.dc?.readyState === 'open') return;
      this._lost();
    }, wait);
  }

  // Bağlantıyı kendimiz keserken karşıya haber ver (yoksa o, kopma sanıp 5 dk yeniden bağlanmayı dener).
  bye() {
    try { if (this.dc?.readyState === 'open') this.dc.send(JSON.stringify({ t: 'bye' })); } catch {}
  }

  // Uygulamaya dönünce: bağlantı gerçekten kapanmışsa 12-30 sn beklemeden yeniden bağlanmaya geç.
  checkNow() {
    if (this.closed) return;
    if (this.dc?.readyState === 'closed' || this.pc.connectionState === 'failed') this._lost();
  }

  _lost() {
    if (this.closed) return;
    this._clearLossTimer();
    this.closed = true;
    if (this.cur?._resumeReject) this.cur._resumeReject(new Error(t('err.closed')));
    if (this.cur?._completeReject) this.cur._completeReject(new Error(t('err.closed')));
    if (this.incoming) {
      const incoming = this.incoming;
      pendingSinkPauses.set(incoming.id, incoming.q.then(() => incoming.sink?.pause?.()).catch(() => {}));
    }
    this.o.onClose?.(this.peerLeft === true);
  }

  close() {
    this._clearLossTimer();
    this.closed = true;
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
  sendFile(file, onProgress, transferId) {
    const tr = { id: transferId || (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`), cancelled: false, byPeer: false };
    tr.cancel = () => {
      if (tr.cancelled) return;
      tr.cancelled = true;
      if (this.cur === tr) {
        try { this.dc.send(JSON.stringify({ t: 'cancel-send', id: tr.id })); } catch {}
      }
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
    this._need();
    const dc = this.dc;
    this.cur = tr;
    tr.fileSize = file.size;
    try {
      // Aktarım başlamadan önce blok özetlerini hesapla; alıcı her bloğu
      // diske yazmadan önce doğrulayabilir.
      const hashes = await hashFileChunks(file, (p) => tr.onHashProgress?.(p));
      // SCTP mesaj sınırını anlaşma sonrası oku; 64 KB'a kadar büyütmek
      // protokol çağrı sayısını azaltırken karşı tarafın sınırını korur.
      const chunkSize = getDataChunkSize(this.pc.sctp?.maxMessageSize);
      if (tr.cancelled) throw stop();
      dc.send(JSON.stringify({ t: 'meta', id: tr.id, name: file.name, size: file.size, type: file.type, verifyChunk: VERIFY_CHUNK, hashes }));
      const resume = await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('resume-timeout')), 15000);
        tr._resume = (offset) => { clearTimeout(timer); resolve(offset); };
        tr._resumeReject = (err) => { clearTimeout(timer); reject(err || new Error(t('err.closed'))); };
      });
      tr.onStart?.();
      let off = resume;
      const readSlice = (o) => (o < file.size ? file.slice(o, o + SLICE).arrayBuffer() : null);
      // Bir sonraki dilim, mevcut dilim ağa verilirken diskten okunur (ağ okuma için beklemez).
      let nextBuf = readSlice(off);
      while (off < file.size) {
        if (tr.cancelled) throw stop();
        const buf = await nextBuf;
        nextBuf = readSlice(off + buf.byteLength);
        nextBuf?.catch(() => {}); // iptal/kopma halinde işlenmeyen hata uyarısı çıkmasın
        for (let i = 0; i < buf.byteLength; i += chunkSize) {
          await this._drain();
          if (tr.cancelled) throw stop();
          dc.send(new Uint8Array(buf, i, Math.min(chunkSize, buf.byteLength - i)));
        }
        off += buf.byteLength;
        onProgress?.(off / file.size);
      }
      if (tr.cancelled) throw stop();
      const completed = new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('transfer-ack-timeout')), 120000);
        tr._completeResolve = () => { clearTimeout(timer); resolve(); };
        tr._completeReject = (err) => { clearTimeout(timer); reject(err || new Error(t('err.closed'))); };
      });
      dc.send(JSON.stringify({ t: 'end', id: tr.id }));
      await completed;
      if (file.size === 0) onProgress?.(1);
    } finally {
      if (this.cur === tr) this.cur = null;
    }
  }

  // Gelen dosyadan vazgeç.
  cancelIncoming(f) {
    if (this.incoming !== f) return;
    this.incoming = null;
    f.dead = true;
    try { this.dc.send(JSON.stringify({ t: 'cancel-recv', id: f.id })); } catch {}
    f.q.then(() => f.sink?.abort()).catch(() => {});
  }

  _need() {
    if (!this.dc || this.dc.readyState !== 'open') throw new Error(t('err.closed'));
  }

  async _drain() {
    const dc = this.dc;
    while (dc.bufferedAmount > HIGH) {
      this._need();
      await new Promise((resolve) => {
        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          dc.onbufferedamountlow = null;
          resolve();
        };
        dc.onbufferedamountlow = finish;
        // Tampon beklenmedik şekilde boşalmışsa takılı kalma.
        const timer = setTimeout(finish, 500);
        if (dc.bufferedAmount <= LOW) finish();
      });
    }
  }

  // --- alma ------------------------------------------------------------

  _onMessage(e) {
    if (typeof e.data === 'string') {
      let m;
      try { m = JSON.parse(e.data); } catch { return; }
      if (m.t === 'bye') { // karşı taraf bağlantıyı bilerek kesti: kopma sayılıp yeniden bağlanılmasın
        this.peerLeft = true;
        this._lost();
        return;
      }
      if (m.t === 'meta') {
        const f = { id: String(m.id ?? ''), name: String(m.name || t('tr.fileDefault')), size: +m.size || 0, type: String(m.type || ''), got: 0, dead: false, sink: null,
          verifyChunk: Number(m.verifyChunk) === VERIFY_CHUNK ? VERIFY_CHUNK : 0,
          hashes: Array.isArray(m.hashes) ? m.hashes : [], verifyBuffer: new Uint8Array(VERIFY_CHUNK), verifyUsed: 0, verifyIndex: 0, verifyFailed: false };
        // Yeni istemcilerde SHA-256 blok doğrulaması zorunlu; eski sürümle
        // geriye dönük bağlantı için doğrulama alanları yoksa aktarım sürer.
        if (f.verifyChunk && f.hashes.length !== Math.ceil(f.size / VERIFY_CHUNK)) f.verifyFailed = true;
        const pause = pendingSinkPauses.get(f.id);
        f.q = (pause ? pause.then(() => makeSink(f)) : makeSink(f)).then((s) => {
          pendingSinkPauses.delete(f.id);
          f.sink = s;
          f.got = s.offset || 0;
          f.verifyIndex = Math.floor(f.got / VERIFY_CHUNK);
          if (f.verifyChunk && f.verifyIndex) {
            // Önceden diske yazılmış blokların doğrulama durumunu meta özetleriyle yeniden kur.
            return (async () => {
              const root = await navigator.storage.getDirectory();
              const dir = await root.getDirectoryHandle(INBOX);
              const fh = await dir.getFileHandle(`resume-${f.id}`);
              const file = await fh.getFile();
              for (let i = 0; i < f.verifyIndex; i++) {
                const bytes = await file.slice(i * VERIFY_CHUNK, (i + 1) * VERIFY_CHUNK).arrayBuffer();
                const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
                if (hexDigest(digest) !== f.hashes[i]) f.verifyFailed = true;
              }
            })();
          }
        }).then(async () => {
          // Eski OPFS verisi doğrulamadan geçmezse kaldığı yerden devam etme;
          // bozuk parçayı silip bu dosyayı sıfırdan al.
          if (f.verifyChunk && f.verifyFailed && f.sink) {
            await f.sink.abort();
            f.sink = await makeSink(f);
            f.got = f.sink.offset || 0;
            f.verifyIndex = Math.floor(f.got / VERIFY_CHUNK);
            f.verifyFailed = false;
          }
        });
        this.incoming = f;
        f.q.then(() => { if (this.dc?.readyState === 'open' && !f.dead) this.dc.send(JSON.stringify({ t: 'ready', id: f.id, offset: f.got })); }).catch((err) => {
          f.dead = true;
          if (this.incoming === f) this.incoming = null;
          try { this.dc?.send(JSON.stringify({ t: 'cancel-recv', id: f.id })); } catch {}
          this.o.onError?.(f, new Error(t('err.disk')));
        });
        this.o.onIncoming?.(f);
      } else if (m.t === 'ready') {
        if (this.cur && this.cur.id === String(m.id)) this.cur._resume?.(Math.max(0, Math.min(Number(m.offset) || 0, this.cur.fileSize || Infinity)));
      } else if (m.t === 'complete') {
        if (this.cur && this.cur.id === String(m.id)) this.cur._completeResolve?.();
      } else if (m.t === 'reject') {
        if (this.cur && this.cur.id === String(m.id)) this.cur._completeReject?.(new Error(m.reason === 'integrity' ? t('err.integrity') : t('err.incomplete')));
      } else if (m.t === 'end') {
        const f = this.incoming;
        if (!f || (m.id !== undefined && String(m.id) !== f.id)) return;
        this.incoming = null;
        if (f.got !== f.size) {
          f.q.then(() => f.sink?.abort());
          try { this.dc.send(JSON.stringify({ t: 'reject', id: f.id, reason: 'incomplete' })); } catch {}
          this.o.onError?.(f, new Error(t('err.incomplete')));
          return;
        }
        f.q = f.q.then(async () => {
          if (f.dead) return;
          try {
            if (f.verifyChunk && f.verifyUsed) await flushVerifyBlock(f);
            if (f.verifyChunk && (f.verifyFailed || f.verifyIndex !== f.hashes.length)) {
              await f.sink.abort();
              try { this.dc.send(JSON.stringify({ t: 'reject', id: f.id, reason: 'integrity' })); } catch {}
              this.o.onError?.(f, new Error(t('err.integrity')));
              return;
            }
            const blob = await f.sink.finish();
            f.cleanup = f.sink.cleanup;
            this.o.onFile?.(f, blob);
            try { this.dc.send(JSON.stringify({ t: 'complete', id: f.id })); } catch {}
          } catch (err) {
            try { this.dc.send(JSON.stringify({ t: 'reject', id: f.id, reason: 'incomplete' })); } catch {}
            this.o.onError?.(f, new Error(t('err.disk')));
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
          const cancelled = new Error('cancelled');
          cancelled.cancelled = true;
          cancelled.byPeer = true;
          this.cur._resumeReject?.(cancelled);
          this.cur._completeReject?.(cancelled);
        }
      } else if (m.t === 'text') {
        this.o.onText?.(String(m.v));
      }
    } else if (this.incoming) {
      const f = this.incoming;
      f.got += e.data.byteLength;
      const buf = e.data;
      f.q = f.q.then(async () => {
        if (f.dead) return;
        try {
          if (f.verifyChunk) {
            // Parçalar 4 MB'lık blokta toplanır; blok dolunca özet ve diske yazma birlikte yapılır
            // (64 KB'lık yüzlerce küçük yazma yerine tek büyük yazma).
            let pos = 0;
            while (pos < buf.byteLength) {
              const take = Math.min(f.verifyChunk - f.verifyUsed, buf.byteLength - pos);
              f.verifyBuffer.set(new Uint8Array(buf, pos, take), f.verifyUsed);
              f.verifyUsed += take;
              pos += take;
              if (f.verifyUsed === f.verifyChunk) await flushVerifyBlock(f);
            }
          } else {
            await f.sink.write(buf); // doğrulaması olmayan eski gönderici
          }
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

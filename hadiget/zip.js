// Sıkıştırmasız ZIP64 üretir. Dosya içerikleri Blob parçaları olarak tutulur;
// CRC32 hesabı 1 MB bloklarla yapılır ve dosyanın tamamı belleğe alınmaz.
// ZIP64, 4 GB üzerindeki dosya/bütün arşiv ve 65.535 üzerindeki kayıt sayısını destekler.

const U32_MAX = 0xffffffff;
const U16_MAX = 0xffff;
const TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32Update(crc, bytes) {
  let c = crc;
  for (let i = 0; i < bytes.length; i++) c = TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return c >>> 0;
}

async function crcOf(file, onBytes) {
  let c = 0xffffffff;
  for (let off = 0; off < file.size; off += 1 << 20) {
    const buf = new Uint8Array(await file.slice(off, off + (1 << 20)).arrayBuffer());
    c = crc32Update(c, buf);
    onBytes?.(buf.length);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function dosTime(ms) {
  const d = new Date(ms || Date.now());
  const y = Math.max(1980, d.getFullYear());
  return [
    (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1),
    ((y - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(),
  ];
}

function u64(view, offset, value) {
  view.setBigUint64(offset, BigInt(value), true);
}

// entries: [{ name, file }] → Blob (application/zip), ZIP64 biçiminde.
export async function makeZip(entries, onProgress) {
  if (entries.length > U32_MAX) throw new Error('too-big');
  const enc = new TextEncoder();
  const seen = new Map();
  const parts = [];
  const central = [];
  let offset = 0n;
  let done = 0;
  const total = entries.reduce((a, e) => a + e.file.size, 0);

  for (const e of entries) {
    let name = String(e.name).replace(/\\/g, '/').replace(/^\/+/, '');
    const n = seen.get(name) || 0;
    seen.set(name, n + 1);
    if (n) name = name.replace(/(\.[^./]+)?$/, ` (${n})$1`);
    const nb = enc.encode(name);
    if (nb.length > U16_MAX) throw new Error('name-too-long');
    const size = BigInt(e.file.size);
    const crc = await crcOf(e.file, (len) => onProgress?.((done += len) / (total || 1)));
    const [time, date] = dosTime(e.file.lastModified);

    // Yerel başlık: ZIP64 extra field içinde 64 bit boyutlar.
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true);
    lh.setUint16(4, 45, true);
    lh.setUint16(6, 0x0800, true);
    lh.setUint16(8, 0, true);
    lh.setUint16(10, time, true);
    lh.setUint16(12, date, true);
    lh.setUint32(14, crc, true);
    lh.setUint32(18, U32_MAX, true);
    lh.setUint32(22, U32_MAX, true);
    lh.setUint16(26, nb.length, true);
    lh.setUint16(28, 20, true);
    const lex = new DataView(new ArrayBuffer(20));
    lex.setUint16(0, 0x0001, true);
    lex.setUint16(2, 16, true);
    u64(lex, 4, size);
    u64(lex, 12, size);
    parts.push(lh.buffer, nb, lex.buffer, e.file);

    // Merkezi dizin: boyutlar ve ofset ZIP64 extra field'da.
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true);
    ch.setUint16(4, 45, true);
    ch.setUint16(6, 45, true);
    ch.setUint16(8, 0x0800, true);
    ch.setUint16(10, 0, true);
    ch.setUint16(12, time, true);
    ch.setUint16(14, date, true);
    ch.setUint32(16, crc, true);
    ch.setUint32(20, U32_MAX, true);
    ch.setUint32(24, U32_MAX, true);
    ch.setUint16(28, nb.length, true);
    ch.setUint16(30, 28, true);
    ch.setUint16(32, 0, true);
    ch.setUint16(34, 0, true);
    ch.setUint16(36, 0, true);
    ch.setUint32(38, 0, true);
    ch.setUint32(42, U32_MAX, true);
    const cex = new DataView(new ArrayBuffer(28));
    cex.setUint16(0, 0x0001, true);
    cex.setUint16(2, 24, true);
    u64(cex, 4, size);
    u64(cex, 12, size);
    u64(cex, 20, offset);
    central.push(ch.buffer, nb, cex.buffer);
    offset += 30n + BigInt(nb.length) + 20n + size;
  }

  const centralSize = central.reduce((a, b) => a + BigInt(b.byteLength ?? b.length), 0n);
  const centralOffset = offset;
  const zip64End = new DataView(new ArrayBuffer(56));
  zip64End.setUint32(0, 0x06064b50, true);
  u64(zip64End, 4, 44n);
  zip64End.setUint16(12, 45, true);
  zip64End.setUint16(14, 45, true);
  u64(zip64End, 24, BigInt(entries.length));
  u64(zip64End, 32, BigInt(entries.length));
  u64(zip64End, 40, centralSize);
  u64(zip64End, 48, centralOffset);

  const locator = new DataView(new ArrayBuffer(20));
  locator.setUint32(0, 0x07064b50, true);
  locator.setUint32(4, 0, true);
  u64(locator, 8, centralOffset + centralSize);
  locator.setUint32(16, 1, true);

  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, U16_MAX, true);
  end.setUint16(10, U16_MAX, true);
  end.setUint32(12, U32_MAX, true);
  end.setUint32(16, U32_MAX, true);
  return new Blob([...parts, ...central, zip64End.buffer, locator.buffer, end.buffer], { type: 'application/zip' });
}

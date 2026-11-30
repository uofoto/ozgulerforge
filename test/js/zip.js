// Sıkıştırmasız (store) ZIP yazıcı. Kayıpsız dosyalar zaten sıkıştırılmış olduğundan yeterlidir.
const TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
function crcUpdate(c, u8) {
  for (let i = 0; i < u8.length; i++) c = TABLE[(c ^ u8[i]) & 0xFF] ^ (c >>> 8);
  return c;
}
export function crc32(u8) { return (crcUpdate(0xFFFFFFFF, u8) ^ 0xFFFFFFFF) >>> 0; }

// Blob'un CRC'si parça parça hesaplanır; aynı anda bellekte yalnızca bir parça (CHUNK) bulunur.
const CHUNK = 4 * 1048576;
async function blobCrc(blob) {
  let c = 0xFFFFFFFF;
  for (let o = 0; o < blob.size; o += CHUNK) c = crcUpdate(c, new Uint8Array(await blob.slice(o, o + CHUNK).arrayBuffer()));
  return (c ^ 0xFFFFFFFF) >>> 0;
}
const enc = new TextEncoder();

// entries: [{ name, data: Uint8Array | Blob }]
// Blob girdileri belleğe topluca okunmaz: CRC parça parça hesaplanır ve Blob'un kendisi arşive eklenir
// (tarayıcı veriyi kendi deposunda tutar). Tepe bellek: arşiv boyutu değil, tek parça (4 MB) kadardır.
export async function makeZip(entries) {
  // ZIP64 yazılmıyor; sınırlar aşılırsa sessizce bozuk arşiv üretmek yerine açık hata ver.
  if (entries.length > 0xFFFF) throw new Error('ZIP en fazla 65535 dosya içerebilir.');
  const parts = [], central = [];
  let offset = 0;
  const now = new Date();
  const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  for (const e of entries) {
    const data = e.data;
    const size = data instanceof Blob ? data.size : data.length;
    const name = enc.encode(e.name);
    if (offset + 30 + name.length + size > 0xFFFFFFFF) throw new Error('ZIP 4 GB sınırını aşıyor.');
    const crc = data instanceof Blob ? await blobCrc(data) : crc32(data);
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true);
    lh.setUint16(8, 0, true); lh.setUint16(10, dosTime, true); lh.setUint16(12, dosDate, true);
    lh.setUint32(14, crc, true); lh.setUint32(18, size, true); lh.setUint32(22, size, true);
    lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
    parts.push(lh.buffer, name, data);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true);
    ch.setUint16(10, 0, true); ch.setUint16(12, dosTime, true); ch.setUint16(14, dosDate, true);
    ch.setUint32(16, crc, true); ch.setUint32(20, size, true); ch.setUint32(24, size, true);
    ch.setUint16(28, name.length, true); ch.setUint32(42, offset, true);
    central.push(ch.buffer, name);
    offset += 30 + name.length + size;
  }
  const cdSize = central.reduce((s, p) => s + (p.byteLength ?? p.length), 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, entries.length, true); end.setUint16(10, entries.length, true);
  end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, end.buffer], { type: 'application/zip' });
}

// Çok büyük toplu çıktılar tek arşive sığmaz (ZIP64 yok, 4 GB sınırı). Girdileri, her biri en çok `limit` bayt olan
// bağımsız ciltlere böler. Tek başına sınırı aşan dosya kendi cildinde kalır. Sıra korunur.
export function splitEntries(entries, limit) {
  const sizeOf = e => (e.data instanceof Blob ? e.data.size : e.data.length) + 100 + enc.encode(e.name).length * 2;
  const vols = []; let cur = [], used = 0;
  for (const e of entries) {
    const n = sizeOf(e);
    if (cur.length && used + n > limit) { vols.push(cur); cur = []; used = 0; }
    cur.push(e); used += n;
  }
  if (cur.length) vols.push(cur);
  return vols;
}

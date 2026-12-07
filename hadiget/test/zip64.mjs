import assert from 'node:assert/strict';
import { makeZip } from '../zip.js';

const file = new File([new TextEncoder().encode('ZIP64 denemesi')], 'örnek.txt', { type: 'text/plain', lastModified: 1700000000000 });
const blob = await makeZip([{ name: 'klasör/örnek.txt', file }]);
const bytes = new Uint8Array(await blob.arrayBuffer());
const view = new DataView(bytes.buffer);
const sigs = [];
for (let i = 0; i <= bytes.length - 4; i++) sigs.push(view.getUint32(i, true));
assert.ok(sigs.includes(0x04034b50), 'yerel dosya başlığı var');
assert.ok(sigs.includes(0x02014b50), 'merkezi dizin kaydı var');
assert.ok(sigs.includes(0x06064b50), 'ZIP64 bitiş kaydı var');
assert.ok(sigs.includes(0x07064b50), 'ZIP64 konumlandırıcısı var');
assert.ok(sigs.includes(0x06054b50), 'klasik EOCD uyumluluk kaydı var');
const local = sigs.indexOf(0x04034b50) * 4;
assert.equal(view.getUint16(local + 4, true), 45, 'ZIP64 minimum sürüm alanı doğru');
assert.equal(view.getUint32(local + 18, true), 0xffffffff, 'yerel boyut alanı ZIP64 işaretçisi');
console.log('ZIP64 başlık ve bitiş kayıtları testi geçti');

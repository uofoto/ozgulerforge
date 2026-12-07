// WebRTC veri kanalı olmadan protokol seviyesinde ACK ve bütünlük testleri.
import assert from 'node:assert/strict';
import { Peer } from '../peer.js';

class FakeRTCPeerConnection {
  connectionState = 'connected';
  close() { this.connectionState = 'closed'; }
}
globalThis.RTCPeerConnection = FakeRTCPeerConnection;

class FakeDataChannel {
  readyState = 'open';
  bufferedAmount = 0;
  bufferedAmountLowThreshold = 0;
  onmessage = null;
  onbufferedamountlow = null;
  mutateNextBinary = false;
  send(data) {
    let copy;
    if (typeof data === 'string') copy = data;
    else {
      const bytes = data instanceof ArrayBuffer
        ? new Uint8Array(data.slice(0))
        : new Uint8Array(data.buffer, data.byteOffset, data.byteLength).slice();
      if (this.mutateNextBinary && bytes.length) { bytes[0] ^= 0xff; this.mutateNextBinary = false; }
      copy = bytes.buffer;
    }
    queueMicrotask(() => this.other?.onmessage?.({ data: copy }));
  }
  close() { this.readyState = 'closed'; }
}

const aToB = new FakeDataChannel();
const bToA = new FakeDataChannel();
aToB.other = bToA;
bToA.other = aToB;
const received = [];
const errors = [];
const sender = new Peer();
const receiver = new Peer({
  onFile: (f, blob) => received.push({ name: f.name, blob }),
  onError: (_f, error) => errors.push(error),
});
sender._setup(aToB);
receiver._setup(bToA);

const payload = new TextEncoder().encode('hadiGET ACK doğrulama testi '.repeat(3000));
const file = new File([payload], 'ack-test.txt', { type: 'text/plain' });
await sender.sendFile(file).done;
await new Promise((resolve) => setTimeout(resolve, 25));
assert.equal(received.length, 1, 'alıcı doğrulanan dosyayı oluşturur');
assert.equal(await received[0].blob.text(), new TextDecoder().decode(payload), 'alınan dosya bayt bayt aynı');

// Aktarım sırasında tek bayt değiştirilirse alıcı bütünlük hatasıyla NACK yollar;
// gönderici ACK beklemesinde başarılı sayılmaz.
aToB.mutateNextBinary = true;
const corrupted = new File([payload], 'corrupt-test.txt', { type: 'text/plain' });
await assert.rejects(sender.sendFile(corrupted).done, /bütünlük|integrity/i);
await new Promise((resolve) => setTimeout(resolve, 25));
assert.equal(received.length, 1, 'bozuk dosya alıcıya teslim edilmez');
assert.ok(errors.some((e) => /bütünlük|integrity/i.test(e.message)), 'alıcı bütünlük hatasını bildirir');

sender.close();
receiver.close();
console.log('Peer protokolü: ACK ve SHA-256 sınamaları geçti');

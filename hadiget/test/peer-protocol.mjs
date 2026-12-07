// WebRTC veri kanalı olmadan protokol seviyesinde ACK ve bütünlük testleri.
import assert from 'node:assert/strict';
import { Peer, getDataChunkSize } from '../peer.js';

assert.equal(getDataChunkSize(65536), 65536, '64 KB SCTP mesaj sınırı kullanılır');
assert.equal(getDataChunkSize(Infinity), 65536, 'sınırsız SCTP mesaj boyutu 64 KB ile sınırlandırılır');
assert.equal(getDataChunkSize(32768), 32768, 'karşı tarafın daha düşük sınırı korunur');
assert.equal(getDataChunkSize(16384), 16384, '16 KB eski sınır desteklenir');
assert.equal(getDataChunkSize(undefined), 16384, 'SCTP bilgisi yoksa güvenli geri dönüş kullanılır');
assert.equal(getDataChunkSize(0), 16384, 'geçersiz SCTP sınırı güvenli geri dönüş kullanır');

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
  binarySizes = [];
  send(data) {
    let copy;
    if (typeof data === 'string') copy = data;
    else {
      const bytes = data instanceof ArrayBuffer
        ? new Uint8Array(data.slice(0))
        : new Uint8Array(data.buffer, data.byteOffset, data.byteLength).slice();
      this.binarySizes.push(bytes.length);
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
sender.pc.sctp = { maxMessageSize: 65536 };

const payload = new TextEncoder().encode('hadiGET ACK doğrulama testi '.repeat(3000));
const file = new File([payload], 'ack-test.txt', { type: 'text/plain' });
await sender.sendFile(file).done;
await new Promise((resolve) => setTimeout(resolve, 25));
assert.equal(received.length, 1, 'alıcı doğrulanan dosyayı oluşturur');
assert.equal(await received[0].blob.text(), new TextDecoder().decode(payload), 'alınan dosya bayt bayt aynı');
assert.ok(aToB.binarySizes.some((n) => n === 65536), 'uygun SCTP sınırında 64 KB veri parçası gönderilir');

// Aktarım sırasında tek bayt değiştirilirse alıcı bütünlük hatasıyla NACK yollar;
// gönderici ACK beklemesinde başarılı sayılmaz.
aToB.mutateNextBinary = true;
const corrupted = new File([payload], 'corrupt-test.txt', { type: 'text/plain' });
await assert.rejects(sender.sendFile(corrupted).done, /bütünlük|integrity/i);
await new Promise((resolve) => setTimeout(resolve, 25));
assert.equal(received.length, 1, 'bozuk dosya alıcıya teslim edilmez');
assert.ok(errors.some((e) => /bütünlük|integrity/i.test(e.message)), 'alıcı bütünlük hatasını bildirir');

// Alıcı meta mesajı gelir gelmez iptal ederse gönderici bunu karşı taraf iptali
// olarak tanımalı; aktarım başarılı görünmemeli.
const cToR = new FakeDataChannel();
const rToC = new FakeDataChannel();
cToR.other = rToC;
rToC.other = cToR;
const cancelSender = new Peer();
let cancelReceiver;
cancelReceiver = new Peer({ onIncoming: (f) => cancelReceiver.cancelIncoming(f) });
cancelSender._setup(cToR);
cancelReceiver._setup(rToC);
cancelSender.pc.sctp = { maxMessageSize: 65536 };
const cancelledTransfer = cancelSender.sendFile(new File([payload], 'receiver-cancel.txt'));
await assert.rejects(cancelledTransfer.done, (error) => error.cancelled === true && error.byPeer === true);
await new Promise((resolve) => setTimeout(resolve, 10));
assert.equal(cancelReceiver.incoming, null, 'alıcı iptalinde geçici aktarım kapatılır');
cancelSender.close();
cancelReceiver.close();

sender.close();
receiver.close();
console.log('Peer protokolü: ACK ve SHA-256 sınamaları geçti');

import { Peer, cleanInbox } from './peer.js';
import { qrSvg } from './qr.js';
import { startScan, scanAvailable } from './scan.js';
import { parseCode } from './signal.js';
import { Discovery } from './discover.js';
import { makeZip } from './zip.js';
import { openEditor } from './editor.js';
import { t, setLang, applyI18n } from './i18n.js';

const $ = (s) => document.querySelector(s);
const VIEWS = ['home', 'ask', 'wait', 'host', 'join', 'live'];
const BASE_TITLE = document.title;

let peer = null;
let stopScan = null;
let wakeLock = null;
let wakeLockPending = false;
let disc = null; // yakındaki cihazları bulan bağlantı (yalnızca ana ekranda açık)
let roomCode = null; // 6 haneli oda kodu (yoksa aynı ağdakiler görünür)
let outgoing = null; // cevap beklediğimiz cihaz {id, name}
let incomingReq = null; // onay bekleyen istek {from, name, code, pid}
let peerName = null; // bağlandığımız cihazın adı (biliniyorsa)
let peerPid = null; // karşı cihazın kalıcı kimliği (güvenilen cihaz için)
let peerDeviceId = null; // keşif sunucusundaki karşı cihaz kimliği
let reconnecting = false;
let reconnectDeadline = 0;
let reconnectTimer = null;
let reconnectDeadlineTimer = null;
let reconnectAttemptTimer = null;
let reconnectAttempt = 0;
let reconnectPeer = null;
let waitTimer = null;
let pendingShare = null; // paylaşım menüsünden gelen, gönderilmeyi bekleyen öğeler {files, text}
let pendingFiles = []; // bağlantı koparsa yeniden eşleşme için bellekte korunan dosyalar
const pendingFileSet = new Set();
const transferIds = new WeakMap();
function transferIdFor(file) {
  let id = transferIds.get(file);
  if (!id) { id = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`; transferIds.set(file, id); }
  return id;
}

// --- ayarlar (yalnızca bu cihazda, localStorage) ------------------------

function load(key, def) {
  try {
    const v = localStorage.getItem(key);
    return v === null ? def : JSON.parse(v);
  } catch {
    return def;
  }
}
function save(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {}
}

const settings = Object.assign(
  { lang: 'auto', name: '', noStun: false, sound: true, notif: false, auto: false, zip: false, askSave: true, bg: true },
  load('hg.settings', {})
);
const trusted = load('hg.trusted', {}); // { pid: ad }
// Kaydetme konumu seçimi yalnızca masaüstü Chrome/Edge'de vardır (File System Access API).
// Android Chrome, Safari ve Firefox'ta yoktur; orada eski "indir" davranışı sürer.
const canPickSave = typeof window.showSaveFilePicker === 'function';
const canPickDir = typeof window.showDirectoryPicker === 'function';
const askWhere = () => settings.askSave !== false && canPickSave;
const persist = () => save('hg.settings', settings);

// Bu cihaza özgü, kalıcı kimlik: "güvenilen cihaz" eşleşmesi için.
const myPid = (() => {
  let p = load('hg.pid', null);
  if (!p) {
    const a = new Uint8Array(12);
    crypto.getRandomValues(a);
    p = [...a].map((b) => b.toString(16).padStart(2, '0')).join('');
    save('hg.pid', p);
  }
  return p;
})();

setLang(settings.lang);

// --- küçük yardımcılar ---------------------------------------------------

function show(name) {
  stopCamera();
  VIEWS.forEach((v) => ($('#v-' + v).hidden = v !== name));
  if (['home', 'ask', 'wait'].includes(name)) startDisc();
  else stopDisc();
  clearError();
  window.scrollTo(0, 0);
  // Ekran kilidi: ihtiyaç varsa al, yoksa bırak (yeniden bağlanma bitince de bırakılır).
  if (wantAwake()) keepAwake();
  else releaseAwake();
}

function showError(msg) {
  const el = $('#error');
  el.textContent = msg;
  el.hidden = false;
}
function clearError() {
  $('#error').hidden = true;
}

function stopCamera() {
  if (stopScan) {
    stopScan();
    stopScan = null;
  }
}

function fmtBytes(n) {
  if (n < 1024) return n + ' B';
  const u = ['KB', 'MB', 'GB', 'TB'];
  let i = -1;
  do {
    n /= 1024;
    i++;
  } while (n >= 1024 && i < u.length - 1);
  return n.toFixed(n < 10 ? 1 : 0) + ' ' + u[i];
}

function fmtEta(sec) {
  if (!isFinite(sec) || sec < 0) return '';
  if (sec < 60) return t('tr.sec', { n: Math.max(1, Math.round(sec)) });
  if (sec < 3600) return t('tr.min', { n: Math.round(sec / 60) });
  return t('tr.hour', { n: (sec / 3600).toFixed(1) });
}

function safeName(name) {
  return name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_') || t('tr.fileDefault');
}

async function copy(text, btn) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
  const old = btn.textContent;
  btn.textContent = t('tr.copied');
  setTimeout(() => (btn.textContent = old), 1500);
}

function isLocalHost() {
  return ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) || location.protocol === 'file:';
}

// QR içine, telefonun kamera uygulamasının açabileceği tam adres konur.
// Yerel geliştirme adresi başka cihazdan açılamayacağı için o durumda çıplak kod konur.
function qrPayload(code) {
  if (code.startsWith('o.') && !isLocalHost()) return location.href.split('#')[0] + '#' + code;
  return code;
}

function makePeer() {
  return new Peer({
    stun: !settings.noStun || !!roomCode, // varsayılan açık: .local (mDNS) adresleri çözülemese de genel yoldan bağlanır
    onOpen: goLive,
    onClose: onLost,
    onIncoming: onIncoming,
    onProgress: onProgress,
    onFile: onFile,
    onError: onTransferError,
    onCancelled: onCancelledByPeer,
    onText: onText,
  });
}

function dropPeer(graceful = false) {
  const p = peer;
  if (graceful) {
    p?.bye?.(); // karşı tarafa "ayrıldım" de, mesajın gitmesi için kısa süre sonra kapat
    setTimeout(() => p?.close(), 300);
  } else {
    p?.close();
  }
  peer = null;
  outgoing = null;
  peerName = null;
  peerPid = null;
  clearTimeout(waitTimer);
}

// --- ayarlar ekranı ------------------------------------------------------

function bindCheck(id, key, after) {
  const el = $(id);
  el.checked = !!settings[key];
  el.onchange = () => {
    settings[key] = el.checked;
    persist();
    after?.(el);
  };
}

bindCheck('#opt-stun', 'noStun');
bindCheck('#opt-sound', 'sound');
bindCheck('#opt-bg', 'bg', () => syncBg());
bindCheck('#opt-zip', 'zip');
if (canPickSave) $('#opt-asksave-row').hidden = false;
bindCheck('#opt-asksave', 'askSave');
bindCheck('#opt-auto', 'auto');
bindCheck('#opt-notif', 'notif', async (el) => {
  if (!el.checked) return;
  let perm = typeof Notification !== 'undefined' ? Notification.permission : 'denied';
  if (perm === 'default') perm = await Notification.requestPermission();
  if (perm !== 'granted') {
    el.checked = false;
    settings.notif = false;
    persist();
    showError(t('set.notifDenied'));
  }
});

$('#set-lang').value = settings.lang;
$('#set-lang').onchange = (e) => {
  settings.lang = e.target.value;
  persist();
  setLang(settings.lang);
  refreshDynamicText();
};

$('#set-name').value = settings.name;
$('#set-name').onchange = (e) => {
  settings.name = e.target.value.trim().slice(0, 30);
  e.target.value = settings.name;
  persist();
  if (!$('#v-home').hidden) restartDisc();
};

function renderTrusted() {
  const ul = $('#trusted-list');
  ul.innerHTML = '';
  const ids = Object.keys(trusted);
  if (!ids.length) {
    const li = document.createElement('li');
    li.className = 'hint';
    li.textContent = t('set.trustedNone');
    ul.append(li);
    return;
  }
  for (const pid of ids) {
    const li = document.createElement('li');
    const n = document.createElement('span');
    n.textContent = trusted[pid];
    const b = document.createElement('button');
    b.className = 'link';
    b.textContent = t('set.forget');
    b.onclick = () => {
      delete trusted[pid];
      save('hg.trusted', trusted);
      renderTrusted();
      updateTrustBtn();
    };
    li.append(n, b);
    ul.append(li);
  }
}

function refreshDynamicText() {
  updateSaveAll();
  updateNearby();
  renderTrusted();
  renderHistory();
  updateShareBanner();
  renderInstall();
  if (disc) $('#me-name').textContent = t('nearby.me', { name: disc.name }) + netTag;
  if (!$('#v-live').hidden) {
    $('#live-status').textContent = peerName ? t('live.connectedTo', { name: peerName }) : t('live.connected');
    updateTrustBtn();
  }
  if (roomCode) renderRoom();
}

// --- ana ekran -----------------------------------------------------------

$('#btn-host').onclick = startHost;
$('#btn-join').onclick = () => {
  show('join');
  resetJoin();
};
document.querySelectorAll('.back').forEach((b) => {
  b.onclick = () => {
    dropPeer();
    show('home');
  };
});

// --- yakındaki cihazlar --------------------------------------------------

let netTag = ''; // sunucunun bildirdiği ağ etiketi: aynı Wi-Fi'daki cihazlarda aynı olmalı

function startDisc() {
  if (disc) return;
  // Önceki bağlantıdan kalan listeyi gösterme (cihaz artık orada olmayabilir).
  peerCount = 0;
  $('#peer-list').innerHTML = '';
  disc = new Discovery(
    {
      onStatus: setNearbyStatus,
      onPeers: renderPeers,
      onSignal: onSignal,
      onGone: onGone,
      onHello: (m) => {
        netTag = m.net && /[?&]tani\b/.test(location.search) ? ` · ${t('nearby.net')} ${m.net}${m.fam ? ' IPv' + m.fam : ''}` : '';
        if (disc) $('#me-name').textContent = t('nearby.me', { name: disc.name }) + netTag;
      },
    },
    roomCode,
    settings.name || null
  );
  $('#me-name').textContent = t('nearby.me', { name: disc.name });
}

function stopDisc() {
  disc?.stop();
  disc = null;
  scanning = false;
  scanClear();
}

function restartDisc() {
  stopDisc();
  renderPeers([]);
  startDisc();
}

let discState = 'connecting';
let peerCount = 0;
let radarPeers = [];

function setNearbyStatus(st) {
  discState = st;
  if (st === 'online' && !peerCount && !scanning) scanNow();
  updateNearby();
}

// "Yakındaki cihazları tara": liste boşken kısa aralıklarla listeyi yeniden ister,
// gerekirse bağlantıyı tazeler (eskiden elle "yenile" demek gerekiyordu).
let scanning = false;
const scanTimers = [];

function scanClear() {
  scanTimers.splice(0).forEach(clearTimeout);
}

function scanNow() {
  scanClear();
  scanning = true;
  disc?.rescan();
  scanTimers.push(setTimeout(() => disc?.rescan(), 2500));
  scanTimers.push(setTimeout(() => { if (!peerCount) disc?.reconnect(); }, 5500));
  scanTimers.push(setTimeout(() => { scanning = false; updateNearby(); }, 9000));
  updateNearby();
}

$('#net-tip-go').onclick = () => {
  const d = $('#code-details');
  d.open = true;
  d.scrollIntoView({ behavior: 'smooth', block: 'center' });
  setTimeout(() => $('#code-input').focus({ preventScroll: true }), 350);
};

$('#scan-btn').onclick = () => {
  if (disc) scanNow();
  else startDisc();
};

document.addEventListener('visibilitychange', () => {
  if (!document.hidden && disc && !$('#v-home').hidden && !peerCount && !scanning) scanNow();
});

function updateRadarBlips(peers = []) {
  const layer = $('#radar-blips');
  if (!layer) return;
  const ns = 'http://www.w3.org/2000/svg';
  const spots = [
    { x:91, y:55, side:'right' },
    { x:239, y:119, side:'left' },
    { x:188, y:30, side:'right' },
    { x:116, y:139, side:'right' },
    { x:258, y:62, side:'left' },
    { x:160, y:25, side:'right' }
  ];
  layer.replaceChildren();
  for (let i = 0; i < Math.min(peers.length, spots.length); i++) {
    const p = peers[i];
    const { x, y, side } = spots[i];
    const label = String(p.name || 'Cihaz').trim();
    const shortName = label.length > 13 ? `${label.slice(0, 12)}…` : label;
    const width = Math.min(88, Math.max(34, shortName.length * 5.1 + 13));
    const gx = side === 'right' ? x + 7 : x - 7 - width;
    const gy = Math.max(5, Math.min(167, y - 9));
    const group = document.createElementNS(ns, 'g');
    group.setAttribute('class', 'radar-contact');
    group.setAttribute('role', 'button');
    group.setAttribute('tabindex', '0');
    group.setAttribute('aria-label', `${label} cihazına bağlantı daveti gönder`);
    group.setAttribute('focusable', 'true');
    group.appendChild(Object.assign(document.createElementNS(ns, 'title'), { textContent: `${label} — bağlan` }));

    const pill = document.createElementNS(ns, 'rect');
    pill.setAttribute('class', 'radar-contact-pill');
    pill.setAttribute('x', gx);
    pill.setAttribute('y', gy);
    pill.setAttribute('width', width);
    pill.setAttribute('height', 18);
    pill.setAttribute('rx', 7);

    const text = document.createElementNS(ns, 'text');
    text.setAttribute('class', 'radar-contact-text');
    text.setAttribute('x', gx + width / 2);
    text.setAttribute('y', gy + 11.8);
    text.setAttribute('text-anchor', 'middle');
    text.textContent = shortName;

    const dot = document.createElementNS(ns, 'circle');
    dot.setAttribute('class', 'radar-contact-dot');
    dot.setAttribute('cx', x);
    dot.setAttribute('cy', y);
    dot.setAttribute('r', '4.5');

    const invite = () => requestPeer(p);
    group.addEventListener('click', invite);
    group.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        invite();
      }
    });
    group.append(pill, text, dot);
    layer.append(group);
  }
}

function updateNearby() {
  const el = $('#nearby-status');
  if (discState === 'connecting') el.textContent = t('nearby.connecting');
  else if (discState === 'offline') el.textContent = t('nearby.offline');
  else if (peerCount) el.textContent = roomCode ? t('nearby.tapRoom', { code: roomCode }) : t('nearby.tap');
  else if (roomCode) el.textContent = t('nearby.inRoom', { code: roomCode });
  else el.textContent = t('nearby.empty');

  const row = $('#scan-row');
  const idle = !peerCount && discState !== 'offline';
  row.hidden = !idle;
  row.classList.toggle('busy', scanning);
  $('.nearby').classList.toggle('is-scanning', scanning);
  updateRadarBlips(radarPeers);
  $('#scan-text').textContent = scanning ? t('scan.running') : t('scan.none');
  $('#scan-btn').hidden = scanning;
  // Tarama bitti, kimse yok, kod odasında da değiliz: farklı ağ için kodu öner.
  // (Sunucuya ulaşılamıyorsa kod da çalışmaz; orada QR önerilir, ipucu gizli kalır.)
  $('#net-tip').hidden = !(discState === 'online' && !peerCount && !scanning && !roomCode);
}

function renderPeers(list) {
  radarPeers = Array.isArray(list) ? list : [];
  peerCount = radarPeers.length;
  if (peerCount) {
    scanning = false;
    scanClear();
  }
  const ul = $('#peer-list');
  ul.innerHTML = '';
  for (const p of list) {
    const li = document.createElement('li');
    const b = document.createElement('button');
    const n = document.createElement('span');
    n.className = 'pname';
    n.textContent = p.name;
    const g = document.createElement('span');
    g.className = 'go';
    g.textContent = t('nearby.go');
    b.append(n, g);
    b.onclick = () => requestPeer(p);
    li.append(b);
    ul.append(li);
  }
  updateNearby();
  // İstek gönderen cihaz listeden düştüyse onay ekranını kapat.
  if (incomingReq && !list.some((p) => p.id === incomingReq.from)) {
    incomingReq = null;
    show('home');
  }
}

// Biz bağlanmak istiyoruz: teklifi hazırla, karşıya ilet, onay bekle.
async function requestPeer(p) {
  dropPeer();
  incomingReq = null;
  outgoing = { id: p.id, name: p.name };
  peerDeviceId = p.id;
  peerName = p.name;
  show('wait');
  $('#wait-text').textContent = t('wait.preparing', { name: p.name });
  peer = makePeer();
  const mine = peer;
  try {
    const code = await mine.createOffer();
    if (peer !== mine) return; // bu arada vazgeçildi
    if (!disc?.send(p.id, { k: 'offer', code, pid: myPid })) throw new Error(t('err.server'));
    $('#wait-text').textContent = t('wait.accept', { name: p.name });
    clearTimeout(waitTimer);
    waitTimer = setTimeout(() => {
      if (peer === mine && outgoing) {
        const name = outgoing.name;
        cancelWait(true);
        showError(t('err.noAnswer', { name }));
      }
    }, 60000);
  } catch (e) {
    if (peer !== mine) return;
    cancelWait(false);
    showError(e.message || String(e));
  }
}

function cancelWait(notify) {
  if (notify && outgoing) disc?.send(outgoing.id, { k: 'cancel' });
  dropPeer();
  show('home');
}

$('#wait-cancel').onclick = () => cancelWait(true);

// Karşı taraftan gelen eşleşme iletileri.
async function onSignal(from, name, data) {
  const k = data && data.k;
  if (k === 'reconnect-offer') {
    if (!reconnecting || from !== peerDeviceId || Date.now() >= reconnectDeadline) return;
    const c = parseCode(data.code);
    if (!c || c.kind !== 'o') return;
    clearTimeout(reconnectAttemptTimer);
    reconnectAttemptTimer = null;
    try {
      reconnectPeer?.close();
      const mine = makePeer();
      reconnectPeer = mine;
      peer = mine;
      const answer = await mine.acceptOffer(c.code);
      if (!reconnecting || peer !== mine) return;
      if (!disc?.send(from, { k: 'reconnect-answer', code: answer, pid: myPid })) throw new Error(t('err.server'));
      peerPid = typeof data.pid === 'string' ? data.pid.slice(0, 32) : peerPid;
    } catch {
      if (reconnectPeer === peer) { peer?.close(); peer = null; reconnectPeer = null; }
    }
    return;
  } else if (k === 'reconnect-answer') {
    if (!reconnecting || from !== peerDeviceId || !reconnectPeer || peer !== reconnectPeer) return;
    const c = parseCode(data.code);
    if (!c || c.kind !== 'a') return;
    try {
      peerPid = typeof data.pid === 'string' ? data.pid.slice(0, 32) : peerPid;
      await reconnectPeer.acceptAnswer(c.code);
    } catch {
      reconnectPeer.close();
      if (peer === reconnectPeer) peer = null;
      reconnectPeer = null;
    }
    return;
  } else if (k === 'offer') {
    const c = parseCode(data.code);
    if (!c || c.kind !== 'o') return;
    const busy = peer || incomingReq || $('#v-home').hidden;
    if (busy) {
      disc?.send(from, { k: 'decline', why: 'busy' });
      return;
    }
    const pid = typeof data.pid === 'string' ? data.pid.slice(0, 32) : null;
    incomingReq = { from, name: String(name || t('dev.someone')), code: c.code, pid };
    if (settings.auto && pid && trusted[pid]) {
      notifyUser(t('notif.autoAccepted', { name: incomingReq.name }), '');
      acceptIncoming();
      return;
    }
    $('#ask-text').textContent = t('ask.text', { name: incomingReq.name });
    show('ask');
    if (settings.sound) {
      navigator.vibrate?.(90);
      playInviteChime();
    }
    if (document.hidden) notifyUser(t('ask.title'), incomingReq.name, false);
  } else if (k === 'answer') {
    if (!outgoing || outgoing.id !== from || !peer) return;
    const c = parseCode(data.code);
    if (!c || c.kind !== 'a') return;
    peerPid = typeof data.pid === 'string' ? data.pid.slice(0, 32) : null;
    clearTimeout(waitTimer);
    $('#wait-text').textContent = t('wait.connecting');
    try {
      await peer.acceptAnswer(c.code);
      armTimeout();
    } catch (e) {
      cancelWait(false);
      showError(e.message || String(e));
    }
  } else if (k === 'decline') {
    if (!outgoing || outgoing.id !== from) return;
    const n = outgoing.name;
    cancelWait(false);
    showError(data.why === 'busy' ? t('err.busy', { name: n }) : t('err.declined', { name: n }));
  } else if (k === 'cancel') {
    if (incomingReq && incomingReq.from === from) {
      incomingReq = null;
      show('home');
    }
  }
}

// Gönderdiğimiz ileti hedefe ulaşmadı: karşı cihaz ayrılmış.
function onGone(id) {
  if (outgoing && outgoing.id === id) {
    const n = outgoing.name;
    cancelWait(false);
    showError(t('err.gone', { name: n }));
  }
}

$('#ask-no').onclick = () => {
  if (incomingReq) disc?.send(incomingReq.from, { k: 'decline' });
  incomingReq = null;
  show('home');
};

$('#ask-yes').onclick = () => acceptIncoming();

async function acceptIncoming() {
  const r = incomingReq;
  if (!r) return;
  incomingReq = null;
  dropPeer();
  peerName = r.name;
  peerPid = r.pid;
  peerDeviceId = r.from;
  show('wait');
  $('#wait-text').textContent = t('wait.connecting');
  peer = makePeer();
  const mine = peer;
  try {
    const answer = await mine.acceptOffer(r.code);
    if (peer !== mine) return;
    if (!disc?.send(r.from, { k: 'answer', code: answer, pid: myPid })) throw new Error(t('err.server'));
    armTimeout();
  } catch (e) {
    if (peer !== mine) return;
    dropPeer();
    show('home');
    showError(e.message || String(e));
  }
}

// Kodla bağlan: aynı 6 haneli kodu giren cihazlar aynı odaya düşer.
function renderRoom() {
  $('#code-room').hidden = false;
  $('#code-room').innerHTML = '';
  const label = document.createElement('span');
  label.textContent = t('code.yours');
  const big = document.createElement('span');
  big.className = 'bigcode';
  big.textContent = roomCode;
  $('#code-room').append(label, big);
  $('#code-leave').hidden = false;
}

function joinRoom(code) {
  roomCode = code;
  $('#code-input').value = code;
  renderRoom();
  restartDisc();
}

$('#code-new').onclick = () => {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  joinRoom(String(100000 + (a[0] % 900000)));
};

$('#code-go').onclick = () => {
  const v = $('#code-input').value.replace(/\D/g, '');
  if (v.length !== 6) return showError(t('code.six'));
  clearError();
  joinRoom(v);
};

$('#code-leave').onclick = () => {
  roomCode = null;
  $('#code-room').hidden = true;
  $('#code-leave').hidden = true;
  $('#code-input').value = '';
  restartDisc();
};

// --- başlatan cihaz ------------------------------------------------------

async function startHost() {
  peerDeviceId = null;
  peerPid = null;
  dropPeer();
  show('host');
  $('#host-qr').innerHTML = '';
  $('#host-code').value = '';
  $('#host-answer').value = '';
  $('#host-status').textContent = t('host.preparing');
  peer = makePeer();
  try {
    const code = await peer.createOffer();
    $('#host-code').value = code;
    $('#host-qr').innerHTML = qrSvg(qrPayload(code));
    $('#host-status').textContent = t('host.ready');
  } catch (e) {
    showError(e.message || String(e));
  }
}

$('#host-copy').onclick = (e) => copy($('#host-code').value, e.target);

$('#host-scan').onclick = async () => {
  clearError();
  stopCamera();
  try {
    stopScan = await startScan($('#host-video'), (text) => {
      const c = parseCode(text);
      if (c && c.kind === 'a') {
        $('#host-answer').value = c.code;
        finishHost();
        return true;
      }
      return false;
    });
  } catch (e) {
    cameraError(e);
  }
};

$('#host-connect').onclick = finishHost;

async function finishHost() {
  clearError();
  const c = parseCode($('#host-answer').value);
  if (!c) return showError(t('err.answerInvalid'));
  if (c.kind !== 'a') return showError(t('err.notAnswer'));
  try {
    $('#host-status').textContent = t('wait.connecting');
    await peer.acceptAnswer(c.code);
    armTimeout();
  } catch (e) {
    showError(e.message || String(e));
  }
}

// Bağlantı kurulamazsa kullanıcıyı sonsuza dek bekletme.
let connTimer = null;
function armTimeout() {
  clearTimeout(connTimer);
  const p = peer;
  connTimer = setTimeout(() => {
    if (peer === p && $('#v-live').hidden) {
      if (!$('#v-wait').hidden) {
        dropPeer();
        show('home');
      }
      showError(t('err.timeout'));
    }
  }, 20000);
}

// --- katılan cihaz -------------------------------------------------------

function resetJoin() {
  $('#join-step1').hidden = false;
  $('#join-step2').hidden = true;
  $('#join-offer').value = '';
  $('#join-qr').innerHTML = '';
  $('#join-code').value = '';
}

$('#join-scan').onclick = async () => {
  clearError();
  stopCamera();
  try {
    stopScan = await startScan($('#join-video'), (text) => {
      const c = parseCode(text);
      if (c && c.kind === 'o') {
        $('#join-offer').value = c.code;
        doJoin(c.code);
        return true;
      }
      return false;
    });
  } catch (e) {
    cameraError(e);
  }
};

$('#join-go').onclick = () => {
  const c = parseCode($('#join-offer').value);
  if (!c) return showError(t('err.offerInvalid'));
  if (c.kind !== 'o') return showError(t('err.notOffer'));
  doJoin(c.code);
};

$('#join-copy').onclick = (e) => copy($('#join-code').value, e.target);

async function doJoin(offerCode) {
  peerDeviceId = null;
  peerPid = null;
  clearError();
  stopCamera();
  dropPeer();
  $('#join-step1').hidden = true;
  $('#join-step2').hidden = false;
  $('#join-qr').innerHTML = '';
  $('#join-status').textContent = t('join.preparing');
  peer = makePeer();
  try {
    const answer = await peer.acceptOffer(offerCode);
    $('#join-code').value = answer;
    $('#join-qr').innerHTML = qrSvg(qrPayload(answer));
    $('#join-status').textContent = t('join.ready');
    armTimeout();
  } catch (e) {
    $('#join-step1').hidden = false;
    $('#join-step2').hidden = true;
    showError(e.message || String(e));
  }
}

function cameraError(e) {
  if (e && e.message === 'unsupported') {
    showError(t('err.camUnsupported'));
  } else if (e && e.name === 'NotAllowedError') {
    showError(t('err.camDenied'));
  } else {
    showError(t('err.cam'));
  }
}

// Kamera ya da QR okuma yoksa düğmeyi gizle, yapıştırma yolu kalsın.
scanAvailable().then((ok) => {
  if (!ok) {
    $('#host-scan').hidden = true;
    $('#join-scan').hidden = true;
  }
});

// Telefonun kamerasından adresle açıldıysa doğrudan katıl.
(function autoJoin() {
  const c = parseCode(location.hash);
  if (!c) return;
  history.replaceState(null, '', location.pathname + location.search);
  if (c.kind !== 'o') {
    showError(t('err.answerHash'));
    return;
  }
  show('join');
  $('#join-offer').value = c.code;
  doJoin(c.code);
})();

if (!$('#v-home').hidden) startDisc();


// --- bildirim, ses, titreşim --------------------------------------------

let unread = 0;
let audioCtx = null;

function playInviteChime() {
  try {
    audioCtx ??= new AudioContext();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const now = audioCtx.currentTime;
    // Kısa, yumuşak iki notalı bildirim; keskin alarm sesi oluşturmaz.
    [[660, 0], [880, 0.14]].forEach(([frequency, offset]) => {
      const oscillator = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(frequency, now + offset);
      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.045, now + offset + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.28);
      oscillator.connect(gain);
      gain.connect(audioCtx.destination);
      oscillator.start(now + offset);
      oscillator.stop(now + offset + 0.30);
    });
  } catch {}
}

function beep() {
  try {
    audioCtx ??= new AudioContext();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.frequency.value = 880;
    g.gain.value = 0.07;
    o.connect(g);
    g.connect(audioCtx.destination);
    o.start();
    o.stop(audioCtx.currentTime + 0.12);
  } catch {}
}

function notifyUser(title, body, playAlert = true) {
  if (settings.sound && playAlert) {
    navigator.vibrate?.(120);
    beep();
  }
  if (document.hidden) {
    unread++;
    document.title = `(${unread}) ${BASE_TITLE}`;
    if (settings.notif && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try {
        new Notification(title, { body, icon: 'icons/icon-192.png', tag: 'hadiget' });
      } catch {}
    }
  }
}

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    unread = 0;
    document.title = BASE_TITLE;
    // iOS/Android ekran seçicisi veya başka uygulamadan dönüşte Wake Lock'u yenile.
    keepAwake();
    peer?.checkNow?.(); // arka plandayken kopan bağlantıyı hemen yenile
  }
});

// Aktarım sürerken sekme kapatılır/yenilenirse tarayıcı onay ister.
window.addEventListener('beforeunload', (e) => {
  if (![...items].some((i) => i.cancelBtn)) return;
  e.preventDefault();
  e.returnValue = '';
});

// --- bu oturumun geçmişi (yalnızca bellekte) -----------------------------

const history_ = [];

function record(dir, name, size) {
  history_.unshift({ dir, name, size, ts: new Date(), who: peerName || '' });
  if (history_.length > 100) history_.pop();
  renderHistory();
}

function renderHistory() {
  const ul = $('#hist-list');
  ul.innerHTML = '';
  $('#hist-clear').hidden = !history_.length;
  if (!history_.length) {
    const li = document.createElement('li');
    li.className = 'hint';
    li.textContent = t('hist.empty');
    ul.append(li);
    return;
  }
  for (const h of history_) {
    const li = document.createElement('li');
    const hh = h.ts.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    li.textContent = `${hh} · ${t(h.dir === 'sent' ? 'hist.sent' : 'hist.recv')} · ${h.name} (${fmtBytes(h.size)})${h.who ? ' · ' + h.who : ''}`;
    ul.append(li);
  }
}

$('#hist-clear').onclick = () => {
  history_.length = 0;
  renderHistory();
};

// --- paylaşım menüsünden gelenler (Web Share Target) ---------------------

function updateShareBanner() {
  const n = pendingShare ? pendingShare.files.length + (pendingShare.text ? 1 : 0) : 0;
  $('#share-banner').hidden = !n;
  if (n) $('#share-text').textContent = t('share.banner', { n });
}

$('#share-drop').onclick = () => {
  pendingShare = null;
  updateShareBanner();
};

async function loadShare() {
  if (!('caches' in window)) return;
  try {
    const c = await caches.open('hadiget-share');
    const reqs = await c.keys();
    const files = [];
    let text = '';
    for (const r of reqs) {
      const res = await c.match(r);
      if (new URL(r.url).pathname.endsWith('/text')) {
        text = await res.text();
      } else {
        const blob = await res.blob();
        const name = decodeURIComponent(res.headers.get('X-Name') || '') || t('tr.fileDefault');
        files.push(new File([blob], name, { type: res.headers.get('X-Type') || blob.type }));
      }
    }
    await Promise.all(reqs.map((r) => c.delete(r)));
    if (files.length || text) {
      pendingShare = { files, text };
      updateShareBanner();
    }
  } catch {}
}

// --- bağlı ekran ---------------------------------------------------------

// Ekran açık tutma: bağlıyken VE kopan bağlantı yeniden kurulurken (5 dk pencere).
// Ekran uyursa WebRTC kopar, yeniden bağlanma da ancak ekran açıkken çalışır.
function wantAwake() {
  return !$('#v-live').hidden || reconnecting;
}

function setAwakeHint(show) {
  const el = $('#awake-hint');
  if (el) el.hidden = !show;
}

async function keepAwake() {
  if (!wantAwake() || document.visibilityState !== 'visible' || wakeLock || wakeLockPending) return;
  if (!navigator.wakeLock) {
    setAwakeHint(true); // tarayıcı desteklemiyor: kullanıcıya söyle
    return;
  }
  wakeLockPending = true; // aynı anda iki istek açılıp birinin sızmasını önler
  try {
    const lock = await navigator.wakeLock.request('screen');
    if (!wantAwake()) {
      lock.release().catch(() => {}); // beklerken ekrandan çıkıldı
    } else {
      wakeLock = lock;
      lock.addEventListener('release', () => { if (wakeLock === lock) wakeLock = null; });
      setAwakeHint(false);
    }
  } catch {
    setAwakeHint(true); // pil tasarrufu vb. nedenle reddedildi
  } finally {
    wakeLockPending = false;
  }
}

function releaseAwake() {
  wakeLock?.release?.().catch(() => {});
  wakeLock = null;
  setAwakeHint(false);
}

// Bağlantı yolunu (yerel / genel IP / relay) göster: dolaylı yol hızı düşürür, kullanıcı fark etsin.
async function showConnectionPath(p) {
  const el = $('#path-hint');
  el.hidden = true;
  el.classList.remove('warn');
  const info = await p?.connectionInfo?.();
  if (!info || peer !== p) return;
  const key = info.path === 'local' ? 'live.pathLocal' : info.path === 'relay' ? 'live.pathRelay' : 'live.pathPublic';
  el.textContent = t(key);
  el.classList.toggle('warn', info.path !== 'local');
  el.hidden = false;
}

async function goLive() {
  clearTimeout(connTimer);
  clearTimeout(waitTimer);
  outgoing = null;
  incomingReq = null;
  show('live');
  $('#live-status').textContent = peerName ? t('live.connectedTo', { name: peerName }) : t('live.connected');
  clearItems();
  updateTrustBtn();
  showConnectionPath(peer);
  await keepAwake();
  if (pendingShare && peer) {
    const p = pendingShare;
    pendingShare = null;
    updateShareBanner();
    if (p.text) sendTextNow(p.text);
    sendSelection(p.files);
  }
  if (reconnecting) {
    reconnecting = false;
    clearTimeout(reconnectTimer);
    clearTimeout(reconnectDeadlineTimer);
    clearTimeout(reconnectAttemptTimer);
    reconnectTimer = reconnectDeadlineTimer = reconnectAttemptTimer = null;
    reconnectPeer = null;
    const retry = [...pendingFiles];
    pendingFiles.splice(0);
    retry.forEach((f) => pendingFileSet.delete(f));
    if (retry.length) sendSelection(retry, { folder: retry.some((f) => !!f.webkitRelativePath) });
  } else if (pendingFiles.length && peer) {
    const retry = [...pendingFiles];
    const box = document.createElement('div');
    box.className = 'resume-prompt';
    const note = document.createElement('span');
    note.textContent = t('tr.pendingReconnect', { n: retry.length });
    const resume = document.createElement('button');
    resume.className = 'primary';
    resume.textContent = t('tr.resume');
    resume.onclick = () => {
      resume.disabled = true;
      pendingFiles.splice(0);
      retry.forEach((f) => pendingFileSet.delete(f));
      box.remove();
      sendSelection(retry, { folder: retry.some((f) => !!f.webkitRelativePath) });
    };
    box.append(note, resume);
    $('#transfers').prepend(box);
  }
}

function leaveLive() {
  // Yeniden bağlanma başladıysa ekran kilidi bırakılmaz; show() durumu eşitler.
  if (!reconnecting) releaseAwake();
  clearItems();
}

function onLost(left) {
  clearTimeout(connTimer);
  const wasLive = !$('#v-live').hidden;
  if (left === true && wasLive) {
    // Karşı taraf bağlantıyı kendisi kesti: yeniden bağlanmayı deneme.
    leaveLive();
    dropPeer();
    peerDeviceId = null;
    peerPid = null;
    show('home');
    showError(t('err.peerLeft'));
    return;
  }
  // Yeniden bağlantı denemesi de başarısız olursa oturumu sıfırlama;
  // 5 dakikalık pencere içinde sonraki sinyalleşme denemesine geç.
  if (reconnecting && !wasLive) {
    clearTimeout(reconnectAttemptTimer);
    reconnectAttemptTimer = null;
    clearTimeout(reconnectTimer);
    if (reconnectPeer) reconnectPeer.close();
    if (peer === reconnectPeer) peer = null;
    reconnectPeer = null;
    if (Date.now() < reconnectDeadline) reconnectTimer = setTimeout(scheduleReconnectAttempt, 1000);
    return;
  }
  if (wasLive && peerDeviceId && peerPid) {
    // Yakındaki cihazlar üzerinden eşleşmiş oturumlarda yeniden sinyalleşme yap.
    // Dosya gönderen taraftaki File nesneleri bellekte tutulur; alıcı OPFS'teki
    // son doğrulanmış 4 MB bloğundan devam eder.
    peer?.close();
    peer = null;
    outgoing = null;
    reconnectPeer = null;
    reconnecting = true;
    reconnectDeadline = Date.now() + 5 * 60 * 1000;
    reconnectAttempt = 0;
    leaveLive();
    show('wait');
    $('#wait-text').textContent = t('reconnect.waiting');
    scheduleReconnectAttempt();
    reconnectDeadlineTimer = setTimeout(() => {
      if (!reconnecting) return;
      reconnecting = false;
      clearTimeout(reconnectAttemptTimer);
      reconnectPeer?.close();
      reconnectPeer = null;
      peer = null;
      peerDeviceId = null;
      peerPid = null;
      show('home');
      showError(t('reconnect.failed'));
    }, 5 * 60 * 1000);
    return;
  }
  leaveLive();
  dropPeer();
  peerDeviceId = null;
  show('home');
  showError(wasLive ? t('err.lost') : t('err.notEstablished'));
}

function scheduleReconnectAttempt() {
  if (!reconnecting || Date.now() >= reconnectDeadline || reconnectPeer) return;
  // Çakışan teklifleri önlemek için kalıcı kimliği küçük olan cihaz başlatır.
  if (peerPid && myPid.localeCompare(peerPid) < 0) {
    const mine = makePeer();
    peer = mine;
    reconnectPeer = mine;
    mine.createOffer().then((code) => {
      if (!reconnecting || peer !== mine) return;
      if (!disc?.send(peerDeviceId, { k: 'reconnect-offer', code, pid: myPid })) throw new Error('Sinyalleşme sunucusuna ulaşılamadı');
      $('#wait-text').textContent = t('reconnect.trying', { n: Math.ceil((reconnectDeadline - Date.now()) / 1000) });
      reconnectAttemptTimer = setTimeout(() => {
        if (reconnectPeer !== mine || !reconnecting) return;
        mine.close();
        reconnectPeer = null;
        if (peer === mine) peer = null;
        scheduleReconnectAttempt();
      }, Math.min(12000, Math.max(1000, reconnectDeadline - Date.now())));
    }).catch(() => {
      mine.close();
      if (peer === mine) peer = null;
      if (reconnectPeer === mine) reconnectPeer = null;
      if (reconnecting) { clearTimeout(reconnectTimer); reconnectTimer = setTimeout(scheduleReconnectAttempt, 2000); }
    });
  }
  const delays = [2000, 4000, 8000, 10000];
  const delay = delays[Math.min(reconnectAttempt++, delays.length - 1)];
  reconnectTimer = setTimeout(() => {
    if (reconnecting && !reconnectPeer) scheduleReconnectAttempt();
  }, delay);
}


$('#btn-disconnect').onclick = () => {
  stopVoiceRecording();
  reconnecting = false;
  clearTimeout(reconnectTimer);
  clearTimeout(reconnectDeadlineTimer);
  clearTimeout(reconnectAttemptTimer);
  reconnectPeer = null;
  peerDeviceId = null;
  peerPid = null;
  dropPeer(true);
  leaveLive();
  show('home');
};

function updateTrustBtn() {
  const b = $('#btn-trust');
  b.hidden = !peerPid;
  if (!peerPid) return;
  b.textContent = trusted[peerPid] ? t('live.trusted') : t('live.trust');
}

$('#btn-trust').onclick = () => {
  if (!peerPid) return;
  if (trusted[peerPid]) delete trusted[peerPid];
  else trusted[peerPid] = peerName || t('dev.someone');
  save('hg.trusted', trusted);
  renderTrusted();
  updateTrustBtn();
};

// Dosya seçici, klasör, kamera
const fileInput = $('#file-input');
// Mobilde (Android) "Gönder" doğrudan galeriyi açar: yalnızca görsel/video kabul
// edildiğinde sistem, dosya gezgini yerine fotoğraf seçicisini gösterir.
// Belgeler mobilde sistemin "Paylaş" menüsünden (share_target) gönderilebilir.
// Masaüstünde tüm dosya türleri seçilebilir.
const mobilePicker = matchMedia('(pointer: coarse)').matches;
if (mobilePicker) fileInput.setAttribute('accept', 'image/*,video/*');
else fileInput.removeAttribute('accept');
fileInput.onchange = () => {
  sendSelection([...fileInput.files]);
  fileInput.value = '';
};

// Telefonda üçüncü düğme "Belge / Drive": tür kısıtlaması olmadan sistemin dosya
// seçicisini açar (Dokümanlar, İndirilenler, Drive; PDF dahil her şey).
// Bilgisayarda bunun yerine "Klasör seç" görünür.
if (mobilePicker) {
  $('#cam-btn').hidden = false;
  $('#docs-btn').hidden = false;
} else if ('webkitdirectory' in HTMLInputElement.prototype) {
  $('#dir-btn').hidden = false;
}
$('#docs-input').onchange = (e) => {
  sendSelection([...e.target.files]);
  e.target.value = '';
};

$('#dir-input').onchange = (e) => {
  sendSelection([...e.target.files], { folder: true });
  e.target.value = '';
};
$('#cam-input').onchange = (e) => {
  sendSelection([...e.target.files]);
  e.target.value = '';
};

// Klavyeyle de seçilebilsin
$('#drop').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    fileInput.click();
  }
});

const drop = $('#drop');
['dragenter', 'dragover'].forEach((ev) =>
  drop.addEventListener(ev, (e) => {
    e.preventDefault();
    drop.classList.add('over');
  })
);
['dragleave', 'drop'].forEach((ev) =>
  drop.addEventListener(ev, (e) => {
    e.preventDefault();
    drop.classList.remove('over');
  })
);

async function walk(entry, prefix, out) {
  if (entry.isFile) {
    const f = await new Promise((res, rej) => entry.file(res, rej));
    f._rel = prefix + entry.name;
    out.push(f);
  } else if (entry.isDirectory) {
    const reader = entry.createReader();
    for (;;) {
      const batch = await new Promise((res, rej) => reader.readEntries(res, rej));
      if (!batch.length) break;
      for (const en of batch) await walk(en, prefix + entry.name + '/', out);
    }
  }
}

drop.addEventListener('drop', async (e) => {
  // dataTransfer yalnızca olay sırasında geçerli: girdileri hemen al
  const entries = [...(e.dataTransfer.items || [])].map((i) => i.webkitGetAsEntry?.()).filter(Boolean);
  const plain = [...e.dataTransfer.files];
  if (entries.some((en) => en.isDirectory)) {
    const files = [];
    try {
      for (const en of entries) await walk(en, '', files);
    } catch {}
    sendSelection(files, { folder: true });
  } else {
    sendSelection(plain);
  }
});

// Panodan yapıştır (görsel/dosya)
document.addEventListener('paste', (e) => {
  if ($('#v-live').hidden || !peer) return;
  const files = [...(e.clipboardData?.files || [])];
  if (!files.length) return;
  e.preventDefault();
  const stamp = new Date().toTimeString().slice(0, 8).replaceAll(':', '');
  sendSelection(
    files.map((f, i) => {
      if (f.name && !/^image\.\w+$/i.test(f.name)) return f;
      const ext = (f.type.split('/')[1] || 'bin').replace('jpeg', 'jpg').replace(/\+.*/, '');
      return new File([f], `${t('tr.pasted')}-${stamp}${files.length > 1 ? '-' + (i + 1) : ''}.${ext}`, { type: f.type });
    })
  );
});

function sendTextNow(v) {
  peer.sendText(v);
  addNote(t('tr.noteSent'), v);
}

// Mikrofon kaydı: tek parça kayıt, mobil Safari/Chrome uyumluluğu için timeslice kullanılmaz.
let voiceRecorder = null;
let voiceStream = null;
let voiceChunks = [];
const voiceStart = $('#voice-start');
const voiceStop = $('#voice-stop');
const voiceStatus = $('#voice-status');

const VOICE_TEXT = {
  ready: 'Mikrofonla ses kaydet ve gönder.',
  needConnection: 'Ses göndermek için önce bir cihaza bağlan.',
  unsupported: 'Bu tarayıcı ses kaydını desteklemiyor.',
  permission: 'Mikrofon izni verilmedi. Tarayıcı ayarlarından izin ver.',
  recording: 'Kayıt yapılıyor…',
  sending: 'Ses hazırlanıyor ve gönderiliyor…',
  sent: 'Ses aktarımı başlatıldı. Tamamlanma durumunu aşağıdan görebilirsin.',
  empty: 'Ses kaydı boş. Mikrofon iznini kontrol edip tekrar dene.',
  failed: 'Ses kaydı başlatılamadı.'
};

function releaseVoiceStream() {
  voiceStream?.getTracks().forEach((track) => track.stop());
  voiceStream = null;
}

voiceStart.setAttribute('aria-label', t('voice.startAria'));
voiceStop.textContent = 'Kaydı bitir ve gönder';
voiceStatus.textContent = '';

voiceStart.onclick = async () => {
  if (!peer || peer.closed || peer.dc?.readyState !== 'open') {
    showError(VOICE_TEXT.needConnection);
    return;
  }
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
    showError(VOICE_TEXT.unsupported);
    return;
  }
  voiceStart.disabled = true;
  try {
    voiceStream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
    });
    const mime = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4']
      .find((type) => MediaRecorder.isTypeSupported?.(type));
    const recorder = new MediaRecorder(
      voiceStream,
      mime ? { mimeType: mime, audioBitsPerSecond: 128000 } : { audioBitsPerSecond: 128000 }
    );
    voiceRecorder = recorder;
    voiceChunks = [];

    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) voiceChunks.push(event.data);
    };
    recorder.onerror = () => {
      releaseVoiceStream();
      voiceRecorder = null;
      voiceStart.classList.remove('rec');
      voiceStart.disabled = false;
      voiceStop.hidden = true;
      voiceStatus.textContent = VOICE_TEXT.failed;
    };
    recorder.onstop = async () => {
      const chunkType = voiceChunks.find((chunk) => chunk.type)?.type;
      const type = recorder.mimeType || chunkType || 'audio/webm';
      const blob = new Blob(voiceChunks, { type });
      voiceChunks = [];
      releaseVoiceStream();
      if (voiceRecorder === recorder) voiceRecorder = null;
      voiceStart.classList.remove('rec');
      voiceStart.disabled = false;
      voiceStop.hidden = true;

      if (!blob.size) {
        voiceStatus.textContent = VOICE_TEXT.empty;
        return;
      }
      const ext = type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm';
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      const file = new File([blob], `hadiGET-ses-${stamp}.${ext}`, { type });
      voiceStatus.textContent = VOICE_TEXT.sending;
      try {
        await sendSelection([file]);
        voiceStatus.textContent = VOICE_TEXT.sent;
      } catch (error) {
        voiceStatus.textContent = VOICE_TEXT.failed;
        showError(error.message || VOICE_TEXT.failed);
      }
    };

    // Tek blob oluşturmak, bazı mobil tarayıcılarda parçalı MP4 sesin oynatılamaması sorununu önler.
    recorder.start();
    voiceStart.classList.add('rec');
    voiceStop.hidden = false;
    voiceStatus.textContent = VOICE_TEXT.recording;
  } catch (error) {
    releaseVoiceStream();
    voiceRecorder = null;
    voiceStart.classList.remove('rec');
    voiceStart.disabled = false;
    voiceStatus.textContent = VOICE_TEXT.failed;
    showError(error.name === 'NotAllowedError' ? VOICE_TEXT.permission : (error.message || VOICE_TEXT.failed));
  }
};

voiceStop.onclick = () => {
  if (voiceRecorder?.state === 'recording') voiceRecorder.stop();
};

function stopVoiceRecording() {
  if (voiceRecorder?.state === 'recording') voiceRecorder.stop();
  else releaseVoiceStream();
}

$('#text-send').onclick = () => {
  const box = $('#text-input');
  const v = box.value.trim();
  if (!v) return;
  try {
    sendTextNow(v);
    box.value = '';
  } catch (e) {
    showError(e.message);
  }
};

// --- aktarım listesi -----------------------------------------------------

const items = new Set();

// Alınan dosyaları cihazda kalıcı tut (sayfa yenilense de silinmez).
const RECEIVED_DB = 'hadiget-received-files';
const RECEIVED_STORE = 'files';
let receivedDbPromise;
function receivedDb() {
  if (!('indexedDB' in window)) return Promise.reject(new Error('indexeddb-unavailable'));
  if (!receivedDbPromise) receivedDbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(RECEIVED_DB, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(RECEIVED_STORE)) db.createObjectStore(RECEIVED_STORE, { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('indexeddb-open-failed'));
  });
  return receivedDbPromise;
}
async function saveReceivedFile(record) {
  const db = await receivedDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(RECEIVED_STORE, 'readwrite');
    tx.objectStore(RECEIVED_STORE).put(record);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error || new Error('indexeddb-write-failed'));
    tx.onabort = () => reject(tx.error || new Error('indexeddb-write-aborted'));
  });
}
async function listReceivedFiles() {
  const db = await receivedDb();
  return new Promise((resolve, reject) => {
    const req = db.transaction(RECEIVED_STORE, 'readonly').objectStore(RECEIVED_STORE).getAll();
    req.onsuccess = () => resolve((req.result || []).sort((a, b) => b.receivedAt - a.receivedAt));
    req.onerror = () => reject(req.error || new Error('indexeddb-read-failed'));
  });
}
async function deleteReceivedFile(id) {
  const db = await receivedDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(RECEIVED_STORE, 'readwrite');
    tx.objectStore(RECEIVED_STORE).delete(id);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error || new Error('indexeddb-delete-failed'));
    tx.onabort = () => reject(tx.error || new Error('indexeddb-delete-aborted'));
  });
}
function markSaved(a, name, picked) {
  a.classList.add('saved');
  a.textContent = t('tr.saved');
  a.setAttribute('aria-label', `${name}: ${t('tr.saved')}`);
  a.title = t(picked ? 'tr.savedTo' : 'tr.savedHint');
  updateSaveAll();
}

// Blob'u (büyük dosyada diske dayalı File) belleğe almadan seçilen dosyaya akıtır.
async function writeBlob(handle, blob) {
  const w = await handle.createWritable();
  try {
    await blob.stream().pipeTo(w);
  } catch (e) {
    try { await w.abort(); } catch {}
    throw e;
  }
}

async function pickAndSave(a, blob, name) {
  try {
    const handle = await window.showSaveFilePicker({ suggestedName: safeName(name) });
    await writeBlob(handle, blob);
    markSaved(a, name, true);
  } catch (e) {
    if (e?.name === 'AbortError') return; // vazgeçti
    if (e?.name === 'SecurityError') { // seçici bu bağlamda engelli: eski yönteme dön
      download(blob, name);
      markSaved(a, name, false);
      return;
    }
    showError(t('tr.saveFailed', { msg: e?.message || e?.name || name }));
  }
}

// Aynı adlı dosyanın üzerine yazmamak için "ad (1).uzantı" üretir.
async function uniqueName(dir, name) {
  const dot = name.lastIndexOf('.');
  const base = dot > 0 ? name.slice(0, dot) : name;
  const ext = dot > 0 ? name.slice(dot) : '';
  for (let i = 0; i < 1000; i++) {
    const cand = i ? `${base} (${i})${ext}` : name;
    try {
      await dir.getFileHandle(cand);
    } catch (e) {
      if (e?.name === 'NotFoundError') return cand;
      throw e;
    }
  }
  return `${base}-${Date.now()}${ext}`;
}

function addReceivedActions(item, blob, name, id) {
  const saveButton = document.createElement('a');
  saveButton.className = 'dl save-file';
  saveButton.href = url(item, blob);
  saveButton.download = safeName(name);
  saveButton.textContent = t('tr.save');
  saveButton.setAttribute('aria-label', `${t('tr.save')}: ${name}`);
  saveButton.addEventListener('click', (ev) => {
    if (askWhere()) {
      // Konum seçtir: tarayıcının kendi indirmesini durdur (senkron), seçiciyi aç.
      ev.preventDefault();
      pickAndSave(saveButton, blob, name);
      return;
    }
    markSaved(saveButton, name, false);
  });
  item.actions.append(saveButton);

  const deleteButton = document.createElement('button');
  deleteButton.type = 'button';
  deleteButton.className = 'danger delete-file';
  deleteButton.textContent = t('tr.delete');
  deleteButton.setAttribute('aria-label', `${t('tr.delete')}: ${name}`);
  deleteButton.onclick = async () => {
    deleteButton.disabled = true;
    try {
      if (id) await deleteReceivedFile(id);
      item.urls.forEach((u) => URL.revokeObjectURL(u));
      item.urls.length = 0;
      try { item.cleanup?.(); } catch {}
      items.delete(item);
      item.li.remove();
      if (item.li.parentElement?.id === 'received-archive' || $('#received-archive').children.length === 0) {
        $('#received-details').hidden = $('#received-archive').children.length === 0;
      }
      updateSaveAll();
    } catch (error) {
      deleteButton.disabled = false;
      showError(t('tr.deleteFailed'));
    }
  };
  item.actions.append(deleteButton);
  updateSaveAll();
}

async function restoreReceivedFiles() {
  try {
    const records = await listReceivedFiles();
    $('#received-details').hidden = records.length === 0;
    for (const record of records) {
      if (!(record.blob instanceof Blob)) continue;
      const item = addItem(t('tr.received'), record.name, record.size, '#received-archive');
      setProgress(item, 1, true);
      endItem(item, t('tr.received'));
      addReceivedActions(item, record.blob, record.name, record.id);
      addPreview(item, record.blob, record.name);
      addEdit(item, record.blob, record.name);
    }
  } catch (error) {
    console.warn('hadiGET: alınan dosyalar geri yüklenemedi', error);
  }
}

// "Tümünü indir": henüz kaydedilmemiş alınan dosyaların hepsini sırayla indirir.
function unsavedLinks() {
  return [...document.querySelectorAll('#transfers a.save-file:not(.saved)')];
}

function updateSaveAll() {
  const n = unsavedLinks().length;
  const b = $('#save-all');
  b.hidden = n < 2;
  if (n >= 2) b.textContent = t('tr.saveAll', { n });
}

$('#save-all').onclick = async (e) => {
  const btn = e.currentTarget;
  btn.disabled = true;
  if (settings.askSave !== false && canPickDir) {
    // Tek klasör seç, hepsini oraya yaz (her dosya için ayrı pencere açılmaz).
    const links = unsavedLinks();
    let dir;
    try {
      dir = await window.showDirectoryPicker({ mode: 'readwrite' });
    } catch (err) {
      btn.disabled = false;
      if (err?.name !== 'AbortError') showError(t('tr.saveFailed', { msg: err?.message || err?.name }));
      return;
    }
    for (const a of links) {
      try {
        const blob = await (await fetch(a.href)).blob();
        const fh = await dir.getFileHandle(await uniqueName(dir, a.download), { create: true });
        await writeBlob(fh, blob);
        markSaved(a, a.download, true);
      } catch (err) {
        showError(t('tr.saveFailed', { msg: a.download }));
      }
    }
    btn.disabled = false;
    updateSaveAll();
    return;
  }
  for (const a of unsavedLinks()) {
    a.click();
    await new Promise((r) => setTimeout(r, 600)); // tarayıcı çoklu indirmeyi engellemesin
  }
  btn.disabled = false;
  updateSaveAll();
};

function clearItems() {
  for (const it of items) {
    it.urls.forEach((u) => URL.revokeObjectURL(u));
    try { it.cleanup?.(); } catch {}
  }
  items.clear();
  $('#transfers').innerHTML = '';
  updateSaveAll();
}

function url(item, blob) {
  const u = URL.createObjectURL(blob);
  item.urls.push(u);
  return u;
}

function addItem(label, name, size, target = '#transfers') {
  const li = document.createElement('li');
  const row = document.createElement('div');
  row.className = 'row';
  const n = document.createElement('span');
  n.className = 'name';
  n.textContent = name;
  const m = document.createElement('span');
  m.className = 'meta';
  m.textContent = `${label} · ${fmtBytes(size)}`;
  row.append(n, m);
  const bar = document.createElement('progress');
  bar.max = 1;
  bar.value = 0;
  bar.setAttribute('aria-label', name);
  const stats = document.createElement('div');
  stats.className = 'meta stats';
  const preview = document.createElement('div');
  preview.className = 'preview';
  const actions = document.createElement('div');
  actions.className = 'actions';
  li.append(row, bar, stats, preview, actions);
  $(target).prepend(li);
  const item = { li, bar, meta: m, stats, preview, actions, size, name, urls: [], last: 0, t0: 0, lt: 0, lb: 0, speed: 0, cancelBtn: null, cleanup: null };
  items.add(item);
  return item;
}

function setProgress(item, p, force) {
  const now = performance.now();
  if (!item.t0) {
    item.t0 = item.lt = now;
    item.b0 = p * item.size; // ortalama hız bu noktadan sonrası için hesaplanır
  }
  if (!force && now - item.last < 100) return; // arayüzü yormamak için seyrelt
  item.last = now;
  item.bar.value = p;
  const bytes = p * item.size;
  const dt = (now - item.lt) / 1000;
  if (dt > 0.2) {
    const inst = (bytes - item.lb) / dt;
    item.speed = item.speed ? item.speed * 0.7 + inst * 0.3 : inst;
    item.lt = now;
    item.lb = bytes;
  }
  if (p < 1) {
    const amount = `${fmtBytes(bytes)} / ${fmtBytes(item.size)}`;
    const live = item.speed > 0
      ? ` · ${fmtBytes(item.speed)}/${t('tr.sec', { n: '' }).trim()} · ${t('tr.eta', { t: fmtEta((item.size - bytes) / item.speed) })}`
      : '';
    item.stats.textContent = amount + live;
  } else {
    // Bitti: ölçüm için ortalama hızı kaydet (kısa/anlık aktarımlarda anlamsız olduğundan 1 sn altı atlanır).
    const secs = (now - item.t0) / 1000;
    const moved = item.size - (item.b0 || 0);
    if (secs >= 1 && moved > 0) item.avg = `${fmtBytes(moved / secs)}/${t('tr.sec', { n: '' }).trim()}`;
    item.stats.textContent = '';
  }
}

// Arka planda aktarım: uygulamadan çıkılınca tarayıcı sayfayı dondurur. Aktarım sürerken
// sessiz bir ses döngüsü çalınırsa (Android Chrome'da) sayfa medya oynatıcı sayılıp canlı kalır.
let bgAudio = null;
function silentWavUrl() {
  const n = 8000; // 1 sn, 8 kHz, 8 bit tek kanal sessizlik
  const b = new Uint8Array(44 + n).fill(0x80);
  const v = new DataView(b.buffer);
  const s = (o, str) => [...str].forEach((c, i) => b[o + i] = c.charCodeAt(0));
  s(0, 'RIFF'); v.setUint32(4, 36 + n, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 8000, true);
  v.setUint16(32, 1, true); v.setUint16(34, 8, true); s(36, 'data'); v.setUint32(40, n, true);
  return URL.createObjectURL(new Blob([b], { type: 'audio/wav' }));
}
function syncBg() {
  const active = settings.bg !== false && [...items].some((i) => i.cancelBtn);
  try {
    if (active) {
      if (!bgAudio) { bgAudio = new Audio(silentWavUrl()); bgAudio.loop = true; }
      if (bgAudio.paused) bgAudio.play().catch(() => {});
      if ('mediaSession' in navigator) {
        navigator.mediaSession.metadata = new MediaMetadata({ title: t('bg.title'), artist: 'hadiGET', artwork: [{ src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' }] });
      }
    } else if (bgAudio && !bgAudio.paused) {
      bgAudio.pause();
      if ('mediaSession' in navigator) navigator.mediaSession.metadata = null;
    }
  } catch {}
}

function addCancel(item, fn, label = t('tr.cancel')) {
  const b = document.createElement('button');
  b.className = 'danger';
  b.textContent = label;
  b.onclick = () => {
    b.disabled = true;
    fn();
  };
  item.cancelBtn = b;
  item.actions.append(b);
  syncBg();
}

// Gönderici, dosya karşı tarafa eksiksiz teslim edildikten sonra kendi aktarım
// kartını istediği anda kaldırabilir. Bu işlem kaynak dosyayı bilgisayardan silmez.
function addSentDeleteAction(item, name) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'danger delete-file';
  button.textContent = t('tr.delete');
  button.setAttribute('aria-label', `${t('tr.delete')}: ${name}`);
  button.title = t('tr.deleteSentHint');
  button.onclick = () => {
    item.urls.forEach((u) => URL.revokeObjectURL(u));
    item.urls.length = 0;
    items.delete(item);
    item.li.remove();
    updateSaveAll();
  };
  item.actions.append(button);
}

function endItem(item, label, options = {}) {
  item.cancelBtn?.remove();
  item.cancelBtn = null;
  syncBg();
  item.stats.textContent = '';
  item.meta.textContent = `${label} · ${fmtBytes(item.size)}${item.avg ? ` · ø ${item.avg}` : ''}`;
  if (options.delivered) {
    const tick = document.createElement('span');
    tick.className = 'delivery-check';
    tick.textContent = '✓✓';
    tick.setAttribute('role', 'img');
    tick.setAttribute('aria-label', t('tr.delivered'));
    tick.title = t('tr.delivered');
    item.meta.append(' ', tick);
  }
}

const IMG_OK = /^image\/(png|jpe?g|gif|webp|bmp|avif)$/i;

async function addPreview(item, blob, name) {
  const type = blob.type || '';
  if (IMG_OK.test(type) && blob.size < 50 * 1024 * 1024) {
    const img = document.createElement('img');
    img.alt = name;
    img.loading = 'lazy';
    img.src = url(item, blob);
    item.preview.append(img);
  } else if (/^video\//.test(type)) {
    const v = document.createElement('video');
    v.controls = true;
    v.preload = 'metadata';
    v.playsInline = true;
    v.src = url(item, blob);
    item.preview.append(v);
  } else if (/^audio\//.test(type)) {
    const a = document.createElement('audio');
    a.controls = true;
    a.preload = 'metadata';
    a.src = url(item, blob);
    item.preview.append(a);
  } else if ((/^text\//.test(type) || /\.(txt|md|csv|json|log)$/i.test(name)) && blob.size <= 2 * 1024 * 1024) {
    try {
      const txt = await blob.slice(0, 1500).text();
      const pre = document.createElement('pre');
      pre.textContent = txt + (blob.size > 1500 ? '\n…' : '');
      item.preview.append(pre);
    } catch {}
  }
}

function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = safeName(name);
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

function addEdit(item, blob, name) {
  if (!IMG_OK.test(blob.type || '') || blob.size > 50 * 1024 * 1024) return;
  const b = document.createElement('button');
  b.className = 'edit';
  b.textContent = t('tr.edit');
  b.onclick = () =>
    openEditor(blob, {
      name,
      canSend: () => !!peer && !$('#v-live').hidden && peer.dc?.readyState === 'open',
      onSave: (out, outName) => download(out, outName),
      onSend: (out, outName) => sendFiles([new File([out], outName, { type: out.type })]),
    });
  item.actions.append(b);
}

function addNote(label, text) {
  const li = document.createElement('li');
  const row = document.createElement('div');
  row.className = 'row';
  const n = document.createElement('span');
  n.className = 'meta';
  n.textContent = label;
  row.append(n);
  const tx = document.createElement('div');
  tx.className = 'text';
  tx.textContent = text;
  const b = document.createElement('button');
  b.textContent = t('tr.copy');
  b.onclick = () => copy(text, b);
  li.append(row, tx, b);
  $('#transfers').prepend(li);
}

// Bağlantı yokken de kullanıcının seçtiği File nesnelerini sekme belleğinde tut.
// Yeni bağlantı kurulduğunda aynı dosyalar yeniden sıraya alınır.
function queuePendingFiles(files) {
  for (const file of files) {
    if (!file || pendingFileSet.has(file)) continue;
    pendingFileSet.add(file);
    pendingFiles.push(file);
  }
  if (pendingFiles.length) showError(t('tr.pendingReconnect', { n: pendingFiles.length }));
}

// Dosya(lar)ı gönder; klasör ya da "tek zip" seçiliyse önce zip hazırla.
async function sendSelection(files, opts = {}) {
  files = files.filter(Boolean);
  if (!files.length) return;
  if (!peer || peer.closed || peer.dc?.readyState !== 'open') {
    queuePendingFiles(files);
    return;
  }
  const rel = (f) => f._rel || f.webkitRelativePath || f.name;
  const zip = opts.folder || (settings.zip && files.length > 1);
  if (!zip) return sendFiles(files);
  const first = rel(files[0]);
  const zname = opts.folder && first.includes('/') ? first.split('/')[0] + '.zip' : `hadiGET-${new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '').replace(/^(\d{8})/, '$1-')}.zip`;
  const total = files.reduce((a, f) => a + f.size, 0);
  const item = addItem(t('tr.zipping'), zname, total);
  try {
    const blob = await makeZip(files.map((f) => ({ name: rel(f), file: f })), (p) => setProgress(item, p));
    item.li.remove();
    items.delete(item);
    sendFiles([new File([blob], zname, { type: 'application/zip' })]);
  } catch (e) {
    item.li.remove();
    items.delete(item);
    showError(t('tr.zipFail', { msg: e.message === 'too-big' ? t('tr.zipBig') : e.message }));
  }
}

function sendFiles(files) {
  const p = peer;
  if (!p) return;
  for (const file of files) {
    const item = addItem(t('tr.queued'), file.name, file.size);
    let tr;
    try {
      tr = p.sendFile(file, (pr) => setProgress(item, pr), transferIdFor(file));
    } catch (e) {
      endItem(item, t('tr.failed'));
      showError(e.message);
      continue;
    }
    tr.onHashProgress = (p) => {
      item.meta.textContent = `${t('tr.verifying')} · ${Math.round(p * 100)}% · ${fmtBytes(file.size)}`;
      item.stats.textContent = `${fmtBytes(p * file.size)} / ${fmtBytes(file.size)}`;
    };
    tr.onStart = () => (item.meta.textContent = `${t('tr.sending')} · ${fmtBytes(file.size)}`);
    addCancel(item, () => tr.cancel());
    tr.done.then(
      () => {
        setProgress(item, 1, true);
        endItem(item, t('tr.sent'), { delivered: true });
        record('sent', file.name, file.size);
        addPreview(item, file, file.name);
        addEdit(item, file, file.name);
        addSentDeleteAction(item, file.name);
      },
      (e) => {
        if (e && e.cancelled) endItem(item, e.byPeer ? t('tr.cancelledByPeer') : t('tr.cancelled'));
        else if (!peer || peer !== p || p.closed || p.dc?.readyState !== 'open') {
          endItem(item, t('tr.queued'));
          queuePendingFiles([file]);
        } else {
          endItem(item, t('tr.failed'));
          showError(e.message || String(e));
        }
      }
    );
  }
}

function onIncoming(f) {
  f.ui = addItem(t('tr.receiving'), f.name, f.size);
  addCancel(f.ui, () => {
    peer?.cancelIncoming(f);
    endItem(f.ui, t('tr.cancelled'));
  }, t('tr.cancelReceive'));
}

function onProgress(f) {
  if (f.ui) setProgress(f.ui, f.size ? f.got / f.size : 1);
}

async function onFile(f, blob) {
  const item = f.ui;
  if (!item) return;
  setProgress(item, 1, true);
  endItem(item, t('tr.received'));
  item.cleanup = f.cleanup || null;
  const recordId = crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  // Dosyayı cihazın kalıcı veritabanına yaz; oturum kapansa da kullanıcı silene kadar kalsın.
  try {
    await saveReceivedFile({ id: recordId, name: f.name, size: blob.size, type: blob.type || '', receivedAt: Date.now(), blob });
  } catch (error) {
    console.warn('hadiGET: dosya kalıcı kaydedilemedi', error);
    showError(t('tr.storageFailed'));
  }
  addReceivedActions(item, blob, f.name, recordId);
  addPreview(item, blob, f.name);
  addEdit(item, blob, f.name);
  record('recv', f.name, f.size);
  notifyUser(t('notif.file', { name: peerName || t('notif.someone') }), f.name);
}

function onCancelledByPeer(f) {
  if (f.ui) endItem(f.ui, t('tr.cancelledByPeer'));
}

function onTransferError(f, err) {
  if (f.ui) endItem(f.ui, t('tr.incomplete'));
  showError(err.message);
}

function onText(v) {
  addNote(t('tr.noteRecv'), v);
  notifyUser(t('notif.text', { name: peerName || t('notif.someone') }), v.slice(0, 80));
}

// Ses, kullanıcı etkileşiminden sonra çalabilir: ilk dokunuşta hazırla.
window.addEventListener('pointerdown', () => { try { audioCtx ??= new AudioContext(); audioCtx.resume?.(); } catch {} }, { once: true });

// --- uygulamayı yükle (tek tık) -------------------------------------------
// Chrome/Edge/Brave: tarayıcının yükleme istemi doğrudan açılır. Safari ve iOS:
// paylaş menüsü açılır, adımlar kartta görünür. Firefox (bilgisayar) yüklemeyi
// desteklemez: bağlantıyı Chrome/Edge'e taşımak için kopyalama düğmesi sunulur.

const UA = navigator.userAgent;
const isIOS =
  /iphone|ipad|ipod/i.test(UA) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isAndroid = /android/i.test(UA);
const isPhone = isIOS || isAndroid;
const isFirefoxDesktop = /firefox/i.test(UA) && !isPhone;
const isSafariDesktop =
  !isPhone && /safari/i.test(UA) && !/chrome|chromium|crios|edg|opr|firefox|fxios/i.test(UA);
const isStandalone =
  matchMedia('(display-mode: standalone)').matches ||
  matchMedia('(display-mode: window-controls-overlay)').matches ||
  navigator.standalone;
const installCard = $('#install-card');
const installGo = $('#install-go');
const installSteps = $('#install-steps');
const installMsg = $('#install-msg');
// Tarayıcı istemi yok (iOS, Safari, Firefox): adımlar baştan açık gelir.
const noInstallPrompt = isIOS || isSafariDesktop || isFirefoxDesktop;
let deferredInstall = window.__hgInstall || null;
let installState = deferredInstall || !noInstallPrompt ? 'ready' : 'steps'; // ready | busy | steps | done | already
let installNote = '';
let forceManual = false; // kullanıcı "yüklü değil" dedi: otomatik 'zaten yüklü' tahmini yapma
// Bilgisayarda kart baştan ince şerit; telefonda ilk ziyarette büyük, sonrakilerde ince.
let installCompact = !isPhone;
try {
  if (isPhone) {
    installCompact = localStorage.getItem('hadiget-install-compact') === '1' || localStorage.getItem('hadiget-install-seen') === '1';
    // Hemen işaretleme: ilk yüklemede servis çalışanı sayfayı bir kez yeniler; 8 sn görünürse "görüldü" say.
    setTimeout(() => { try { localStorage.setItem('hadiget-install-seen', '1'); } catch {} }, 8000);
  }
} catch {}

function installStepsHtml() {
  if (isIOS) return t('inst.s.ios');
  if (isSafariDesktop) return t('inst.s.safari');
  if (isAndroid) return t('inst.s.android');
  if (isFirefoxDesktop) return '';
  return t('inst.s.chromium');
}

function setInstall(state, note = '') {
  installState = state;
  installNote = note;
  renderInstall();
}

function renderInstall() {
  if (isStandalone) { installCard.hidden = true; return; }
  installCard.hidden = false;
  const finished = installState === 'done' || installState === 'already';
  installCard.classList.toggle('compact', installCompact && !finished);
  $('#install-title').textContent = t(isFirefoxDesktop ? 'inst.title.ff' : isPhone ? 'inst.title.phone' : 'inst.title.pc');
  $('#install-sub').textContent = t(isFirefoxDesktop ? 'inst.sub.ff' : 'inst.sub');
  $('#install-go-text').textContent = t(installState === 'busy' ? 'inst.busy' : isFirefoxDesktop ? 'inst.copy' : 'inst.btn');
  installGo.hidden = finished;
  installGo.disabled = installState === 'busy';
  const msg = installState === 'done' ? t('inst.done') : installState === 'already' ? t('inst.already') : installNote;
  installMsg.textContent = msg;
  installMsg.hidden = !msg;
  const stepsHtml = installState === 'steps' ? installStepsHtml() : '';
  installSteps.innerHTML = stepsHtml;
  installSteps.hidden = !stepsHtml;
  const later = $('#install-later');
  later.textContent = t('inst.later');
  later.hidden = installCompact || finished || isFirefoxDesktop;
  const notYet = $('#install-notyet');
  notYet.textContent = t('inst.notyet');
  notYet.hidden = installState !== 'already';
}

async function copyInstallLink() {
  const url = location.origin + location.pathname;
  try {
    await navigator.clipboard.writeText(url);
    setInstall('steps', t('inst.copied'));
  } catch {
    setInstall('steps', url);
  }
}

async function doInstall() {
  if (deferredInstall) {
    const ev = deferredInstall;
    deferredInstall = null;
    window.__hgInstall = null;
    setInstall('busy');
    try {
      ev.prompt();
      const { outcome } = await ev.userChoice;
      if (outcome === 'accepted') setInstall('done');
      else setInstall('steps', t('inst.cancelled'));
    } catch {
      setInstall('steps');
    }
    return;
  }
  if (isFirefoxDesktop) return copyInstallLink();
  if (isIOS || isSafariDesktop) {
    // Paylaş menüsünü doğrudan aç: "Ana Ekrana Ekle" / "Dock'a Ekle" orada.
    try { await navigator.share?.({ title: 'hadiGET', url: location.origin + location.pathname }); } catch {}
    setInstall('steps');
    return;
  }
  // Chromium ama istem henüz hazır değil: kısa bekle. Gelmezse çoğunlukla zaten yüklüdür.
  setInstall('busy');
  await new Promise((resolve) => {
    const timer = setTimeout(resolve, 900);
    window.addEventListener('hg-install-ready', () => { clearTimeout(timer); resolve(); }, { once: true });
  });
  if (deferredInstall) return doInstall();
  setInstall('steps');
}

installGo.onclick = doInstall;
$('#install-notyet').onclick = () => { forceManual = true; setInstall('steps'); };
// Chromium'da yükleme istemi hiç gelmediyse uygulama çoğunlukla zaten yüklüdür: bunu açıkça söyle.
if (!isStandalone && !noInstallPrompt) {
  setTimeout(() => {
    if (!deferredInstall && installState === 'ready') setInstall('steps');
  }, 2500);
}
$('#install-later').onclick = () => {
  installCompact = true;
  try { localStorage.setItem('hadiget-install-compact', '1'); } catch {}
  renderInstall();
};
window.addEventListener('hg-install-ready', () => {
  deferredInstall = window.__hgInstall || deferredInstall;
  if (installState === 'already' || installState === 'steps') setInstall('ready');
});
window.addEventListener('appinstalled', () => {
  deferredInstall = null;
  setInstall('done');
});
// Bu bilgisayarda zaten yüklüyse (destekleyen tarayıcılarda) bunu söyle.
if (!isStandalone && navigator.getInstalledRelatedApps) {
  navigator.getInstalledRelatedApps().then((apps) => {
    if (apps.length && !deferredInstall) setInstall('already');
  }).catch(() => {});
}
renderInstall();

// --- açılış --------------------------------------------------------------

applyI18n();
restoreReceivedFiles();
renderTrusted();
renderHistory();
updateNearby();
cleanInbox();
if (location.search.includes('share=1')) {
  history.replaceState(null, '', location.pathname);
  loadShare();
}

// --- hizmet çalışanı -----------------------------------------------------

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

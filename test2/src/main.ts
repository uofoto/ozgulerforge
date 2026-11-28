import './style.css'
type Kind = 'video' | 'image' | 'text'
interface Clip { id: number; track: number; kind: Kind; asset?: number; start: number; dur: number; src: number; text?: string; fade: boolean }
interface Asset { kind: 'video' | 'image'; el: HTMLVideoElement | HTMLImageElement; dur: number; name: string }

const W = 1280, H = 720, PX = 80, TRACK_Y = [8, 72]
const $ = <T extends HTMLElement>(s: string) => document.querySelector(s) as T
const cv = $<HTMLCanvasElement>('#cv'), g = cv.getContext('2d')!
const tl = $('#tl'), inner = $('#inner'), head = $('#head')
cv.width = W; cv.height = H

const assets = new Map<number, Asset>()
let clips: Clip[] = [], t = 0, playing = false, sel = -1, uid = 1, last = 0, onEnd: (() => void) | null = null
const hist: string[] = []

const total = () => clips.reduce((m, c) => Math.max(m, c.start + c.dur), 0)
const fmt = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`
const snap = () => { hist.push(JSON.stringify(clips)); if (hist.length > 50) hist.shift() }
const selected = () => clips.find(c => c.id === sel)
const shiftAfter = (c: Clip, d: number) => clips.forEach(o => { if (o.track === c.track && o.start > c.start && o.id !== c.id) o.start += d })

// ---- Audio (preview + export) ----
let ac: AudioContext | undefined, adest: MediaStreamAudioDestinationNode | undefined
const wired = new Set<HTMLVideoElement>()
function initAudio() {
  ac ??= new AudioContext(); adest ??= ac.createMediaStreamDestination()
  if (ac.state === 'suspended') ac.resume()
  for (const a of assets.values()) if (a.kind === 'video' && !wired.has(a.el as HTMLVideoElement)) {
    const s = ac.createMediaElementSource(a.el as HTMLVideoElement)
    s.connect(ac.destination); s.connect(adest); wired.add(a.el as HTMLVideoElement)
  }
}

// ---- Render ----
const opacity = (c: Clip) => !c.fade ? 1 : Math.max(0, Math.min(1, (t - c.start) / 0.5, (c.start + c.dur - t) / 0.5))
function draw() {
  g.globalAlpha = 1; g.fillStyle = '#000'; g.fillRect(0, 0, W, H)
  for (const c of [...clips].sort((a, b) => a.track - b.track)) {
    if (t < c.start || t >= c.start + c.dur) continue
    g.globalAlpha = opacity(c)
    if (c.kind === 'text') {
      g.fillStyle = '#fff'; g.font = 'bold 96px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
      g.shadowColor = '#000a'; g.shadowBlur = 14; g.fillText(c.text || '', W / 2, H / 2); g.shadowBlur = 0
    } else {
      const e = assets.get(c.asset!)!.el as any, w = e.videoWidth || e.naturalWidth, h = e.videoHeight || e.naturalHeight
      if (!w) continue
      const s = Math.min(W / w, H / h); g.drawImage(e, (W - w * s) / 2, (H - h * s) / 2, w * s, h * s)
    }
  }
  g.globalAlpha = 1
}
function sync() {
  const live = new Set<HTMLVideoElement>()
  for (const c of clips) {
    if (c.kind !== 'video' || t < c.start || t >= c.start + c.dur) continue
    const v = assets.get(c.asset!)!.el as HTMLVideoElement, target = c.src + (t - c.start)
    live.add(v)
    if (Math.abs(v.currentTime - target) > (playing ? 0.3 : 0.03)) v.currentTime = target
    if (playing && v.paused) v.play().catch(() => {})
  }
  for (const a of assets.values()) if (a.kind === 'video' && !live.has(a.el as HTMLVideoElement) && !(a.el as HTMLVideoElement).paused) (a.el as HTMLVideoElement).pause()
  if (!playing) live.forEach(v => v.pause())
}
function ui() { $('#time').textContent = `${fmt(t)} / ${fmt(total())}`; $('#play').textContent = playing ? '❚❚' : '▶' }
function refresh() { sync(); draw(); ui() }
for (const a of ['seeked', 'loadeddata']) document.addEventListener(a, () => { if (!playing) draw() }, true)

// ---- Playback ----
function tick(n: number) {
  if (!playing) return
  t += (n - last) / 1000; last = n
  if (t >= total()) { t = total(); stop(); refresh(); onEnd?.(); return }
  sync(); draw(); ui(); tl.scrollLeft = t * PX
  requestAnimationFrame(tick)
}
function play() { if (!clips.length) return; initAudio(); if (t >= total()) t = 0; playing = true; last = performance.now(); requestAnimationFrame(tick) }
function stop() { playing = false; sync(); ui() }

// ---- Timeline UI ----
function renderTL() {
  const half = tl.clientWidth / 2
  inner.style.width = total() * PX + tl.clientWidth + 'px'
  inner.innerHTML = ''
  for (const c of clips) {
    const d = document.createElement('div')
    d.className = `clip ${c.kind}${c.id === sel ? ' sel' : ''}${c.fade ? ' fade' : ''}`
    d.style.left = half + c.start * PX + 'px'; d.style.width = Math.max(24, c.dur * PX) + 'px'; d.style.top = TRACK_Y[c.track] + 'px'
    d.textContent = c.kind === 'text' ? c.text || '' : assets.get(c.asset!)?.name || ''
    d.onclick = () => { sel = sel === c.id ? -1 : c.id; renderTL() }
    inner.append(d)
  }
  tl.scrollLeft = t * PX
  ui()
}
tl.addEventListener('scroll', () => { if (playing || Math.abs(tl.scrollLeft - t * PX) < 1) return; t = Math.max(0, Math.min(total(), tl.scrollLeft / PX)); refresh() })
head.style.cssText = 'position:absolute;left:50%;top:0;bottom:0;width:2px;background:var(--ac);pointer-events:none'
tl.style.position = 'relative'

// ---- Actions ----
$('#file').addEventListener('change', async e => {
  const input = e.target as HTMLInputElement
  for (const f of Array.from(input.files || [])) {
    const url = URL.createObjectURL(f), id = uid++
    let el: HTMLVideoElement | HTMLImageElement, dur = 5, kind: 'video' | 'image'
    if (f.type.startsWith('video')) {
      kind = 'video'; const v = el = document.createElement('video')
      v.src = url; v.playsInline = true; v.preload = 'auto'
      await new Promise<void>(r => { v.onloadedmetadata = () => r(); v.onerror = () => r() })
      dur = v.duration || 0
    } else {
      kind = 'image'; const im = el = new Image(); im.src = url; await im.decode().catch(() => {})
    }
    if (!dur) continue
    assets.set(id, { kind, el, dur, name: f.name })
    snap(); clips.push({ id: uid++, track: 0, kind, asset: id, start: clips.filter(c => c.track === 0).reduce((m, c) => Math.max(m, c.start + c.dur), 0), dur, src: 0, fade: false })
  }
  input.value = ''; if (ac) initAudio(); renderTL(); refresh()
})
$('#play').onclick = () => playing ? stop() : play()
$('#undo').onclick = () => { const h = hist.pop(); if (h) { clips = JSON.parse(h); t = Math.min(t, total()); renderTL(); refresh() } }
$('#split').onclick = () => {
  const c = selected() ?? clips.find(o => t > o.start && t < o.start + o.dur)
  if (!c || t < c.start + 0.05 || t > c.start + c.dur - 0.05) return
  snap(); const b: Clip = { ...c, id: uid++, start: t, dur: c.start + c.dur - t, src: c.src + (t - c.start) }
  c.dur = t - c.start; clips.push(b); sel = b.id; renderTL(); refresh()
}
$('#trimL').onclick = () => {
  const c = selected(); if (!c || t <= c.start || t >= c.start + c.dur) return
  snap(); const d = t - c.start; c.src += d; c.dur -= d; shiftAfter(c, -d); t = c.start; renderTL(); refresh()
}
$('#trimR').onclick = () => {
  const c = selected(); if (!c || t <= c.start || t >= c.start + c.dur) return
  snap(); const d = c.start + c.dur - t; c.dur -= d; shiftAfter(c, -d); renderTL(); refresh()
}
$('#del').onclick = () => {
  const c = selected(); if (!c) return
  snap(); clips = clips.filter(o => o.id !== c.id); shiftAfter(c, -c.dur); sel = -1; t = Math.min(t, total()); renderTL(); refresh()
}
$('#text').onclick = () => {
  const s = prompt('Metin', 'Başlık'); if (!s) return
  snap(); const c: Clip = { id: uid++, track: 1, kind: 'text', start: t, dur: 3, src: 0, text: s, fade: true }
  clips.push(c); sel = c.id; renderTL(); refresh()
}
$('#fade').onclick = () => { const c = selected(); if (!c) return; snap(); c.fade = !c.fade; renderTL(); refresh() }

// ---- Export (gerçek zamanlı kayıt: tuval + ses -> MP4/WebM) ----
$('#export').onclick = async () => {
  if (!clips.length) return
  stop(); initAudio()
  const mime = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/webm;codecs=vp9,opus', 'video/webm'].find(m => MediaRecorder.isTypeSupported(m))
  if (!mime) { alert('Bu tarayıcı video kaydını desteklemiyor.'); return }
  const stream = cv.captureStream(30); adest!.stream.getAudioTracks().forEach(x => stream.addTrack(x))
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8_000_000 }), parts: Blob[] = []
  rec.ondataavailable = e => e.data.size && parts.push(e.data)
  const stopped = new Promise<void>(r => (rec.onstop = () => r()))
  const busy = $('#busy'); busy.hidden = false; busy.textContent = 'Dışa aktarılıyor… ekranı açık tut'
  t = 0; refresh(); rec.start(1000)
  await new Promise<void>(r => { onEnd = r; play() }); onEnd = null
  rec.stop(); await stopped; busy.hidden = true
  const ext = mime.startsWith('video/mp4') ? 'mp4' : 'webm', a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob(parts, { type: mime })); a.download = `editroom.${ext}`; a.click()
}

if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js')
renderTL(); refresh()

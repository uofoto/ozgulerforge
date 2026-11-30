// Kuyruk araçları (v2.9.0): işlem geçmişi, toplu çıktı klasörleme ve ayrıntılı işlem raporu.
// Dönüştürme motoruna dokunmaz; app.js yalnızca tamamlanan işlemlerin verisini bu modüle verir.
// Geçmiş yalnızca bu cihazın localStorage alanında tutulur (dosya adı, boyut, sonuç). Dosyaların kendisi saklanmaz.

const KEY_HIST = 'kontak.history.v1';
const KEY_PREF = 'kontak.outprefs.v1';
const MAX_RUNS = 60;
const MAX_ENTRIES = 400;

export const FOLDER_MODES = {
  flat: 'Klasörsüz (düz liste)',
  target: 'Hedef biçime göre (PNG/, WebP/ …)',
  kind: 'Dosya türüne göre (Resim/, Video/ …)',
  date: 'Tarihe göre (2026-11-30/ …)',
  source: 'Kaynak dosyaya göre (her kaynak için klasör)',
};
export const OUTCOME_TR = { ok: 'Başarılı', failed: 'Başarısız', cancelled: 'İptal edildi', skipped: 'Atlandı' };
const OUTCOME_ICON = { ok: '✓', failed: '✕', cancelled: '⏹', skipped: '–' };

// ---------- yardımcılar ----------
const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v === true) e.setAttribute(k, '');
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(k));
  return e;
};
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const stamp = d => `${ymd(d)}_${pad(d.getHours())}-${pad(d.getMinutes())}`;
const fmtDate = ts => new Date(ts).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'medium' });
export const fmtSize = n => n < 1024 ? (n || 0) + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : n < 1073741824 ? (n / 1048576).toFixed(1) + ' MB' : (n / 1073741824).toFixed(2) + ' GB';
export const fmtDur = ms => {
  ms = Math.max(0, ms || 0);
  if (ms < 1000) return `${Math.round(ms)} ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)} sn`;
  const m = Math.floor(ms / 60000), s = Math.round((ms % 60000) / 1000);
  return `${m} dk ${s} sn`;
};
const pct = n => `${n > 0 ? '+' : ''}${n.toFixed(1)}%`;
const safeSeg = (s, fb = 'klasor') => {
  s = String(s || '').normalize('NFC').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').replace(/\s+/g, ' ').trim()
    .replace(/\.{2,}/g, '.').replace(/^\.+/, '').replace(/[. ]+$/, '').slice(0, 60);
  return s || fb;
};
const safeFile = s => String(s || 'dosya').replace(/[\\/\u0000-\u001f]/g, '_');

export function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = el('a', { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

// ---------- tercihler ----------
const DEFAULT_PREFS = { folderMode: 'flat', useRoot: false, rootName: '', withReport: false };
export function loadPrefs() {
  try {
    const m = { ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem(KEY_PREF) || '{}') };
    if (!FOLDER_MODES[m.folderMode]) m.folderMode = 'flat';
    return m;
  } catch { return { ...DEFAULT_PREFS }; }
}
export function savePrefs(p) { try { localStorage.setItem(KEY_PREF, JSON.stringify(p)); } catch {} }

// ---------- işlem (run) kaydı ----------
export function newRun(o) {
  return {
    id: 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    kind: o.kind, startedAt: Date.now(), endedAt: null, state: 'running',
    targetLabel: o.targetLabel, lossless: !!o.lossless, preset: o.preset || null,
    verify: !!o.verify, engine: o.engine || '', pausedMs: 0, pauseCount: 0, entries: [],
  };
}

function verdictOf(r) {
  const p = r.plan, v = r.verify;
  if (!p.exact) return { code: 'lossy', text: 'Kayıplı dönüşüm (bit-bit aynı değil)' };
  if (v?.error) return { code: 'failed', text: 'Doğrulama yapılamadı: ' + v.error };
  if (v?.skipped) return { code: 'unverified', text: 'Doğrulanamadı: ' + v.skipped };
  if (v) {
    return v.ok && v.audioOk
      ? { code: 'exact', text: `Bit-bit doğrulandı (${v.frames} kare${v.audioChecked ? ', ses akışı' : ''})` }
      : { code: 'mismatch', text: `Fark bulundu: kaynak ${v.frames} kare, çıktı ${v.outFrames} kare` };
  }
  return { code: 'unverified', text: 'Doğrulama kapalıydı' };
}
const VERIFY_TR = { exact: 'bit-bit doğrulandı', lossy: 'kayıplı', unverified: 'doğrulanmadı', failed: 'doğrulama hatası', mismatch: 'fark bulundu' };

// it.outcome: 'ok' | 'failed' | 'cancelled' | 'skipped' (app.js belirler). note: sıradayken iptal gibi nedenler.
export function entryFromItem(it, t, kindTr, note) {
  const outcome = it.outcome || 'failed';
  const r = outcome === 'ok' ? (it.results || []).find(x => x.targetId === t.id) : null;
  const vs = it.info?.streams?.find(s => s.type === 'video' && !s.attached);
  const e = {
    name: it.origName || it.file?.name || 'dosya', kind: kindTr[it.kind] || '',
    dims: vs && vs.width && vs.height ? `${vs.width}×${vs.height}` : '',
    srcSize: it.origSize || it.file?.size || 0, outcome,
    targetId: t.id, targetLabel: t.label, lossless: !!t.lossless,
    attempt: it.attempts?.[t.id] || 0, error: outcome === 'ok' ? null : (note || it.error || null),
    durationMs: 0,
  };
  if (r) {
    Object.assign(e, {
      outName: r.name, outSize: r.size, durationMs: Math.round(r.durationMs || 0), verify: verdictOf(r),
      warnings: [...(r.plan.warnings || [])], notes: [...(r.plan.notes || [])], summary: r.plan.summary || '',
      frameCount: r.plan.frameCount || null,
    });
  } else if (!note) e.durationMs = Math.round(it.elapsedMs || 0);
  return e;
}

export function summarize(run) {
  const c = { ok: 0, failed: 0, cancelled: 0, skipped: 0 };
  const v = { exact: 0, lossy: 0, unverified: 0, failed: 0, mismatch: 0 };
  let src = 0, out = 0;
  for (const e of run.entries) {
    c[e.outcome] = (c[e.outcome] || 0) + 1;
    if (e.outcome === 'ok') { src += e.srcSize; out += e.outSize; v[e.verify.code]++; }
  }
  const end = run.endedAt || Date.now();
  return {
    total: run.entries.length, ...c, src, out, v,
    deltaPct: src ? ((out - src) / src) * 100 : 0,
    wallMs: Math.max(0, end - run.startedAt - run.pausedMs),
  };
}

// ---------- rapor biçimleri ----------
const runTitle = run => run.kind === 'retry' ? 'Yeniden deneme' : 'Toplu dönüştürme';
const stateTr = run => run.state === 'cancelled' ? 'Kullanıcı tarafından iptal edildi' : run.state === 'running' ? 'Sürüyor' : 'Tamamlandı';

export function reportText(run) {
  const s = summarize(run), L = [];
  L.push('KONTAK STUDIO — İŞLEM RAPORU', '='.repeat(34));
  L.push(`Rapor no     : ${run.id}`);
  L.push(`İşlem        : ${runTitle(run)} — ${stateTr(run)}`);
  L.push(`Başlangıç    : ${fmtDate(run.startedAt)}`);
  if (run.endedAt) L.push(`Bitiş        : ${fmtDate(run.endedAt)}`);
  L.push(`Süre         : ${fmtDur(s.wallMs)}${run.pauseCount ? ` (duraklatma: ${run.pauseCount} kez, ${fmtDur(run.pausedMs)} hariç tutuldu)` : ''}`);
  L.push(`Hedef        : ${run.targetLabel}${run.lossless ? ' (kayıpsız)' : ' (kayıplı hedef içerir)'}`);
  L.push(`Doğrulama    : ${run.verify ? 'açık' : 'kapalı'}${run.engine ? ` · Motor: ffmpeg ${run.engine.replace('version ', '')}` : ''}`);
  L.push(`Sonuç        : ${s.total} dosya → ${s.ok} başarılı, ${s.failed} başarısız, ${s.cancelled} iptal, ${s.skipped} atlandı`);
  if (s.ok) {
    L.push(`Boyut        : kaynak ${fmtSize(s.src)} → çıktı ${fmtSize(s.out)} (${pct(s.deltaPct)})`);
    L.push(`Doğrulama özeti: ${Object.entries(s.v).filter(([, n]) => n).map(([k, n]) => `${n} ${VERIFY_TR[k]}`).join(', ') || '—'}`);
  }
  L.push('', 'DOSYALAR', '-'.repeat(34));
  run.entries.forEach((e, i) => {
    L.push(`${i + 1}. ${e.name}${e.outName ? ' → ' + e.outName : ''}  [${OUTCOME_TR[e.outcome]}]`);
    L.push(`   ${[e.kind, e.dims, 'hedef ' + e.targetLabel, e.attempt > 1 ? `${e.attempt}. deneme` : ''].filter(Boolean).join(' · ')}`);
    if (e.outcome === 'ok') {
      const d = e.srcSize ? pct(((e.outSize - e.srcSize) / e.srcSize) * 100) : '';
      L.push(`   ${fmtSize(e.srcSize)} → ${fmtSize(e.outSize)} (${d}) · ${fmtDur(e.durationMs)}${e.summary ? ' · ' + e.summary : ''}`);
      L.push(`   Doğrulama: ${e.verify.text}`);
      (e.warnings || []).forEach(w => L.push(`   ! ${w}`));
      (e.notes || []).forEach(n => L.push(`   • ${n}`));
    } else if (e.error) L.push(`   Neden: ${e.error}`);
  });
  L.push('', 'Not: “Bit-bit doğrulandı”, çözülen görüntü/ses akışlarının özetlerini karşılaştırır; kapsayıcı metadata, altyazı veya dosyanın tamamının aynı kaldığını tek başına kanıtlamaz.');
  return L.join('\n');
}

export const reportJSON = runs => JSON.stringify({ generator: 'Kontak Studio', runs: [].concat(runs).map(r => ({ ...r, summary: summarize(r) })) }, null, 2);

export function reportCSV(runs) {
  const cell = v => {
    let s = v == null ? '' : String(v);
    if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = "'" + s; // hesap tablosu formül enjeksiyonuna karşı
    return /[;"\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const head = ['Rapor no', 'Başlangıç', 'Kaynak dosya', 'Tür', 'Piksel', 'Kaynak bayt', 'Hedef', 'Sonuç', 'Çıktı dosyası', 'Çıktı bayt', 'Fark %', 'Süre ms', 'Doğrulama', 'Deneme', 'Uyarılar', 'Hata'];
  const rows = [head];
  for (const run of [].concat(runs)) for (const e of run.entries) {
    rows.push([run.id, fmtDate(run.startedAt), e.name, e.kind, e.dims, e.srcSize, e.targetLabel, OUTCOME_TR[e.outcome],
      e.outName || '', e.outSize ?? '', e.outcome === 'ok' && e.srcSize ? (((e.outSize - e.srcSize) / e.srcSize) * 100).toFixed(1) : '',
      e.durationMs, e.verify?.text || '', e.attempt, (e.warnings || []).join(' | '), e.error || '']);
  }
  return '﻿' + rows.map(r => r.map(cell).join(';')).join('\r\n');
}

// ---------- toplu çıktı klasörleme (ZIP) ----------
export function samplePath(prefs) {
  const dir = { flat: '', target: 'PNG', kind: 'Resim', date: ymd(new Date()), source: 'foto' }[prefs.folderMode];
  const root = prefs.useRoot ? safeSeg(prefs.rootName || 'kontak-' + stamp(new Date())) : '';
  return [root, dir, 'foto.png'].filter(Boolean).join('/');
}

export function buildZipEntries(items, prefs, byId, kindTr, runs) { // dönüş: { entries, zipName, results }
  const root = prefs.useRoot ? safeSeg(prefs.rootName || 'kontak-' + stamp(new Date())) : '';
  const used = new Set(), entries = [];
  const uniq = path => {
    if (!used.has(path.toLowerCase())) { used.add(path.toLowerCase()); return path; }
    const slash = path.lastIndexOf('/'), dot = path.lastIndexOf('.');
    const cut = dot > slash ? dot : path.length;
    let n = 2, q;
    do { q = `${path.slice(0, cut)}-${n++}${path.slice(cut)}`; } while (used.has(q.toLowerCase()));
    used.add(q.toLowerCase()); return q;
  };
  for (const it of items) for (const r of it.results || []) {
    if (!r.blob) continue; // bellekten bırakılmış (daha önce indirilmiş) çıktı
    const t = byId[r.targetId];
    let dir = '';
    if (prefs.folderMode === 'target') dir = safeSeg(t?.label || r.targetId);
    else if (prefs.folderMode === 'kind') dir = safeSeg(kindTr[it.kind] || 'Diğer');
    else if (prefs.folderMode === 'date') dir = ymd(new Date(r.doneAt || Date.now()));
    else if (prefs.folderMode === 'source') dir = safeSeg((it.origName || it.file?.name || 'dosya').replace(/\.[^.]+$/, ''));
    entries.push({ name: uniq([root, dir, safeFile(r.name)].filter(Boolean).join('/')), data: r.blob });
  }
  if (prefs.withReport && runs?.length) {
    const enc = new TextEncoder();
    entries.push({ name: uniq([root, 'rapor.txt'].filter(Boolean).join('/')), data: enc.encode(runs.map(reportText).join('\n\n\n')) });
    entries.push({ name: uniq([root, 'rapor.csv'].filter(Boolean).join('/')), data: enc.encode(reportCSV(runs)) });
  }
  return { entries, zipName: (root || 'kontak-studio-cikti') + '.zip', results: items.flatMap(i => (i.results || []).filter(r => r.blob)) };
}

// ---------- geçmiş ----------
export function loadHistory() {
  try { const a = JSON.parse(localStorage.getItem(KEY_HIST) || '[]'); return Array.isArray(a) ? a : []; } catch { return []; }
}
function saveHistory(a) {
  for (let n = a.length; ; n = Math.floor(n / 2)) {
    try { localStorage.setItem(KEY_HIST, JSON.stringify(a.slice(0, n))); return true; } catch {}
    if (n === 0) return false;
  }
}
export function addRunToHistory(run) {
  if (!run.entries.length) return;
  const copy = { ...run, entries: run.entries.slice(0, MAX_ENTRIES), truncated: run.entries.length > MAX_ENTRIES };
  saveHistory([copy, ...loadHistory().filter(r => r.id !== run.id)].slice(0, MAX_RUNS));
}

// ---------- arayüz: ortak satır, rapor paneli, geçmiş penceresi ----------
function entryRow(e) {
  const sub = e.outcome === 'ok'
    ? `${fmtSize(e.srcSize)} → ${fmtSize(e.outSize)}${e.srcSize ? ' (' + pct(((e.outSize - e.srcSize) / e.srcSize) * 100) + ')' : ''} · ${fmtDur(e.durationMs)} · ${e.verify.text}`
    : (e.error || OUTCOME_TR[e.outcome]);
  return el('li', { class: 'rr-row o-' + e.outcome },
    el('span', { class: 'rr-ico', 'aria-hidden': 'true' }, OUTCOME_ICON[e.outcome]),
    el('div', { class: 'rr-main' },
      el('strong', {}, e.name, e.outName ? ' → ' + e.outName : ''),
      el('small', {}, [e.kind, e.dims, e.targetLabel, e.attempt > 1 ? `${e.attempt}. deneme` : ''].filter(Boolean).join(' · ')),
      el('small', { class: e.outcome === 'ok' ? '' : 'rr-err' }, sub),
      ...(e.warnings || []).map(w => el('small', { class: 'rr-warn' }, '! ' + w))),
    el('span', { class: 'rr-tag' }, OUTCOME_TR[e.outcome]));
}
function statChip(label, value, cls = '') { return el('div', { class: 'rr-stat ' + cls }, el('strong', {}, String(value)), el('span', {}, label)); }
function exportButtons(runs, baseName) {
  const arr = [].concat(runs);
  const txt = () => arr.map(reportText).join('\n\n\n');
  return el('div', { class: 'rr-btns' },
    el('button', {
      type: 'button', class: 'btn small', onclick: async ev => {
        const b = ev.currentTarget;
        try { await navigator.clipboard.writeText(txt()); b.textContent = 'Kopyalandı ✓'; } catch { b.textContent = 'Kopyalanamadı'; }
        setTimeout(() => { b.textContent = 'Raporu kopyala'; }, 1800);
      },
    }, 'Raporu kopyala'),
    el('button', { type: 'button', class: 'btn small', onclick: () => saveBlob(new Blob([txt()], { type: 'text/plain;charset=utf-8' }), baseName + '.txt') }, 'TXT indir'),
    el('button', { type: 'button', class: 'btn small', onclick: () => saveBlob(new Blob([reportCSV(arr)], { type: 'text/csv;charset=utf-8' }), baseName + '.csv') }, 'CSV indir'),
    el('button', { type: 'button', class: 'btn small', onclick: () => saveBlob(new Blob([reportJSON(arr)], { type: 'application/json' }), baseName + '.json') }, 'JSON indir'));
}

export function renderRunReport(run, ctx) {
  const box = document.getElementById('runReport');
  if (!box) return;
  if (!run) { box.hidden = true; box.replaceChildren(); return; }
  const s = summarize(run);
  const bad = s.failed + s.cancelled + s.skipped;
  const vtxt = Object.entries(s.v).filter(([, n]) => n).map(([k, n]) => `${n} ${VERIFY_TR[k]}`).join(' · ');
  box.hidden = false;
  box.className = 'run-report ' + (s.failed ? 'has-bad' : run.state === 'cancelled' ? 'has-warn' : 'all-ok');
  box.replaceChildren(...[
    el('header', { class: 'rr-head' },
      el('div', {}, el('h2', {}, 'İşlem raporu'), el('small', {}, `${runTitle(run)} · ${stateTr(run)} · ${fmtDate(run.startedAt)}`)),
      el('span', { class: 'rr-badge' }, s.failed ? `${s.failed} hata` : run.state === 'cancelled' ? 'iptal edildi' : 'sorunsuz')),
    el('div', { class: 'rr-stats' },
      statChip('toplam', s.total), statChip('başarılı', s.ok, 'ok'), statChip('başarısız', s.failed, s.failed ? 'bad' : ''),
      statChip('iptal / atlanan', s.cancelled + s.skipped, s.cancelled + s.skipped ? 'warn' : ''),
      statChip('süre', fmtDur(s.wallMs))),
    s.ok ? el('p', { class: 'rr-line' }, `Kaynak ${fmtSize(s.src)} → çıktı ${fmtSize(s.out)} (${pct(s.deltaPct)})`, vtxt ? ` · Doğrulama: ${vtxt}` : '') : null,
    run.pauseCount ? el('p', { class: 'rr-line' }, `Duraklatma: ${run.pauseCount} kez (${fmtDur(run.pausedMs)} süreye dahil değil)`) : null,
    el('details', { class: 'rr-details', open: bad > 0 }, el('summary', {}, `Dosya ayrıntıları (${s.total})`),
      el('ul', { class: 'rr-list' }, run.entries.map(entryRow))),
    el('div', { class: 'rr-foot' },
      exportButtons(run, 'kontak-rapor-' + stamp(new Date(run.startedAt))),
      s.failed ? el('button', { type: 'button', class: 'btn small primary', onclick: () => ctx.retryFailed?.() }, `Başarısızları yeniden dene (${s.failed})`) : null),
    el('p', { class: 'rr-note' }, 'Bu rapor cihazında “İşlem geçmişi” içine de kaydedildi. Doğrulama yalnızca çözülen görüntü/ses akışlarını karşılaştırır; metadata veya altyazı aynılığını kanıtlamaz.')].filter(Boolean));
}

export function openHistory() {
  const modal = document.getElementById('legalModal'), title = document.getElementById('modalTitle'), body = document.getElementById('modalBody');
  if (!modal || !title || !body) return;
  let onlyBad = false;
  const draw = () => {
    const runs = loadHistory();
    const shown = onlyBad ? runs.filter(r => r.entries.some(e => e.outcome !== 'ok')) : runs;
    title.textContent = 'İşlem geçmişi';
    const top = el('div', { class: 'hist-top' },
      el('label', { class: 'check' }, el('input', { type: 'checkbox', checked: onlyBad, onchange: e => { onlyBad = e.target.checked; draw(); } }), 'Yalnızca sorunlu işlemler'),
      runs.length ? exportButtons(runs, 'kontak-gecmis') : null,
      runs.length ? el('button', {
        type: 'button', class: 'btn small ghost', onclick: () => { if (confirm('Tüm işlem geçmişi bu cihazdan silinsin mi?')) { saveHistory([]); draw(); } },
      }, 'Geçmişi temizle') : null);
    const list = el('div', { class: 'hist-list' });
    if (!shown.length) list.append(el('p', { class: 'hist-empty' }, runs.length ? 'Bu süzgece uyan işlem yok.' : 'Henüz kayıtlı işlem yok. Bir dönüştürme bittiğinde burada görünür.'));
    for (const run of shown) {
      const s = summarize(run);
      list.append(el('details', { class: 'hist-run' },
        el('summary', {},
          el('strong', {}, fmtDate(run.startedAt)), ' · ', run.targetLabel, ' · ',
          `${s.total} dosya`, s.failed ? ` · ${s.failed} hata` : '', s.cancelled ? ` · ${s.cancelled} iptal` : '', run.state === 'cancelled' ? ' · iptal edildi' : ''),
        el('p', { class: 'rr-line' }, `${runTitle(run)} · süre ${fmtDur(s.wallMs)}${s.ok ? ` · ${fmtSize(s.src)} → ${fmtSize(s.out)} (${pct(s.deltaPct)})` : ''}${run.truncated ? ' · ilk ' + MAX_ENTRIES + ' dosya kayıtlı' : ''}`),
        el('ul', { class: 'rr-list' }, run.entries.map(entryRow)),
        el('div', { class: 'rr-foot' },
          exportButtons(run, 'kontak-rapor-' + stamp(new Date(run.startedAt))),
          el('button', { type: 'button', class: 'btn small ghost', onclick: () => { saveHistory(loadHistory().filter(r => r.id !== run.id)); draw(); } }, 'Bu kaydı sil'))));
    }
    body.replaceChildren(top, list,
      el('p', { class: 'rr-note' }, `Geçmiş yalnızca bu cihazın tarayıcı deposunda tutulur (en fazla ${MAX_RUNS} işlem); dosya adı, boyut ve sonuç bilgisi içerir, dosyaların kendisini içermez.`));
  };
  draw();
  modal.showModal();
}

// ---------- başlatma: çıktı ayarları formu + geçmiş düğmesi ----------
export function initQueueTools() {
  document.getElementById('historyTop')?.addEventListener('click', openHistory);
  const mode = document.getElementById('optFolder'), useRoot = document.getElementById('optUseRoot'),
    root = document.getElementById('optRootName'), rep = document.getElementById('optWithReport'),
    sum = document.getElementById('outSummary'), prev = document.getElementById('optPreview');
  if (!mode) return;
  for (const [k, v] of Object.entries(FOLDER_MODES)) mode.append(el('option', { value: k }, v));
  const p = loadPrefs();
  mode.value = p.folderMode; useRoot.checked = p.useRoot; root.value = p.rootName; rep.checked = p.withReport;
  const sync = () => {
    const cur = { folderMode: mode.value, useRoot: useRoot.checked, rootName: root.value.trim(), withReport: rep.checked };
    root.disabled = !cur.useRoot;
    savePrefs(cur);
    if (prev) prev.textContent = 'ZIP içindeki örnek yol: ' + samplePath(cur) + (cur.withReport ? ' (+ rapor.txt, rapor.csv)' : '');
    if (sum) sum.textContent = FOLDER_MODES[cur.folderMode].split(' (')[0] + (cur.useRoot ? ' · ana klasör' : '') + (cur.withReport ? ' · rapor ekli' : '');
  };
  [mode, useRoot, rep].forEach(n => n.addEventListener('change', sync));
  root.addEventListener('input', sync);
  sync();
}

// Sağlayıcı hata yanıtından kota/limit bilgisini çıkarır ve sıfırlanma zamanını hesaplar. Saf fonksiyonlar.

export function nextPacificMidnight(now) {
  now = now || new Date();
  const fmt = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const p = {};
  fmt.formatToParts(now).forEach(x => { p[x.type] = x.value; });
  const secs = (Number(p.hour) % 24) * 3600 + Number(p.minute) * 60 + Number(p.second);
  return now.getTime() + (86400 - secs) * 1000;
}
export function nextUtcMidnight(now) {
  const d = now || new Date();
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
}
export function parseRetrySeconds(v) {
  const value = String(v || '').trim();
  if (/^\d+(?:\.\d+)?$/.test(value)) {
    const n = Math.ceil(Number(value));
    return Number.isFinite(n) && n >= 0 ? n : null;
  }
  const m = /^(?:(\d+(?:\.\d+)?)h)?(?:(\d+(?:\.\d+)?)m)?(?:(\d+(?:\.\d+)?)s)?$/.exec(value);
  if (!m || (!m[1] && !m[2] && !m[3])) return null;
  const n = Math.ceil(Number(m[1] || 0) * 3600 + Number(m[2] || 0) * 60 + Number(m[3] || 0));
  return Number.isFinite(n) && n >= 0 ? n : null;
}
export function detectQuotaInfo(errData, headers, isOR, modelLabel, providerId) {
  const err = (errData && errData.error) || {};
  const details = Array.isArray(err.details) ? err.details : [];
  let retrySec = null, daily = false;
  details.forEach(d => {
    const t = String((d && d['@type']) || '');
    if (/RetryInfo/.test(t)) { const s = parseRetrySeconds(d.retryDelay); if (s != null) retrySec = s; }
    if (/QuotaFailure/.test(t) && Array.isArray(d.violations)) {
      d.violations.forEach(v => { if (/PerDay|daily/i.test(String(v.quotaId || '') + ' ' + String(v.quotaMetric || ''))) daily = true; });
    }
  });
  const msg = String(err.message || (errData && errData.message) || '');
  if (!daily && /per[ -]day|daily|günlük/i.test(msg)) daily = true;
  const hget = (n) => { try { return headers && headers.get ? headers.get(n) : null; } catch (_) { return null; } };
  const ra = hget('retry-after');
  if (retrySec == null && ra) retrySec = parseRetrySeconds(ra);
  const groqReset = providerId === 'groq' ? hget('x-ratelimit-reset-requests') : null;
  let groqResetAt = null;
  if (groqReset) {
    const seconds = parseRetrySeconds(groqReset);
    if (seconds != null) {
      retrySec = seconds;
      daily = true;
      groqResetAt = Date.now() + seconds * 1000;
    }
  }
  const md = err.metadata && err.metadata.headers;
  const orReset = (md && (md['X-RateLimit-Reset'] || md['x-ratelimit-reset'])) || hget('x-ratelimit-reset');
  let resetAt = null, approx = false;
  if (orReset && /^\d{10,}$/.test(String(orReset))) {
    let ts = Number(orReset);
    if (ts < 1e12) ts *= 1000;
    if (Number.isFinite(ts) && ts > Date.now()) resetAt = ts;
  }
  if (!resetAt && Number.isFinite(groqResetAt)) resetAt = groqResetAt;
  if (!resetAt && daily) resetAt = isOR ? nextUtcMidnight() : nextPacificMidnight();
  if (!resetAt && retrySec != null && Number.isFinite(retrySec)) resetAt = Date.now() + retrySec * 1000;
  if (!resetAt || !Number.isFinite(resetAt) || resetAt <= Date.now()) {
    resetAt = Date.now() + 60000;
    approx = true;
  }
  return { resetAt, daily, approx, model: modelLabel || '', provider: providerId || (isOR ? 'openrouter' : 'gemini') };
}

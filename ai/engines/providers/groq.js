// Groq OpenAI-uyumlu Chat Completions sağlayıcısı + Tavily Web Arama desteği.
import { DATA_URL } from '../media.js';

function extractSearchQuery(hist) {
  const userMsgs = (hist || [])
    .filter(item => item && item.role === 'user' && typeof item.msgText === 'string' && item.msgText.trim())
    .map(item => item.msgText.trim());

  if (!userMsgs.length) return '';
  const last = userMsgs[userMsgs.length - 1];
  // Son mesaj çok kısaysa ("2026 yılına ait", "detay ver" gibi) bir önceki kullanıcı sorusuyla birleştir
  if (last.length < 35 && userMsgs.length > 1) {
    return `${userMsgs[userMsgs.length - 2]} ${last}`.slice(0, 300);
  }
  return last.slice(0, 300);
}

export function isImageSearchQuery(query = '') {
  const text = String(query || '').toLocaleLowerCase('tr-TR');
  const asksForImage = /\b(?:fotoğraf(?:lar|ı|ları)?|resim(?:ler|i|leri)?|görsel(?:ler|i|leri)?|image(?:s)?|photo(?:s)?|picture(?:s)?)\b/i.test(text);
  const asksToFindOrShow = /\b(?:göster|bul|ara|getir|görebilir(?:misin)?|bulabilir(?:misin)?|show|find|search)\b/i.test(text);
  return asksForImage && asksToFindOrShow;
}

async function fetchTavilyContext(query, proxyUrl, includeImages = false) {
  if (!query || !proxyUrl) return { error: 'Sorgu veya proxy adresi eksik.' };
  const endpoint = proxyUrl.replace(/\/$/, '');
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      provider: 'tavily',
      query,
      maxResults: 5,
      includeImages: includeImages === true
    })
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    return { error: `HTTP ${res.status} ${errText.slice(0, 120)}` };
  }
  const data = await res.json();
  const results = Array.isArray(data?.results) ? data.results : [];
  const images = includeImages && Array.isArray(data?.images)
    ? data.images.map((image) => {
        const url = String(image?.url || '').trim();
        try {
          const parsed = new URL(url);
          if (!['http:', 'https:'].includes(parsed.protocol)) return null;
          return { url: parsed.href, description: String(image?.description || '').trim().slice(0, 180) };
        } catch { return null; }
      }).filter(Boolean).slice(0, 6)
    : [];
  if (!results.length && !images.length) return { error: 'Tavily sonuç döndürmedi.' };

  // If the user names a domain, keep only results from that exact domain.
  const requestedDomain = (query.match(/(?:https?:\/\/)?(?:www\.)?([a-z0-9-]+(?:\.[a-z0-9-]+)+(?:\.[a-z]{2,})?)/i) || [])[1]?.toLowerCase();
  let candidates = results.map((r, idx) => {
    const title = String(r?.title || `Kaynak ${idx + 1}`);
    const url = String(r?.url || '');
    const content = String(r?.content || '').trim().slice(0, 400);
    let host = '';
    try { host = new URL(url).hostname.toLowerCase().replace(/^www\./, ''); } catch {}
    return { title, url, content, host };
  }).filter(r => /^https?:\/\//.test(r.url));

  if (requestedDomain) {
    candidates = candidates.filter(r => r.host === requestedDomain || r.host.endsWith('.' + requestedDomain));
  } else {
    const stop = new Set(['incele','ara','araştır','hakkında','nedir','nasıl','bilgi','ver','lütfen','için','ile','ve','the','for','about','what','how']);
    const terms = [...new Set((query.toLocaleLowerCase('tr-TR').match(/[\p{L}\p{N}]{3,}/gu) || []).filter(t => !stop.has(t)))];
    if (terms.length) {
      candidates = candidates.map(r => {
        const title = r.title.toLocaleLowerCase('tr-TR');
        const body = (r.content + ' ' + r.host).toLocaleLowerCase('tr-TR');
        const score = terms.reduce((n, term) => n + (title.includes(term) ? 3 : 0) + (r.host.includes(term) ? 4 : 0) + (body.includes(term) ? 1 : 0), 0);
        return { ...r, score };
      }).filter(r => r.score > 0).sort((a, b) => b.score - a.score);
    }
  }

  const sources = [];
  const lines = candidates.slice(0, 5).map((r, idx) => {
    if (!sources.some(s => s.uri === r.url)) sources.push({ uri: r.url, title: r.title });
    return `[${idx + 1}] ${r.title} (${r.url})\n${r.content}`;
  });
  if (!lines.length && !images.length) return { error: 'Sorguyla yeterince ilişkili web sonucu bulunamadı.' };
  // Görsel servisi bağımsız sonuç döndürürse de görsel URL'leri kaynak olarak kalır.
  if (!sources.length) images.forEach(image => sources.push({ uri: image.url, title: image.description || 'Tavily görsel sonucu' }));
  return {
    contextText: lines.length
      ? `Güncel Web Arama Sonuçları ("${query}"):\n\n${lines.join('\n\n')}`
      : `Tavily görsel araması "${query}" için fotoğraf sonuçları döndürdü. Görsel sonuçlarını yanıtın yanında göster; metin kaynağı yoksa bunu belirt.`,
    sources,
    images
  };
}

export const groq = {
  id: 'groq',
  buildMessages(hist, model) {
    const messages = [];
    for (const h of hist) {
      const parts = [];
      if (h.msgText) parts.push({ type: 'text', text: h.msgText });
      if (model.vision) (h.images || []).forEach(img => {
        const match = img.dataUrl && img.dataUrl.match(DATA_URL);
        if (match) parts.push({ type: 'image_url', image_url: { url: img.dataUrl } });
      });
      if (parts.length) messages.push({ role: h.role === 'assistant' ? 'assistant' : 'user', content: parts.length === 1 && parts[0].type === 'text' ? parts[0].text : parts });
    }
    return messages;
  },
  async buildBody({ model, hist, systemText, webOn, proxyUrl }) {
    const todayStr = new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
    const messages = [
      { role: 'system', content: `${systemText}\nBugünün tarihi: ${todayStr}.` },
      ...this.buildMessages(hist, model)
    ];
    let tavilySources = [];
    let tavilyImages = [];

    if (webOn && proxyUrl) {
      const query = extractSearchQuery(hist);
      try {
        const tavilyData = await fetchTavilyContext(query, proxyUrl, isImageSearchQuery(query));
        if (tavilyData && tavilyData.contextText) {
          tavilySources = tavilyData.sources || [];
          tavilyImages = tavilyData.images || [];
          messages.push({
            role: 'system',
            content:
              `${tavilyData.contextText}\n\n` +
              `Yukarıdaki güncel web sonuçlarını kullanarak yanıt ver. Bugünün tarihi ${todayStr}'dir; 2026 yılı içinde bulunduğumuz yıldır, asla "henüz gerçekleşmedi" deme. Kaynakta olmayan tarih veya kesin sayı uydurma.`
          });
        } else {
          messages.push({
            role: 'system',
            content: `Bugünün tarihi ${todayStr}'dir. Web araması başarısız oldu. Hata detayı: "${tavilyData?.error || 'bilinmeyen'}". Kullanıcıya bu hata detayını aynen ilet; 2026 yılını gelecekte sanma.`
          });
        }
      } catch (e) {
        messages.push({
          role: 'system',
          content: `Bugünün tarihi ${todayStr}'dir. Web araması sırasında bağlantı hatası oluştu. Hata detayı: "${e.message}". Bunu kullanıcıya açıkça belirt.`
        });
      }
    }

    const payload = {
      model: model.model,
      stream: true,
      temperature: model.temperature,
      messages
    };

    const jsonBody = !proxyUrl
      ? JSON.stringify(payload)
      : JSON.stringify({
          provider: 'groq',
          model: model.model,
          body: payload
        });

    return { body: jsonBody, sources: tavilySources, images: tavilyImages };
  },
  endpoint(model, proxyUrl) {
    if (proxyUrl) return proxyUrl.replace(/\/$/, '');
    return 'https://api.groq.com/openai/v1/chat/completions';
  },
  checkAuth(creds, proxyUrl) {
    if (!proxyUrl && !creds.groqKey) throw Object.assign(new Error('Groq API anahtarı eksik.'), { kind: 'auth' });
  },
  headers(creds, proxyUrl) {
    if (proxyUrl) return { 'Content-Type': 'application/json' };
    return { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + creds.groqKey };
  },
  handleEvent(parsed, acc, emit) {
    const ch = parsed.choices && parsed.choices[0];
    if (!ch) return;
    if (ch.finish_reason === 'length') acc.finishReason = 'MAX_TOKENS';
    const delta = ch.delta || {};
    if (Array.isArray(delta.annotations)) delta.annotations.forEach(a => {
      const u = a && (a.url_citation || a);
      if (u && /^https?:\/\//.test(u.url || '') && !acc.sources.some(x => x.uri === u.url)) acc.sources.push({ uri: u.url, title: u.title || u.url });
    });
    if (typeof delta.content === 'string' && delta.content) emit(delta.content);
  }
};

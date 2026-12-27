/* Fotoğraf Ustası — Gelişmiş AI Düzenleme Motoru (v2)
   app.js içindeki buildGeminiEditPrompt() ve applyGeminiEdit() fonksiyonlarının
   ChatGPT / Gemini kalitesinde sanat yönetmeni prompt'ları ve ham fotoğraf gönderimiyle
   çalışan güncellenmiş sürümü.
*/

const AI_SYSTEM_DIRECTIVE = `You are a master fine-art photographer, colorist, and digital darkroom retoucher.
When editing the provided photograph:
- Preserve exact composition, camera angle, framing, subject identity, facial geometry, and natural environmental structures.
- NEVER apply a plastic, over-smoothed, AI-generated, or HDR-halo look. Keep authentic film/sensor grain, natural skin pores, bark, leaf, and rock micro-textures.
- Create cohesive, gallery-grade tonal separation: deep controlled shadows, luminous yet unclipped highlights, and harmonious color grading.
- Never invent extra objects, text, borders, watermarks, or crops. Return ONLY the edited image.`;

function buildGeminiEditPromptV2(userPrompt, hasMask) {
  const normalized = String(userPrompt)
    .toLocaleLowerCase('tr')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replaceAll('ı', 'i');

  const asksForWater = /\b(tul|ipek|ipeksi|selale|suya|uzun pozlama|long exposure)\b/.test(normalized);
  if (asksForWater) {
    const target = hasMask
      ? 'Image 2 is a grayscale selection mask: white pixels mark the exact water area to edit; black pixels must remain completely untouched.'
      : 'Identify ONLY actual flowing water and waterfall surfaces; never mistake sky, haze, or wet rock for water.';
    return `${AI_SYSTEM_DIRECTIVE}
Specific Request: ${JSON.stringify(userPrompt)}
Masking Rule: ${target}
Water Technique: Transform the water into smooth, silky long-exposure ribbons with coherent directional flow, layered fine luminous streaks, and soft milky highlights while preserving crisp rocks, trees, and shoreline edges.`;
  }

  if (/\b(sis|pus|orman|mist|fog)\b/.test(normalized)) {
    return `${AI_SYSTEM_DIRECTIVE}
Specific Request: ${JSON.stringify(userPrompt)}
Atmosphere Technique: Add natural, layered atmospheric mist with authentic aerial perspective and soft light falloff between foreground and background planes. Keep foreground subjects crisp and rich in contrast; avoid a flat white wash.`;
  }

  if (/\b(altin saat|golden hour|gun batimi|sunset)\b/.test(normalized)) {
    return `${AI_SYSTEM_DIRECTIVE}
Specific Request: ${JSON.stringify(userPrompt)}
Lighting Technique: Re-interpret lighting with soft, directional golden hour warmth, delicate long shadows, warm amber highlights, and controlled sky dynamics without clipping.`;
  }

  if (/\b(siyah beyaz|siyah-beyaz|monochrome|b&w|belgesel)\b/.test(normalized)) {
    return `${AI_SYSTEM_DIRECTIVE}
Specific Request: ${JSON.stringify(userPrompt)}
Monochrome Technique: Convert to a timeless silver-gelatin documentary black and white photograph with deep velvety blacks, luminous highlights, rich midtone micro-contrast, and subtle organic grain.`;
  }

  return `${AI_SYSTEM_DIRECTIVE}
Specific Request: ${JSON.stringify(userPrompt)}
Approach: Apply the requested aesthetic enhancement decisively and artistically—strong enough to be immediately admired as a professionally color-graded and lit photograph—while staying 100% faithful to the original scene's authenticity.`;
}

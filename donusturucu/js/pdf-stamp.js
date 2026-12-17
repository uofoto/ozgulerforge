// Kontak Studio · PDF'e sayfa numarası ve filigran ekleme (Sayfaları Düzenle aracı kullanır).
// Konumlar /Rotate, CropBox ve kutu başlangıcı hesaba katılarak görünen sayfaya göre hesaplanır.
// Filigran tuvalde çizilip PNG olarak gömülür; standart PDF yazı tipleri Türkçe karakterleri (ğ ş ı İ …) kodlayamaz.
export async function stampDocument(PDFLib, doc, { numbers = false, numberPosition = 'bottom', mark = '', opacity = 0.22 } = {}, setLabel = () => {}) {
  const { StandardFonts, rgb, degrees } = PDFLib;
  mark = (mark || '').trim();
  if (!numbers && !mark) return;
  const pages = doc.getPages();
  let font = null, markImg = null, markAspect = 1;
  const FONT_PX = 120;
  if (numbers) font = await doc.embedFont(StandardFonts.Helvetica);
  if (mark) {
    try { await document.fonts.load(`700 ${FONT_PX}px Inter`, mark); } catch { /* sistem yazı tipine düşer */ }
    const css = `700 ${FONT_PX}px Inter, "Segoe UI", Arial, sans-serif`;
    const probe = document.createElement('canvas').getContext('2d');
    probe.font = css;
    const tw = Math.max(1, Math.ceil(probe.measureText(mark).width)), th = Math.ceil(FONT_PX * 1.4);
    const cv = document.createElement('canvas');
    cv.width = tw + 8; cv.height = th;
    const cx = cv.getContext('2d');
    cx.font = css; cx.textBaseline = 'middle'; cx.fillStyle = 'rgb(107,107,118)';
    cx.fillText(mark, 4, th / 2);
    const png = await new Promise(r => cv.toBlob(r, 'image/png'));
    if (!png) throw new Error('Filigran görseli üretilemedi.');
    markImg = await doc.embedPng(new Uint8Array(await png.arrayBuffer()));
    markAspect = cv.width / cv.height;
  }
  const TH = -35 * Math.PI / 180;
  for (let i = 0; i < pages.length; i++) {
    setLabel(`Ekleniyor… ${i + 1}/${pages.length}`);
    const page = pages[i];
    const R = (((page.getRotation().angle || 0) % 360) + 360) % 360;
    const box = page.getCropBox ? page.getCropBox() : { x: 0, y: 0, ...page.getSize() };
    const bw = box.width, bh = box.height;
    const vw = R % 180 ? bh : bw, vh = R % 180 ? bw : bh;
    const map = (vx, vy) => R === 90 ? [box.x + bw - vy, box.y + vx]
      : R === 180 ? [box.x + bw - vx, box.y + bh - vy]
      : R === 270 ? [box.x + vy, box.y + bh - vx]
      : [box.x + vx, box.y + vy];
    if (numbers) {
      const label = `${i + 1} / ${pages.length}`;
      const size = Math.max(8, Math.min(11, vw / 45));
      const textWidth = font.widthOfTextAtSize(label, size);
      const vy = numberPosition === 'top' ? vh - size - 18 : 18;
      const [x, y] = map(Math.max(12, (vw - textWidth) / 2), vy);
      page.drawText(label, { x, y, size, font, color: rgb(0.28, 0.28, 0.32), rotate: degrees(R) });
    }
    if (markImg) {
      const maxLen = Math.min(0.98 * vw, 1.4 * vh);
      let h = Math.min(58 * 1.4, (vw / 8) * 1.4);
      let w = h * markAspect;
      if (w > maxLen) { w = maxLen; h = w / markAspect; }
      const vx = vw / 2 - (w / 2) * Math.cos(TH) + (h / 2) * Math.sin(TH);
      const vy = vh / 2 - (w / 2) * Math.sin(TH) - (h / 2) * Math.cos(TH);
      const [x, y] = map(vx, vy);
      page.drawImage(markImg, { x, y, width: w, height: h, rotate: degrees(-35 + R), opacity });
    }
  }
}

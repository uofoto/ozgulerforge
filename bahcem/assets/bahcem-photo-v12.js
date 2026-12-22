// Fotoğraf hazırlama: EXIF okur, HEIC/HEIF dosyalarını JPEG'e çevirir. Her şey cihazda çalışır.
(() => {
  'use strict';
  const loaded = {};
  const load = (src) => loaded[src] || (loaded[src] = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = resolve;
    script.onerror = () => { delete loaded[src]; script.remove(); reject(new Error('Kitaplık yüklenemedi. Bağlantını kontrol et.')); };
    document.head.appendChild(script);
  }));

  const isHeic = async (file) => {
    const head = new TextDecoder().decode(await file.slice(4, 12).arrayBuffer());
    return /^ftyp(heic|heix|hevc|hevx|heim|heis|mif1|msf1)$/.test(head);
  };

  // HEIC içindeki EXIF bloğunu doğrudan bulur (bazı dosyalarda kitaplık adresi yanlış hesaplıyor).
  const heicTiff = async (file) => {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const mark = [69, 120, 105, 102, 0, 0]; // "Exif\0\0"
    for (let i = 0; i < bytes.length - 10; i++) {
      if (mark.every((b, j) => bytes[i + j] === b) && ((bytes[i + 6] === 77 && bytes[i + 7] === 77) || (bytes[i + 6] === 73 && bytes[i + 7] === 73))) return file.slice(i + 6);
    }
    return file;
  };

  // Konum (GPS) bilerek okunmaz: yedek dosyası paylaşılırsa bahçenin adresi sızmasın.
  const readExif = async (file, heic) => {
    try {
      await load('./assets/vendor/exifr-7.1.3.js');
      const tags = await window.exifr.parse(heic ? await heicTiff(file) : file, { gps: false });
      if (!tags) return { exif: '', date: '' };
      const d = tags.DateTimeOriginal || tags.CreateDate;
      const two = (n) => String(n).padStart(2, '0');
      const ok = d instanceof Date && d.getFullYear() > 1970;
      const make = String(tags.Make || '').trim();
      const model = String(tags.Model || '').trim();
      const camera = model.toLowerCase().startsWith(make.toLowerCase()) ? model : `${make} ${model}`.trim();
      const time = tags.ExposureTime;
      const exif = [
        ok && `${two(d.getDate())}.${two(d.getMonth() + 1)}.${d.getFullYear()} ${two(d.getHours())}:${two(d.getMinutes())}`,
        camera,
        tags.FNumber && `f/${+Number(tags.FNumber).toFixed(1)}`,
        time && (time < 1 ? `1/${Math.round(1 / time)} sn` : `${time} sn`),
        tags.ISO && `ISO ${tags.ISO}`,
        tags.FocalLength && `${+Number(tags.FocalLength).toFixed(1)} mm`
      ].filter(Boolean).join(' · ');
      return { exif, date: ok ? `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}` : '' };
    } catch (_) {
      return { exif: '', date: '' };
    }
  };

  // Tarayıcının açabildiği her görseli küçük bir JPEG'e çevirir. Büyük fotoğrafta ikinci yolu dener.
  const viaImage = (blob) => new Promise((resolve, reject) => {
    const image = new Image();
    const url = URL.createObjectURL(blob);
    image.onload = () => { URL.revokeObjectURL(url); resolve(image); };
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('görsel açılamadı')); };
    image.src = url;
  });

  const shrink = async (blob) => {
    let source;
    try { source = await viaImage(blob); } catch (_) { source = await createImageBitmap(blob); }
    const scale = Math.min(1, 1600 / Math.max(source.width, source.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(source.width * scale);
    canvas.height = Math.round(source.height * scale);
    canvas.getContext('2d').drawImage(source, 0, 0, canvas.width, canvas.height);
    const result = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
    if (!result) throw new Error('küçültülemedi');
    return new File([result], 'foto.jpg', { type: 'image/jpeg' });
  };

  window.bahcemPhoto = async (picked) => {
    const detail = `${picked.type || 'tür yok'}, ${(picked.size / 1048576).toFixed(1)} MB`;
    let original;
    try {
      // Telefonlar galeri dosyasına erişimi sonradan kesebiliyor: hemen belleğe kopyala.
      original = new Blob([await picked.arrayBuffer()], { type: picked.type });
    } catch (error) {
      throw new Error(`Telefon dosyayı okutmadı (${detail}, ${error.name}). Fotoğraf buluttaysa önce cihaza indir.`);
    }
    if (!original.size) throw new Error(`Dosya boş geldi (${detail}). Fotoğrafı önce cihaza indir.`);
    const heic = await isHeic(original);
    const info = await readExif(original, heic); // küçültmeden önce: JPEG'e çevirince EXIF silinir
    try {
      if (!heic) {
        try { return { file: await shrink(original), ...info }; } catch (_) { /* türü yanlış bildirilmiş HEIF olabilir */ }
      }
      await load('./assets/vendor/heic-to-1.6.7.js');
      const jpeg = await window.HeicTo({ blob: original, type: 'image/jpeg', quality: 0.9 });
      return { file: await shrink(jpeg), ...info };
    } catch (error) {
      throw new Error(`Fotoğraf okunamadı (${detail}${heic ? ', HEIC' : ''}: ${error?.message || error}).`);
    }
  };
})();

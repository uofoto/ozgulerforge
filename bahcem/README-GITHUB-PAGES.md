# Bahçem — GitHub Pages

Bu klasör doğrudan GitHub Pages üzerinde yayınlanabilecek statik bir sitedir. Derleme veya sunucu kurulumu gerekmez.

## Yayınlama

1. Dosyaları GitHub deposunun köküne yükleyin (`index.html` kökte olmalı).
2. GitHub’da **Settings → Pages** bölümünü açın.
3. **Deploy from a branch**, `main` ve `/ (root)` seçin.
4. Kaydedin; GitHub Pages adresi birkaç dakika içinde oluşur.

## Eklenen özellikler

- Fotoğraflara tıklanınca açılan görüntüleyicide `+`, `−`, `Sıfırla` ve fare tekerleği ile büyütme/küçültme.
- Fotoğrafın EXIF bilgisi (çekim tarihi, kamera, pozlama) otomatik okunur; konum okunmaz.
- HEIC/HEIF fotoğraflar cihazda JPEG’e çevrilerek eklenir (`assets/vendor` klasörü de yüklenmeli).
- Service worker önbelleği `bahcem-static-v11` sürümüne yükseltildi.

Bahçe kayıtları mevcut uygulamadaki gibi yalnızca kullanılan tarayıcının localStorage alanında tutulur. Tarayıcı verileri temizlenirse kayıtların geri alınabilmesi için uygulamanın mevcut JSON yedekleme özelliğini kullanın.

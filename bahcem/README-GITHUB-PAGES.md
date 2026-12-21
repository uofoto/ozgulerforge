# Bahçem — GitHub Pages

Bu klasör doğrudan GitHub Pages üzerinde yayınlanabilecek statik bir sitedir. Derleme veya sunucu kurulumu gerekmez.

## Yayınlama

1. Dosyaları GitHub deposunun köküne yükleyin (`index.html` kökte olmalı).
2. GitHub’da **Settings → Pages** bölümünü açın.
3. **Deploy from a branch**, `main` ve `/ (root)` seçin.
4. Kaydedin; GitHub Pages adresi birkaç dakika içinde oluşur.

## Eklenen özellikler

- Fotoğraflara tıklanınca açılan görüntüleyicide `+`, `−`, `Sıfırla` ve fare tekerleği ile büyütme/küçültme.
- Fotoğraf formunda `Ezif bilgisi` alanı. Uygulamanın mevcut localStorage kayıt yapısı korunur; kayıtlar yazılırken bilinmeyen alanlar silinmez.
- Ekranın sağ altındaki WhatsApp ve E-posta paylaşım düğmeleri, aktif bahçe modülünün özetini hazırlar.
- Service worker önbelleği `bahcem-static-v9` sürümüne yükseltildi.

Bahçe kayıtları mevcut uygulamadaki gibi yalnızca kullanılan tarayıcının localStorage alanında tutulur. Tarayıcı verileri temizlenirse kayıtların geri alınabilmesi için uygulamanın mevcut JSON yedekleme özelliğini kullanın.

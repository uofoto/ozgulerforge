# Bahçem — GitHub Pages sürümü

Bahçem, GitHub Pages üzerinde sunucusuz çalışacak şekilde düzenlenmiştir. Harcamalar, bahçe günlüğü, bakım takvimi ve fotoğraflar **kullanıcının kendi tarayıcısında** saklanır; sunucuya veya hesaba gönderilmez.

## Özellikler
- Genel bakış, harcama takibi, bahçe günlüğü, bakım takvimi ve fotoğraf albümü
- Kayıtları tarayıcı `localStorage` alanında saklama
- Fotoğrafları tarayıcıda küçültüp yerel saklama
- PWA manifesti ve servis çalışanı ile yüklenebilir arayüz
- GitHub Actions ile otomatik GitHub Pages dağıtımı

## GitHub Pages yayını
1. ZIP içeriğini yeni bir GitHub deposuna yükleyin.
2. Depoda **Settings → Pages → Build and deployment → Source** alanını **GitHub Actions** olarak seçin.
3. `main` veya `master` dalına gönderdiğinizde workflow otomatik derleyip yayınlar.
4. İlk dağıtım tamamlandığında **Settings → Pages** bölümündeki site adresini açın.

## Yerelde çalıştırma
```bash
pnpm install
pnpm dev:static
```

Üretim derlemesi:
```bash
pnpm build:static
```

## Veri ve gizlilik notu
Bu sürümde kullanıcı hesabı, bulut eşitleme, çoklu cihaz erişimi ve sunucu taraflı yedekleme bulunmaz. Veriler yalnızca kullanılan tarayıcı/profil ve cihazda kalır. Tarayıcı verilerini temizlemek uygulama kayıtlarını silebilir. Fotoğraf eklerken yerel depolama sınırları nedeniyle dosyalar otomatik olarak JPEG biçiminde küçültülür.

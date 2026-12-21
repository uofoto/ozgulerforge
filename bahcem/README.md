# Bahçem — GitHub Pages sürümü

Bahçem, GitHub Pages üzerinde sunucusuz çalışacak şekilde düzenlenmiştir. Harcamalar, bahçe günlüğü, bakım takvimi ve fotoğraflar **kullanıcının kendi tarayıcısında** saklanır; sunucuya veya hesaba gönderilmez.

## Özellikler
- Genel bakış, harcama takibi, bahçe günlüğü, bakım takvimi ve fotoğraf albümü
- Kayıtları tarayıcı `localStorage` alanında saklama
- Fotoğrafları tarayıcıda küçültüp yerel saklama
- PWA manifesti ve servis çalışanı ile yüklenebilir arayüz
- GitHub Actions ile otomatik GitHub Pages dağıtımı

## Tasarım ve Oforge AI
- Tüm modüller (Genel Bakış, Gelişim Fotoğrafları, Bakım ve İlaçlama, Harcamalar, Bahçe Günlüğü) Stitch tasarımına göre hazırlandı: masaüstünde üst sekmeler, mobilde alt gezinme. Tema değerleri `client/src/index.css` içindeki `@theme` bölümündedir.
- **Oforge AI**: sağ alttaki düğme veya üstteki "Oforge AI" ile `https://ozgulerforge.com.tr/ai/` yan panelde açılır. Hazır sorular bahçe kayıtlarınızdan özet üretip Oforge AI'nin mesaj kutusuna yazar; **Gönder**'e siz basmadan hiçbir şey paylaşılmaz. Bahçem ile Oforge AI aynı alan adında (ozgulerforge.com.tr) olduğunda kutuya otomatik yazılır; değilse soru panoya kopyalanır.
- **Veri ve Yedek**: üst çubuktaki yedek düğmesi veya alt bağlantıdan JSON yedeği indirilir, yedekten birleştirerek ya da yerine koyarak geri yüklenir. Yedek dosyası `bahcem-yedek-YYYY-AA-GG.json` adıyla iner.
- **Yasal metinler**: Gizlilik ve KVKK, Kullanım Şartları ve Lisanslar `client/src/components/bahcem/LegalDialog.tsx` içindedir; yayın öncesi hukuk danışmanınızla gözden geçirin.
- Adres değişirse `client/src/components/ai/OforgeAI.tsx` içindeki `OFORGE_URL` değerini güncelleyin.

## GitHub Pages yayını
Kök dizindeki `index.html`, `assets/`, `images/`, `sw.js` ve `manifest.webmanifest` derlenmiş uygulamadır; Pages kaynağı **Deploy from a branch (/root)** seçilse bile modüller çalışır. Kaynak kodu değiştirirseniz `pnpm build:static` çalıştırıp `dist/public` içeriğini köke kopyalayın ya da Actions ile yayınlayın. Eski tanıtım sayfası `tanitim.html` olarak duruyor.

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

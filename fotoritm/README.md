# Foto Ritim v3.7.5 – Özgüler Forge

## v3.7.5: Mobil sabit önizleme
- Medya yüklendiğinde önizleme paneli telefonda üst kenara yapışık kalır; panel yüksekliği sınırlandığından düzenleme alanını kaplamaz.

## v3.7.4: Oforge ortak araç paneli entegrasyonu
- Ana çatıdaki sabit Oforge araç kartını yüklemek için `/oforge-bridge.js` kök yolu geri eklendi. Bu dosya Oforge ana sitesinde ortak olarak sunulur.
- Lighthouse’ta çıkan mobil erişilebilir düğme adları korundu.

## v3.7.3: Mobil uyumluluk ve kaynak iyileştirmeleri
- Telefonlarda canvas çizim çözünürlüğü 2× DPR ile sınırlandı; bellek yükü azaltıldı.
- Küçük ekranda dokunma hedefleri büyütüldü; zaman çizelgesinde sürükleme sırasında sayfa kayması engellendi.
- Uygulama arka plana geçince normal önizleme durdurularak pil tüketimi azaltıldı; kayıt sırasında uyarı gösterilir.
- Taslak IndexedDB bağlantıları işlem bitince kapatılır.

## v3.7.0: Yeni ana sayfa tasarımı
Masaüstü ve mobil ana sayfa, verilen Stüdyo tasarım koduna göre yeniden yazıldı. Dışa aktarma motoru, ritim analizi ve tüm işlevler v3.6.0 ile aynıdır.

- **Yeni Foto Ritim logosu** üst barda, favicon ve PWA simgelerinde (`icon-192`, `icon-512`, `icon-maskable`, `apple-touch-icon`).
- **Tema duyarlı Oforge logosu** sayfanın en altında: açık temada siyah yazılı, koyu temada beyaz yazılı sürüm (`oforge-light.png` / `oforge-dark.png`).
- **Masaüstü (≥1100 px):** üç bölgeli stüdyo; solda Medya Havuzu ve Müzik & Ritim, ortada önizleme + zaman çizelgesi + aktarım, sağda sekmeli denetçi (Şablonlar / Stüdyo / Ritim).
- **Mobil:** önizleme üstte sabit kalır, ardından çizelge, medya, müzik ve sekmeli ayarlar gelir.
- Yeni yeşil/amber renk sistemi (açık ve koyu tema), Buenard + Lato yazı tipleri (çevrimdışıyken yedek yazı tipleri kullanılır).
- Zaman çizelgesi ve ekolayzır renkleri yeni palete uyarlandı; tema değişince çizelge anında yenilenir.
- Sürüm: `v3.7.5` (başlık, uygulama içi sürüm, `sw.js` önbellek adı `foto-ritim-v3.7.5`).


## v3.6.0: Maksimum kalite dışa aktarma motoru
Fujifilm X-T3 / DJI Mini 3 Pro görüntüleri için baştan yazıldı.

| | Eski (v3.5) | Yeni (v3.6) |
|---|---|---|
| Kayıt yöntemi | Gerçek zamanlı ekran kaydı (kare düşebilir) | **Kare kare** render, hiçbir kare düşmez |
| Video kodlayıcı | Tarayıcının varsayılanı (çoğu zaman Baseline) | **H.264 High**, 4K30'da 100 Mbps, 4K60'ta 120 Mbps |
| Renk | Tarayıcının dönüşümü | **BT.709 limited**, kendi GPU dönüşümümüz (ffmpeg referansına ±1) |
| Çözünürlük | Varsayılan 1080p, telefonda 720p'ye zorlanır | **4K (3840×2160)** varsayılan, telefonda da zorlanmaz |
| Kare hızı | 30 sabit | 24 / 25 / 30 / **60 fps** |
| Fotoğraf çözünürlüğü | 4096 px'e küçültme | 5120 px (masaüstü), yüksek kaliteli yeniden örnekleme |
| Giriş videoları | Gerçek zamanlı oynatma | **Kare doğrulukla** konumlandırma (seek) |
| Ses | Gerçek zamanlı kayıt | Ayrı render, **AAC 256 kbps** (yoksa Opus) |
| Dosya yazma | RAM'de biriktirme | Masaüstünde **doğrudan diske akıtma** (büyük dosyalar sorunsuz) |

- **Saf Kalite (efektsiz)** şablonu: vinyet, gren, LUT, zoom, Ken Burns, flaş, sarsıntı kapalı; 4K / 30 fps.
- Tarayıcı WebCodecs'i desteklemiyorsa (eski Safari/Firefox) otomatik olarak eski kayıt motoruna döner.
- Dışa aktarma sırasında ayarlar kilitlenir; **sekmeyi açık tut** (telefonda ekran kapanmaz).
- Hâlâ sıkıştırılmış H.264'tür: matematiksel olarak kayıpsız değil, ama bu bit hızında kaynak ile görsel olarak ayırt edilemez.

## v3.5.1
Boş/siyah video hatası, çift tık koruması, RGB kayması geçişi, eksik PWA ikonları.

## Yayınlama
Tüm dosyaları aynı klasöre HTTPS ile yükle. `sw.js` sürümü `foto-ritim-v3.7.5`; telefonlar "Yeni sürüm hazır" bildirimiyle alır.

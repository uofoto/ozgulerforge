# Ses Cebi 0.5.8 (uygulama sürümü 59)

ozguler forge tarafından geliştirilen, sesleri cihazda saklayan ve çevrimdışı dinlemeye odaklanan PWA.

## Özellikler
- Ses/video dosyası, doğrudan bağlantı, izinli X videosu veya herkese açık Instagram Reel/gönderisinden ses ekleme (Instagram için ücretsiz üçüncü taraf çözümleyici kullanılır; yalnızca public içerikler)
- IndexedDB üzerinde yerel arşiv: arama, favoriler, sıralama, hızlı filtreler (son dinlenen, bugün, kısa/uzun)
- Toplu işlemler: çoklu seçim ile klasöre taşıma, favori, listeye ekleme, silme
- Akıllı ekleme: dosya/bağlantı/X/Instagram metninden klasör ve etiket önerisi
- Klasörler: Şiir, Müzik, Hayata dair. Sesler eklenirken ya da sonradan (⋯ → Klasöre taşı) etiketlenir; arşivde klasör çubuğundan süzülür, ZIP yedekte klasör klasör saklanır
- Tümünü dinle: görünen liste (klasör, arama, favori, sıralama) baştan sona sırayla çalınır
- Kişisel çalma listeleri oluşturma, yeniden açma ve arşivden seçilen şarkıları sırayla çalma; listeler ZIP yedeğine dahildir
- X videosundan ya da bağlantıdan ses eklenince ad verme penceresi açılır; X gönderisinin metni ad önerisi olur
- Çalma listesi adlandırması uygulama içi pencerede yapılır; kaydetme, vazgeçme ve klavye kullanımı desteklenir
- Çalma düzeni açıkça seçilir: tek sefer çal, bu sesi tekrarla, sırayla çal, sırayı tekrarla veya karıştır. Tek parçada varsayılan davranış bitince durmaktır.
- X ve bağlantı alanlarında tek dokunuşla temizleme (×)
- Oynatma: önceki/sonraki, tekrar/karıştırma, hız, uyku zamanlayıcısı
- Stüdyo: dalga formunda kesme, yakınlaştırma, fade-in/out, bas/tiz, WAV dışa aktarma
- ZIP yedekleme/geri yükleme; 7 günlük yedek hatırlatması; isteğe bağlı Google girişiyle favori ve dinleme istatistiklerini Cloudflare Worker + KV üzerinde yedekleme (ses dosyaları buluta gitmez)
- PWA kurulumu, kısayollar (Son sesi devam ettir, Ses ekle), çevrimdışı kabuk, Android paylaş menüsünden dosya alma
- Sistem temasını izleyen açık/koyu tema; dış font kullanılmaz (sistem yazı tipi)
- Mobil alt gezinme (tüm ekranlarda aynı): Ana Sayfa, ortada belirgin **Ekle** düğmesi, Kütüphane (ses sayısı rozetiyle) ve Ayarlar. Her sayfada logo, “Ses Cebi” ve kayıt sayısı rozetli ortak üst çubuk ile, ses çalarken ekranın altında mini oynatıcı görünür. Ana Sayfa son dinlenen sesi (yoksa son eklenen) tek dokunuşla çalan bir kart gösterir; Stüdyo, Ana Sayfa'daki düğmeden ya da bir sesin ⋯ menüsündeki “Stüdyo: kes ve düzenle” ile açılır. Arşivde ses varsa mobilde Kütüphane, boşsa Ana Sayfa açılır
- Masaüstü (≥900px): sol yan çubuk (Ana Sayfa · Ekle · Kütüphane · Stüdyo · Ayarlar, altta çevrimdışı durum kartı), sticky üst çubuk (Stüdyo + Ses ekle), iki sütunlu Ana Sayfa (son dinlenen, son eklenenler · klasörler, çalma listeleri), Ekle sayfasında form + son eklenenler yan yana ve ekranın altında tam genişlik koyu oynatıcı çubuğu. Mobil ve masaüstü aynı jetonları ve bileşenleri kullanır
- Renkler: petrol yeşili (#00515a) ve pas (#a23e1e) paleti; tüm sayfalarda aynı jetonlar, açık/koyu tema ve serif başlıklar tüm ekran boyutlarında aynıdır

## Geliştirme
Node.js 20+ yeterlidir; npm bağımlılığı yoktur.

```bash
npm run check    # sözdizimi + sürüm eşitliği + arayüz id denetimi
npm run build    # check + dist/ klasörüne statik paket
npm run dev      # http://localhost:4173 (kök klasör)
npm run preview  # dist/ klasörünü sunar
```

HTTPS üzerinden yayınlayın (Service Worker için gerekir).

## Dosyalar
| Dosya | Görev |
|---|---|
| `index.html` | Tek giriş sayfası |
| `main.js` | Uygulama mantığı ve arayüz şablonu |
| `cloud-sync.js` | İsteğe bağlı Google ile bulut eşitleme (ES modülü) |
| `app.css` | Tek stil dosyası (renkler `:root` değişkenlerinde) |
| `sw.js` | Service Worker (çevrimdışı kabuk, paylaşım hedefi) |
| `lame.min.js` | MP3 kodlayıcı |
| `manifest.webmanifest`, `icons/` | PWA kimliği |
| `manus-routes.json` | Manus barındırma yönlendirmesi (başka yerde yayınlıyorsanız silinebilir) |
| `scripts/` | Tek etkin build, kontrol ve geliştirme sunucusu betikleri |

## Sürüm yayınlama
1. `main.js` içindeki `APP_VERSION` ve `sw.js` içindeki `VERSION` değerini birlikte artırın (`npm run check` farkı yakalar).
2. `npm run build` ve `dist/` klasörünü yayınlayın.

Dosya adlarında `?v=` gibi sürüm eki yoktur. Sayfa, betik ve stil dosyaları Service Worker tarafından önce ağdan alınır, bu yüzden güncellemeler ek bir işlem gerektirmeden gelir.

## Teknik notlar
- Arşiv tarayıcı depolamasındadır; tarayıcı verisi silinirse kaybolabilir. Düzenli ZIP yedeği alın.
- `cloud-sync.js` içindeki `GOOGLE_CLIENT_ID` ve Worker adresi, Cloudflare/Google Cloud tarafındaki kayıtlarla aynı olmalıdır.
- X video çözümleme `api.fxtwitter.com` ve `*.twimg.com` adreslerine erişir; gizli/kısıtlı gönderiler desteklenmez.
- Arka plan ve kilit ekranı davranışı işletim sistemi/tarayıcı kısıtlarına bağlıdır.
- Hukuki metinler (Kullanım Koşulları, Gizlilik, KVKK Aydınlatma, Sorumluluk Reddi) `main.js` içinde “legal-overlay” bölümündedir. Genel bilgilendirmedir; veri sorumlusunun unvan/adres bilgisi eklenmeli ve yayından önce bir avukata gösterilmelidir.

## İletişim
https://ozgulerforge.com.tr · iletisim@ozgulerforge.com.tr

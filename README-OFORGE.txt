# OForge web sitesi yenilemesi

Bu paket, yüklediğiniz mevcut web sitesi dosyaları temel alınarak hazırlanmış yeni OForge ana sayfa tasarımıdır.

## Pakette neler var?
- `index.html`: Yeni OForge ana sayfası
- `assets/`: OForge amblemi, ana görsel ve altı uygulama için SVG ikonları
- `yasal.html`: OForge marka adı ve renkleriyle güncellenmiş yasal bilgiler sayfası
- `manifest.webmanifest`: OForge adı ve yeni PWA renkleri
- `sw.js`: Yeni varlıkları önbelleğe alan ve önbellek sürümünü yenileyen servis çalışanı
- `icons/` ve kök PNG ikonları: OForge amblemine göre güncellenmiş PWA ikonları
- `CNAME`, `.nojekyll` ve mevcut sunucu dosyaları: Yüklenen paketten korunmuştur.

## Yayına alma
1. Mevcut sitenin bir yedeğini alın.
2. Paketin içeriğini sitenin yayın kök dizinine yükleyin ve aynı adlı dosyaları güncelleyin.
3. `assets/` klasörünün tamamını ve `icons/` klasörünü yükleyin.
4. Sitedeki mevcut uygulama alt klasörlerini silmeyin. Bu ZIP, yüklenen kaynak arşivinde bulunmayan uygulama klasörlerini içermez.
5. Yayından sonra siteyi gizli sekmede veya önbelleği temizleyerek kontrol edin.

## İki önemli not
- Yüklenen ZIP içinde hadiGET'in orijinal logo dosyası bulunmadığı için kartta yalnızca `hadiGET` kelime işareti kullanıldı. Resmî mevcut logo dosyası sağlandığında, kartta bu dosyayla değiştirilebilir; hadiGET için yeni bir logo tasarlanmadı.
- Kaynak `index.html` içinde yedi uygulamanın doğrudan açılış adresleri bulunmuyordu. Bu nedenle uygulama kartları şimdilik açıklama ve özellik detaylarını gösteriyor; uygulama bağlantıları doğrulanmış adresler sağlandığında eklenmelidir.

## Korunan işlevler
Tema tercihi, PWA yükleme yönlendirmesi, servis çalışanı güncelleme bildirimi, yasal sayfa bağlantıları ve uygulama açıklamalarının ana içeriği korunmuştur.


## Yasal sayfa senkronizasyonu
`yasal.html` artık ana sayfayla aynı lacivert/turuncu renk sistemini, OForge amblemini, üst gezinmesini, tema tercihini ve alt bilgi alanını kullanır. Kullanım koşulları, gizlilik ve KVKK bölümlerinin mevcut metinleri ile `#kosullar`, `#gizlilik` ve `#kvkk` bağlantı kimlikleri korunmuştur.


## Google Play ön duyurusu
Ana sayfadaki yedi uygulama kartının her birine dikkat çekici ancak ölçülü bir “YAKINDA PLAY STORE'DA” etiketi eklendi. Etiket gerçek mağaza bağlantısı varmış izlenimi vermez; Google Play'de henüz yayında olmayan uygulamalar için bir ön duyurudur. Animasyon, kullanıcının hareket azaltma tercihi açıksa otomatik olarak devre dışı kalır.

LOGO GÜNCELLEMESİ: Ana sayfa ve yasal sayfalarda kullanıcının sağladığı resmi OForge Mobile Design Studio logosunun sembol ve yazı kilidi kullanılmıştır. PWA ikonları da aynı sembole göre yenilenmiştir.
\n\n## Uygulama bağlantıları ve yayın durumu\nAna sayfadaki uygulama kartlarına doğrudan açılış bağlantıları eklendi. hadiGET ve Kontak Studio “YAYINDA”; Filigran, Ses Cebi, PosterForge ve Foto Ritim “BETA” olarak işaretlendi. hadiGET kartında kullanıcı tarafından sağlanan resmî 512×512 logo kullanılır.\n
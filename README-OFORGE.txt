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

## Bu sürümde tamamlanan nihai ana sayfa düzenlemeleri
- Ana sayfa, mevcut site altyapısı ve çalışan uygulama klasörleri korunarak güncellendi.
- Ürün ailesi sayısı yedi olarak düzeltildi.
- Kullanıcının sağladığı resmî Filigran, Ses Cebi, PosterForge ve TopluPDF logoları optimize WebP görseller olarak ürün kartlarına eklendi.
- hadiGET'in mevcut resmî logosu aynen korundu; yeni logo üretilmedi.
- Kontak Studio ve Foto Ritim için mevcut proje ikonları korundu.
- Google Play hazırlıklarını duyuran, yayın tarihi veya mağaza bağlantısı uydurmayan bir bilgilendirme alanı eklendi.
- Yeni ürünlere açık marka vizyonunu anlatan “Bugün yedi araç. Yarın yeni çözümler.” alanı eklendi.
- Servis çalışanı önbellek sürümü artırıldı; yeni görseller ana site önbelleğine eklendi.

## Yayına alma kontrolü
1. Bu arşivdeki dosyaları mevcut sitenin kök dizinine yüklemeden önce tam yedek alın.
2. ZIP içeriğini sitenin kök dizinine açın; mevcut uygulama alt klasörlerini silmeyin.
3. Özellikle `index.html`, `sw.js` ve `assets/` klasörünü birlikte güncelleyin.
4. `yasal.html`, uygulama klasörleri, `oforge-bridge.js`, `CNAME` ve diğer sunucu dosyaları bu pakette korunmuştur.
5. Yayın sonrası masaüstü ve telefonda ana sayfa, tema geçişi, ürün bağlantıları, yasal bağlantılar ve PWA davranışını kontrol edin.


## Logo görünürlüğü düzeltmesi (v12)
- Ana sayfa ürün logolarında object-fit: contain ve görünürlük kuralları açıkça tanımlandı.
- Ürün kartı logoları gecikmesiz yüklenir.
- Service worker önbellek sürümü v12'ye yükseltildi ve ana sayfada kullanılan bütün ürün logo dosyaları önbelleğe eklendi.
- Dağıtım ZIP'i kök klasörsüz hazırlandı: ZIP açıldığında index.html ve assets/ doğrudan aynı web kök dizinine gelmelidir.

\n## Kontak Studio ve Foto Ritim resmî logo güncellemesi
- Kullanıcının sağladığı yeni Kontak Studio ve Foto Ritim logoları WebP biçiminde `assets/` klasörüne eklendi.
- Ana sayfadaki iki uygulama kartı yeni resmî logolara geçirildi.
- `oforge-bridge.js` içindeki ekosistem menüsünde aynı iki logo görsel olarak kullanılıyor.
- `sw.js` önbellek sürümü v13'e yükseltildi ve yeni logolar önbellek listesine eklendi.
- Logo yolları kök dizine göre `/assets/...` biçimindedir; GitHub Pages / alan adı kökünde `assets` klasörünü yayınlamak yeterlidir.


## Yasal metinlerin ürün ailesiyle eşleştirilmesi (v14)
- `yasal.html` içindeki eski ve artık sitede sunulmayan “X'ten Video İndir”, “Cep Temizlik”, “Fotoğraf Ustası” ve “İzsiz Foto” atıfları kaldırıldı.
- Kullanım koşulları, gizlilik politikası, KVKK aydınlatma metni, çerez/yerel depolama, sorumluluk reddi ve telif bölümleri mevcut OForge ürün ailesine göre yeniden düzenlendi: hadiGET, Kontak Studio, Filigran, Ses Cebi, PosterForge Studio Pro, Foto Ritim, TopluPDF ve OForge AI.
- Dosyaların her uygulamada kesinlikle cihazda kaldığı gibi doğrulanmamış genel iddialar çıkarıldı. Yerel işlem, sunucu ve üçüncü taraf hizmet kullanımının uygulama/özellik bazında değişebileceği açıklandı.
- Güncelleme tarihi 12 Aralık 2026 olarak yenilendi.
- Service worker önbellek sürümü v14'e yükseltildi.
- Not: Metinler ürün portföyüyle tutarlı ve ihtiyatlı bir taslak olarak düzenlenmiştir; yayına almadan önce gerçek veri akışları, sağlayıcı sözleşmeleri ve hukuki yükümlülükler bakımından hukukçu tarafından kontrol edilmelidir.


## Uygulama logolarında görsel ölçü standardı (v15)
- Ana sayfadaki yedi uygulama logosu ortak 640×640 tuvale normalize edildi; logoların özgün en-boy oranları korunarak eşit görsel alana yerleştirildi.
- Masaüstünde tüm logo alanları 64×64 px, mobilde 54×54 px olacak şekilde sabitlendi.
- `oforge-bridge.js` içindeki Kontak Studio ve Foto Ritim görselleri de aynı normalize edilmiş varlıkları kullanacak şekilde güncellendi; köprü menüsündeki görsel alanı eşitlendi.
- Service worker önbellek sürümü v15'e yükseltildi.


## Logo zemin uyumu düzeltmesi (v16)
- hadiGET'in önceki sürümdeki özgün şeffaf logolu görünümü geri yüklendi.
- Diğer altı uygulama logosunun dış beyaz arka planı şeffaflaştırıldı; logoların içindeki beyaz simge ve yazı alanları korundu.
- Kart görsellerindeki beyaz kutu zemini, köşe yuvarlama ve gölge kaldırıldı; bütün logolar aynı 64x64 px (mobilde 54x54 px) görsel alanda tutuldu.
- oforge-bridge.js uygulama listesindeki tüm araçlara aynı logo varlıkları bağlandı.
- Service Worker önbellek sürümü v16'ya yükseltildi.


OForge v18 logo ve ekosistem paneli güncellemesi (12.12.2026)
- OForge Merkez menü girdisinde kullanıcının sağladığı tam OForge wordmark logosu kullanılır.
- OForge AI menü girdisinde kullanıcının sağladığı şeffaf OF amblemi kullanılır.
- Merkez wordmark için açık/koyu tema uyumlu iki şeffaf varyant eklendi.
- Uygulama logoları ortak 640x640 şeffaf tuvalde normalize edildi; görsel boyutları tutarlılaştırıldı.
- Anasayfa uygulama logolarındaki beyaz arka plan, kenarlık ve gölge stilleri kaldırıldı.
- Ekosistem paneli 310px kompakt genişlikte tutuldu; logo alanları taşma yapmayacak şekilde ayarlandı.
- Service worker önbelleği v18'e yükseltildi ve yeni logo dosyaları önbellek listesine eklendi.

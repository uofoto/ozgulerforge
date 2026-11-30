# Kontak — Kayıpsız Resim ve Video Dönüştürücü (PWA)

Geliştirici: **Ozguler Forge** (`https://ozgulerforge.com.tr`)
İletişim: `iletisim@ozgulerforge.com.tr`
Sürüm: `v2.11.0`

Dönüştürme işlemleri tarayıcıda ve yerel olarak yapılır (`ffmpeg.wasm 0.12` / `FFmpeg 5.1.4`); kullanıcı dosyaları sunucuya yüklenmez. Bu ZIP paketinde yaklaşık 32 MB boyutundaki FFmpeg WASM dosyası bulunmaz; motor ilk kullanımda (internet gerekir) önce yerel `vendor/core/ffmpeg-core.wasm`, yoksa jsDelivr CDN kopyasından alınır ve **her iki durumda da** Service Worker tarafından cihazda önbelleğe alınır. Alt bilgideki motor satırında “çevrimdışı hazır ✓” görünüyorsa dosyanın Cache Storage'da gerçekten bulunduğu doğrulanmıştır; görünmüyorsa çevrimdışı kullanım garanti edilmez. HEIC/HEIF için tarayıcı yerleşik desteği yoksa `heic2any` de CDN üzerinden yüklenir.
Dönüşüm sonrası desteklenen görüntü ve ses akışları yeniden çözülerek özetleri karşılaştırılır. Bu kontrol, kapsayıcı metadata, altyazı veya bütün dosyanın bit düzeyinde aynı kaldığını tek başına kanıtlamaz.

## v2.11.0 — FFmpeg tembel yükleme (lazy loading)
- **Sorun:** `boot()` sayfa açılır açılmaz çağrıldığı için kullanıcı hiçbir dosya seçmeden ~32 MB FFmpeg motoru yükleniyordu; yalnızca PDF veya fotoğraf aracı kullananlar da bekliyor, mobil veri harcıyordu.
- **Çözüm:** FFmpeg artık yalnızca ana dönüştürme kuyruğuna dosya eklenince (seçme, sürükle-bırak, yapıştırma) yüklenir. Açılışta motor indirilmez ve başlatılmaz.
- **Araçlar bağımsız:** PDF araçları (`pdf-lib`/`pdfjs`, ilk kullanımda), Fotoğraf Düzenle ve Fotoğraf Metadata araçları FFmpeg'e hiç ihtiyaç duymaz; tarayıcı kodlayıcısı/canvas ile çalışır ve motoru beklemez.
- **Çevrimdışı hazırlık (isteğe bağlı):** Alt bilgide “Çevrimdışı kullanım için motoru şimdi indir (~32 MB)” düğmesi eklendi; motor yüklenmemişken görünür, başarısız yüklemede yeniden deneme işlevi görür. Motor daha önce önbelleğe alındıysa alt bilgi, ağ kullanmadan Cache Storage'a bakarak “çevrimdışı hazır ✓” gösterir.
- **Hata sonrası yeniden deneme:** Yükleme başarısız olursa sonraki dosya eklemede ya da düğmeyle yeniden denenir; sayfayı yenilemek gerekmez.
- **Takas:** Motor artık ilk dosya eklendiği anda yüklenmeye başlar; ilk dönüştürme için kısa bir bekleme olur (önbellekte ise ağ gerekmez, yalnızca başlatma süresi). Küçük bir FFmpeg sarmalayıcı JS'i (~17 KB) açılışta yine yüklenir; 32 MB'lık WASM yüklenmez.
- Değişen dosyalar: `js/app.js`, `index.html`, `styles.css`, `sw.js`, `README.md`. Service Worker önbellek sürümü `2.11.0`.

## v2.10.1 — FFmpeg çekirdeğinin çevrimdışı önbelleği düzeltildi
- **Sorun:** Yerel WASM yokken motor CDN'den yükleniyordu, ancak Service Worker yalnızca kendi sunucusundaki WASM'ı önbelleğe almaya çalışıyordu (o da 404 dönüyordu). Arayüz ise çekirdeğin önbelleğe alınacağını söylüyordu.
- **Çözüm:** Service Worker artık kullanılan çekirdeği (yerel ya da sabitlenmiş jsDelivr adresi `@ffmpeg/core@0.12.9`) `kontak-core-ffmpeg-0.12.9` önbelleğine yazar ve sonraki istekleri önce oradan karşılar. Yalnızca bu iki bilinen adres kabul edilir; HTML/boş/kesik yanıtlar önbelleğe girmez.
- **Sürümden bağımsız önbellek:** Çekirdek, uygulama sürüm önbelleğinden ayrı tutulur; uygulama güncellenince 32 MB yeniden indirilmez.
- **Motor seçimi:** `pickWasm()` önce Cache Storage'a bakar; çevrimdışıyken gereksiz ağ denemesi yapılmaz.
- **Dürüst durum göstergesi:** Alt bilgide “çevrimdışı hazır ✓” yalnızca `caches.match` ile doğrulandıktan sonra görünür; başarısızsa “önbelleğe alınamadı” yazar. “Nasıl kullanılır” metni buna göre düzeltildi.
- **Kalan sınırlar:** İlk indirme için internet şarttır. `heic2any` (yalnızca tarayıcı HEIC'i çözemiyorsa) hâlâ CDN'den yüklenir ve önbelleğe alınmaz. Tarayıcı depolama kotası dolarsa veya kullanıcı site verilerini silerse çekirdek yeniden indirilmelidir.
- **İsteğe bağlı (aynı sunucudan servis):** WASM'ı kendi sunucunuza koymak için `curl -L -o vendor/core/ffmpeg-core.wasm https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.9/dist/esm/ffmpeg-core.wasm` yeterlidir; uygulama yerel dosyayı CDN'e tercih eder (sunucu `.wasm` için `application/wasm` döndürmeli).
- Değişen dosyalar: `sw.js`, `js/engine.js`, `js/app.js`, `index.html`, `README.md`. Service Worker önbellek sürümü `2.10.1`.

## v2.10.0 — Fotoğraf Düzenle
- Yeni **Fotoğraf Düzenle** paneli (`js/photo-edit.js`): çok dosyalı, aynı ayarlarla toplu işlem; canlı önizleme.
- **Döndür/çevir:** 90° sola/sağa, 180°, yatay/dikey çevirme (serbest açı yok).
- **Oranla kırp:** 1:1, 4:3, 3:2, 16:9, 4:5, 2:3, 3:4, 9:16; kırpma penceresinin yatay/dikey konumu kaydırıcıyla ayarlanır (tüm dosyalara aynı oran uygulanır; dosya başına elle kırpma yok).
- **En-boy oranı koruyan toplu boyutlandırma:** uzun kenar, genişlik, yükseklik, yüzde veya genişlik×yükseklik (oran kilidi açıkken kutuya sığdırır, kapalıyken esnetir); “küçükleri büyütme” seçeneği.
- **EXIF/GPS:** yeniden kodlama nedeniyle çıktıda EXIF ve GPS bulunmaz.
- **Renk profili (ICC):** JPG ve PNG çıktılarda kaynak profil korunur. WebP çıktısına yazılamaz; bu durumda renkler sRGB’ye çevrilir ve sonuç satırında belirtilir. Profil kapatılırsa renkler sRGB’ye çevrilir.
- **Kalite karşılaştırma:** her çıktı için PSNR ve yaklaşık SSIM (8×8 blok, parlaklık) ile önce/sonra kaydırıcısı. Ölçüm yalnızca kodlama kaybını (düzenlenmiş görüntü ↔ çıktı) kapsar.
- Mevcut araçlar ve dönüştürme motoru değişmedi. Service Worker önbellek sürümü `2.10.0`.

## v2.9.0 — Kuyruk denetimi, geçmiş ve rapor
- **Duraklat / Devam et:** Dönüştürme sırasında “⏸ Duraklat”. ffmpeg çalışan dosyayı yarıda askıya alamaz; mevcut dosya bitince sıra bekler, “▶ Devam et” ile sürer. Duraklama süresi rapor süresine dahil edilmez.
- **Sıradakini iptal et:** Çalışan dosyaya dokunmadan sıradaki dosya (veya kartındaki “Sırayı iptal et”) iptal edilir. “Hepsini iptal et” eski iptal davranışıdır.
- **Başarısız işlemi yeniden dene:** Hatalı/iptal kartında “Yeniden dene” ve toplu “Başarısızları yeniden dene (n)”. Her dosya, başarısız olduğu hedefle denenir; deneme sayısı raporda görünür.
- **İşlem geçmişi:** Üst menüdeki düğme. Her işlem (dosya adı, boyut, sonuç, süre, doğrulama) yalnızca bu cihazın localStorage alanında tutulur (en fazla 60 işlem); dosyaların kendisi saklanmaz. TXT/CSV/JSON dışa aktarma, süzme ve silme vardır.
- **Toplu çıktı klasörleme:** “Çıktı klasörleme ve rapor” bölümü: klasörsüz, hedef biçime / dosya türüne / tarihe / kaynak dosyaya göre klasörler, isteğe bağlı ana klasör ve ZIP’e rapor.txt + rapor.csv ekleme. Yalnızca “Hepsini ZIP indir”i etkiler; varsayılan eski düz düzendir.
- **Ayrıntılı işlem raporu:** Her toplu işlem sonunda panel: başarılı/başarısız/iptal sayıları, boyut farkı, süre, doğrulama özeti, dosya başına ayrıntı; kopyala, TXT, CSV, JSON.
- Kapsam: bu özellikler ana dönüştürme kuyruğu içindir; PDF ve fotoğraf araçları değişmedi.
- Yeni dosya `js/queue-tools.js`; `app.js`, `index.html`, `styles.css`, `sw.js` küçük eklemelerle güncellendi, motor ve biçim mantığı aynı. Service Worker önbellek sürümü `2.9.0`.
- Gizlilik notu: geçmiş yalnızca cihazda kalır; tarayıcı verisini temizlemek onu siler.

## v2.8.0 — Fotoğraf Metadata Stüdyosu
- Fotoğrafların dosya türü, boyutu, piksel ölçüleri ve değişiklik tarihi incelenebilir; JPEG dosyalarında EXIF içindeki kamera, çekim tarihi, pozlama, ISO, odak uzaklığı ve GPS alanları okunabildiği ölçüde gösterilir.
- Metadata temizlenmiş kopya oluşturma, görseli tarayıcıda yeniden kodlar ve bir ZIP arşivi olarak indirir. Orijinal dosya değiştirilmez; çıktı dosyası yeni bir dosya olarak indirilir.
- Metadata okuma ve temizleme cihaz üzerinde yapılır. EXIF dışındaki tüm biçimlere ait metadata alanlarının eksiksiz listelendiği iddia edilmez. Yeniden kodlama piksel sıkıştırmasını etkileyebilir; hareketli görseller tek kareye dönüşebilir.
- Araç mevcut `js/photo-tools.js` modülüne eklendi; ana dönüştürme motoruna ve mevcut araçların işleyişine müdahale edilmedi.
- Service Worker önbellek sürümü `2.8.0` olarak artırıldı.

## v2.7.0 — PDF düzenleme araçları
- PDF araçlarına yeni **PDF Düzenle** aracı eklendi: tüm sayfaları 90°/180°/270° döndürme, sayfa numarası ekleme (üst/alt orta) ve metin filigranı ekleme (ayarlanabilir saydamlık).
- Kaynak PDF değiştirilmez; düzenlenmiş kopya indirilir. İşlem tarayıcıda `pdf-lib` ile yapılır.
- Yeni özellik mevcut PDF araçlarına bağımsız bir modül olarak eklendi; ana dönüştürme motoru ve fotoğraf/video araçları değiştirilmedi.
- Service Worker önbellek sürümü `2.7.0` olarak artırıldı.

## v2.6.2 — PWA önbellek düzeltmesi
- `js/photo-tools.js` uygulamanın ana modülü tarafından içe aktarılmasına rağmen Service Worker SHELL listesinde eksikti; çevrimdışı açılışta modülün bulunamaması riski giderildi.
- `icons/maskable-512.png` SHELL önbelleğine eklendi.
- Service Worker ve manifest sürümü `2.6.2` olarak eşitlendi.
- ZIP içinde bulunmayan FFmpeg WASM dosyası ve CDN gereksinimi README içinde açıkça belirtildi; tam çevrimdışı çalışma garantisi verilmedi.

## PDF grubu eklendi
- “Hedef biçim ve profil” panelinde Resim / Video gibi yeni bir **PDF** grubu: **PDF Birleştir**, **PDF Böl** (seç · ayır · sil), **PDF → JPG** ve **JPG → PDF**. (PDF İmzala yok.)
- PDF işlemleri tarayıcıda çalışır, dosyalar cihazdan çıkmaz. Motorlar (`vendor/pdf-lib`, `vendor/pdfjs`) ilgili araç ilk kullanıldığında yüklenir; aynı kaynaklardan başarılı biçimde indirilen dosyalar Service Worker tarafından önbelleğe alınır.
- Yeni/değişen dosyalar: `js/pdf-tools.js` (yeni), `vendor/pdf-lib/`, `vendor/pdfjs/` (yeni), `index.html`, `styles.css`, `sw.js`; `js/app.js`'te yalnızca 3 satır (içe aktarma, başlatma, grubun yerleşimi).

## v2.6.1 — Açılış animasyonu geri geldi
- Logo animasyonlu açılış (netleşme, kare kare yaylanma, ışık süpürmesi, üst menü logosuna kenetlenme) lavanta temaya uyarlanarak geri eklendi.
- Alt çubuktaki turuncu renk eski manifestteki `theme_color: #f59e0b` değerinden gelir; telefon bunu önbellekte tutar. Manifest bağlantısına sürüm eklendi. Kalıcı çözüm: yüklü uygulamayı silip yeniden yükle.

## v2.6.0 — Telefon düzeni, alt çubuk, hızlı WebP
- **Açılır bölümler:** “Hedef biçim ve profil”, “Nasıl kullanılır?” ve teknik bilgiler tek dokunuşla açılıp kapanan kartlar oldu. Telefonda kapalı, geniş ekranda açık başlar; kapalıyken seçili biçim/çaba özeti görünür. Telefonda hero daha kompakt (rozet ve ipucu satırları gizlendi).
- **Alt çubuk:** sayfa zemini `html` düzeyine alındı, alt güvenli alan uygulama rengiyle doldurulur, `color-scheme` bildirildi. Turuncu çubuk sayfadan değil sistemden geliyorsa uygulamayı silip yeniden yükle.
- **WebP donma düzeltmesi:** libwebp kayıpsız 6/100 ayarı wasm'da 9 MP fotoğrafta dakikalar sürüyordu. Çabalar düşürüldü; >2,5 MP görselde en fazla “Dengeli”, >6 MP görselde “Hızlı” kullanılır. Resimlerde ilerleme çubuğu artık donmuş görünmez, büyük görselde uyarı çıkar, 2 dakikayı aşarsa işlem durdurulup tarayıcı kodlayıcısına geçilir.

## v2.5.3 — Sistem çubuğu rengi
- Manifest `theme_color` ve `background_color` sayfa zeminiyle (#f5f4ff) eşlendi; telefonda alttaki turuncu çubuk kalkar. Yüklü uygulama manifesti kendi yeniler (bir gün kadar sürebilir) ya da uygulamayı silip yeniden yükle.

## v2.5.2 — Telefonda bellek hatası düzeltmesi
- Büyük fotoğraflarda (ör. 9 MP HEIC) ffmpeg belleği yetmeyip çökerse JPEG/PNG/WebP hedeflerinde tarayıcının kendi kodlayıcısı otomatik denenir.

## v2.5.1 — İlerleme yüzdesi ve yeni sıra
- Sayfa sırası: halka (hedef) → dönüştürülecek dosyalar ve işlem kartları → düğmeler → dosya bırakma alanı → biçim/profil paneli. Dosya yokken kuyruk alanı gizlenir.
- Dönüştürme sırasında halkanın ortasında genel **% ilerleme** ve çevresinde ilerleme halkası; her dosya kartında ve “Dönüştür” düğmesinde de yüzde görünür. Bitince kısa süre “Bitti ✓” yazar.

## v2.4.0 — Etkileşimli biçim halkası
- Sağdaki halka artık **hedef biçim seçicidir**: biçime dokun, ortadaki **Dönüştür** düğmesine bas. Dosyayı doğrudan bir biçimin üstüne bırakırsan o biçime kendiliğinden çevrilir. Halka, aşağıdaki biçim etiketleriyle senkron çalışır.

## v2.3.0 — Yeni arayüz (sadeleştirilmiş)
- Açılış animasyonu, fazla rozetler ve “Güncelle” düğmesi kaldırıldı (güncelleme arka planda alınır, hazır olunca “Yeni Sürüm · Yükle” görünür).
- Nadir biçimler (JPEG 2000, QOI, PAM, TGA, AVI/MOV · FFV1/H.264, MKV · H.264, TIFF kareler) dahil tüm biçimler kendi gruplarında her zaman görünür.
- `js/app.js` de değişti.

- Lavanta/indigo renk dili, yuvarlak köşeli kartlar, gradyan düğmeler ve seçili etiketler; açık ve koyu tema.
- Açılış kartında **biçim halkası** (PNG, WebP, TIFF, JPEG, BMP, GIF, MKV, MP4).
- Daha ferah bırakma alanı, sade kuyruk kartları ve rehber. Yalnızca `index.html`, `styles.css`, `manifest.webmanifest`, `sw.js` değişti; `js/` dokunulmadı.

## Önceki güncelleme (v1.2.0)
- **1. Dönüşüm Hizalama (Signature) Açılış Animasyonu:** Açılışta optik netleşme, saat yönünde yaylanma, çapraz ışık süpürmesi ve üst menü logosuna kenetlenme geçişi.
- **Sadeleştirilmiş Üst Menü:** Teknik geliştirici rozetleri gizlendi; yerine **Uygulamayı İndir** (Android, masaüstü ve iOS Safari rehber destekli) ve **Güncellemeleri Kontrol Et** düğmeleri eklendi.
- **Nasıl Kullanılır Rehberi & Kurumsal Alt Bilgi:** 3 adımlı kullanım rehberi, sürüm bilgisi, Gizlilik Politikası, KVKK Aydınlatma Metni, Kullanım Koşulları ve Açık Kaynak Lisansları pencereleri eklendi.

## Kurulum / Dağıtım
Bu ZIP paketindeki dosyaları (`index.html`, `styles.css`, `manifest.webmanifest`, `sw.js`, `README.md`) mevcut `donusturucu/` klasörünüzdeki dosyaların üzerine yazmanız yeterlidir. `js/` ve `vendor/` klasörlerindeki yeni dosyaları (`js/pdf-tools.js`, `vendor/pdf-lib/`, `vendor/pdfjs/`) ve değişen `js/app.js`'i de kopyalayın; `icons/` klasörünüz olduğu gibi korunur.

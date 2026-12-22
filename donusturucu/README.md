# Kontak — Kayıpsız Resim ve Video Dönüştürücü (PWA)

Geliştirici: **Ozguler Forge** (`https://ozgulerforge.com.tr`)
İletişim: `iletisim@ozgulerforge.com.tr`
Sürüm: `v2.19.2`

Dönüştürme işlemleri tarayıcıda ve yerel olarak yapılır (`ffmpeg.wasm 0.12` / `FFmpeg 5.1.4`); kullanıcı dosyaları sunucuya yüklenmez. Bu ZIP paketinde yaklaşık 32 MB boyutundaki FFmpeg WASM dosyası bulunmaz; motor ilk kullanımda (internet gerekir) önce yerel `vendor/core/ffmpeg-core.wasm`, yoksa jsDelivr CDN kopyasından alınır ve **her iki durumda da** Service Worker tarafından cihazda önbelleğe alınır. Alt bilgideki motor satırında “çevrimdışı hazır ✓” görünüyorsa dosyanın Cache Storage'da gerçekten bulunduğu doğrulanmıştır; görünmüyorsa çevrimdışı kullanım garanti edilmez. HEIC/HEIF için tarayıcı yerleşik desteği yoksa `heic2any` de CDN üzerinden yüklenir.
Dönüşüm sonrası desteklenen görüntü ve ses akışları yeniden çözülerek özetleri karşılaştırılır. Bu kontrol, kapsayıcı metadata, altyazı veya bütün dosyanın bit düzeyinde aynı kaldığını tek başına kanıtlamaz.

## v2.19.2 — PDF çıktılarında indirme öncesi önizleme

- PDF birleştirme, bölme, sayfa düzenleme ve küçültme sonuçları indirme düğmesi açılmadan önce sayfa önizlemesinde gösterilir.
- PDF → JPG sonuçları görsel önizlemesiyle, JPG → PDF sonuçları oluşturulan PDF sayfalarıyla kontrol edilebilir. Çoklu çıktılarda ZIP indirme, önizleme hazır olana kadar kilitli kalır.
- OCR metni zaten görülebilir; Word içeriği metin/tablo olarak, Excel içeriği sayfa/satır tablosu olarak indirmeden önce gösterilir. İlgili DOCX/XLSX indirme düğmeleri önizleme hazır olunca açılır.
- PDF önizlemeleri ve görsel object URL'leri temizleme/yeni sonuçta serbest bırakılır; Word önizlemesi sayfa düzenini birebir temsil etmediğini, Excel önizlemesi ise gösterilen satır/sayfa sınırlarını açıklar.
- Duman testleri önizleme alanını ve indirme düğmesinin önizleme tamamlanınca etkinleşmesini kontrol eder.

Değişen dosyalar: `js/pdf-tools.js`, `js/pdf-advanced.js`, `index.html`, `styles.css`, `sw.js`, `tests/smoke.js`, `README.md`.

## v2.19.0 — PDF Stüdyosu sadeleştirildi

- **PDF Küçült (eski “Sıkıştır”):** Kalite/yöntem seçicileri kalktı; tek düğme ve isteğe bağlı **hedef boyut (MB)**. Boş bırakılırsa dengeli sıkıştırır; hedef girilirse o boyuta inene dek kademeli dener. Yazılar önce korunur, hedefe başka türlü inilemezse sayfalar görsele çevrilir ve kullanıcıya söylenir. Kazanç azsa “Metni görsele çevirerek küçült” düğmesi çıkar.
- **Araç sayısı 10 → 7:** “PDF Düzenle” kaldırıldı; döndürme, sayfa numarası ve filigran **Sayfaları Düzenle** aracına taşındı (yeni “Tüm sayfaları döndür” düğmesiyle). OCR, Word ve Excel tek karta (**Metin ve Belge Çıkar**) alındı; çıktı türü sekmeyle seçilir. Excel “deneysel” olarak işaretlendi. “Gelişmiş araçlar” bölümü kalktı.
- **Metinler kısaltıldı;** Word çıktısının “düz metin ve basit tablolar” olduğu açıkça yazıldı.
- **Başka araçtan alınan dosya** artık “Daha önce yüklediğiniz dosya alındı · Kaldır” satırıyla görünür.
- **İptal düğmesi:** PDF→JPG, Küçült, OCR, Word ve Excel gibi uzun işlemlerde görünür.
- **Büyük dosya uyarısı:** 100 MB üstü dosyalarda (özellikle telefonda) bellek uyarısı gösterilir.
- **İnternetsiz OCR:** “Metin ve Belge Çıkar” altındaki düğme OCR bileşenlerini (~13 MB) önceden indirip önbelleğe alır; internet kapalıyken OCR çalıştığı doğrulandı.
- “Tek tek indir” düğmesi (tarayıcılar çoklu indirmeyi engelliyor) ve `alert()` kaldırıldı.
- **Duman testi:** `tests/` klasörü (`make_fixtures.py`, `smoke.js`) PDF bölümünün 19 uçtan uca kontrolünü çalıştırır.

Değişen dosyalar: `index.html`, `styles.css`, `sw.js`, `js/pdf-tools.js`, `js/pdf-extras.js`, `js/pdf-advanced.js`, `js/pdf-stamp.js` (yeni), `tests/*` (yeni), `README.md`.

## v2.18.18 — PDF araçları hata düzeltmeleri

- **PDF Sıkıştır ve Sayfa Sırala açılıyordu hata veriyordu:** pdf.js 6'da `PDFDocumentProxy.destroy()` yok; belgeler artık `loadingTask.destroy()` ile kapatılıyor (tüm PDF araçlarında bellek sızıntısı da giderildi).
- **Çift yükleme:** İlk dosya seçiminde ortak dosya olayı aracı geri tetikliyor, Birleştir ve JPG→PDF dosyaları iki kez ekliyordu. Kendi paylaşımımız artık olayı yok sayıyor.
- **Sayfa kutucukları:** Böl ve PDF→JPG'deki sayfa düğmeleri seçimi siliyordu; düzeltildi.
- **PDF Sıkıştır yeniden yazıldı:** Varsayılan “Metni koru” yöntemi yalnızca gömülü JPEG görselleri küçültür (metin/bağlantı korunur). “Sayfaları görsele çevir” yönteminde çözünürlük doğru hesaplanır, sayfa boyutu artık %75'e küçülmez. Çıktı küçülmezse orijinal korunur, büyümüş dosya sunulmaz.
- **Sayfa Sırala:** Ortak font/görseller sayfa başına kopyalanmıyor; çıktı dosyası şişmiyor.
- **PDF Düzenle:** Türkçe karakterli filigran (ğ ş ı İ …) çalışıyor; filigran ve sayfa numarası döndürülmüş sayfalarda, CropBox'lı sayfalarda doğru konumlanıyor, filigran sayfaya sığdırılıyor.
- **PDF→Excel:** Türkçe binlik ayracı doğru okunur (“1.500” → 1500); 12+ haneli kodlar metin kalır.
- **PDF→Word:** ₺ € • # gibi simgeler artık “bozuk metin” sayılmıyor; OCR yalnızca gerçekten daha fazla metin bulursa mevcut metnin yerine geçer. Tablo gölgesine eksik `w:val` eklendi.
- **OCR:** Sayfa çözünürlüğü ~300 DPI'ye yükseltildi (rakam/aksan doğruluğu için); işlem sürerken yeni dosya seçimi yok sayılıyor (sayfa karışması önlendi).
- **JPG→PDF:** HEIC/HEIF dosyaları destekleniyor (heic.js ile).
- **Parolalı PDF:** pdf.js ile açılan araçlar (PDF→JPG, OCR, Word, Excel, Sıkıştır, Sayfa Sırala önizlemesi) parola sorar. pdf-lib ile yazan araçlar parolalı PDF'i işleyemez ve bunu açıkça söyler.
- Hata iletileri Türkçeleştirildi; OCR/Word/Excel hataları artık uyarı renginde görünür.

Değişen dosyalar: `js/pdf-tools.js`, `js/pdf-extras.js`, `js/pdf-advanced.js`, `index.html`, `sw.js`, `README.md`.

## v2.18.17 — Simge header'a geri eklendi

- Üst sol köşede yeni Kontak Studio simgesi ve yanında yazı logosu birlikte gösterilir; “Ozguler Forge” alt yazısı kaldırılmış halde kalır. Açılış ekranındaki simge yeniden header'daki simgeye süzülür.

Değişen dosyalar: `index.html`, `styles.css`, `sw.js`, `README.md`.

## v2.18.16 — Yazı logosu

- Üst sol köşedeki simge ve “Ozguler Forge” alt yazısı kaldırıldı; “Kontak Studio” logodaki gibi kalın geometrik yazı (Figtree ExtraBold, cihazda barındırılır), lacivert “Kontak” ve turuncu geçişli “Studio” ile yazılıyor. Koyu temada “Kontak” açık renge döner.
- Açılış ekranındaki başlık aynı yazı logosunu kullanır; simge artık header'a uçmak yerine solarak kaybolur.

Değişen dosyalar: `index.html`, `styles.css`, `fonts/*`, `sw.js`, `README.md`.

## v2.18.15 — Yazı tipleri cihazda barındırılıyor

- Inter ve JetBrains Mono yazı tipleri artık Google Fonts yerine uygulamayla birlikte (`fonts/`, yaklaşık 380 KB, WOFF2, Türkçe karakterleri kapsayan latin + latin-ext alt kümeleri) sunulur. Yazı tipi için üçüncü taraf sunucuya istek gitmez; çevrimdışı da çalışır.
- Gizlilik Politikası ve Lisanslar metni buna göre güncellendi; yazı tipi lisansları (SIL OFL 1.1) `fonts/LICENSE-*.txt` olarak pakete eklendi.

Değişen dosyalar: `styles.css`, `fonts/*`, `index.html`, `sw.js`, `README.md`.

## v2.18.14 — Yeni Kontak Studio logosu

- Üst sol köşedeki eski dört kare işareti yeni Kontak Studio simgesiyle değiştirildi. Simge saydam arka planlıdır (`icons/kontak-mark.png`, `icons/kontak-mark-192.png`); açık ve koyu temada beyaz halka oluşturmaz.

Değişen dosyalar: `index.html`, `styles.css`, `sw.js`, `icons/kontak-mark*.png`, `README.md`.

## v2.18.13 — Yasal metinlerin güncellenmesi

- Kullanım Koşulları kapsamı fotoğraf, video, ses ve PDF araçlarını (hedef boyut/piksel ölçüsüyle sıkıştırma, yüz/plaka gizleme, OCR) kapsayacak şekilde genişletildi; kayıplı sıkıştırma ve otomatik sonuçlara ilişkin sorumluluk notu eklendi.
- Gizlilik Politikası'na Google Fonts üzerinden yazı tipi yüklendiği ve tercihlerin tarayıcı deposunda tutulduğu bilgisi eklendi.
- Açık Kaynak Lisansları listesine heic2any, MP4Box.js, Transformers.js/Whisper ve yazı tipleri eklendi; son güncelleme tarihi 16 Aralık 2026 yapıldı.
- Sürüm başına yasal metin kontrol listesi `index.html` içindeki `LEGAL_UPDATED` yorumuna yazıldı.

Değişen dosyalar: `index.html`, `sw.js`, `README.md`.

## v2.18.12 — Fotoğraf boyutlandırma ayarlarının sadeleştirilmesi

- Ayarlar üç soruya indirildi: (1) kaç piksel, (2) dosya en fazla ne kadar, (3) hangi biçim. Çakışan “Üst sınır” ayarı kaldırıldı; yerini “Uzun kenar” seçeneği aldı.
- Seçimlere göre canlı özet cümlesi ve çakışma uyarısı (ör. PNG + sabit ölçü + hedef boyut) eklendi.
- Hazır piksel değerleri (800, 1024, 1280, 1920) eklendi; “Sınırsız” seçeneği eski “Kaliteyi koru” yerine geçti. Dosya adı ve büyütme seçenekleri “Daha fazla seçenek” altına alındı.

Değişen dosyalar: `js/photo-tools.js`, `index.html`, `styles.css`, `sw.js`, `README.md`.

## v2.18.11 — Sade alt bilgi ve temaya duyarlı OForge logosu

- Alt bilgi ortalı ve sade bir düzene geçirildi: yasal bağlantılar, OForge logosu, sürüm/geliştirici satırı ve motor durumu.
- Logo açık temada siyah yazılı, koyu temada beyaz yazılı sürümle (`icons/oforge-light.png`, `icons/oforge-dark.png`) cihaz temasına göre otomatik değişir.

Değişen dosyalar: `index.html`, `styles.css`, `sw.js`, `icons/oforge-*.png`, `README.md`.

## v2.18.10 — Fotoğraf boyutlandırmada piksel ölçüsü belirleme

- Fotoğraf Boyutlandır ve Sıkıştır sayfasına **Piksel** satırı eklendi: genişlik, yükseklik ya da uzun kenar için istenen piksel değeri girilir (ör. 1024); diğer kenar en-boy oranına göre otomatik hesaplanır.
- Ölçü sabit olduğunda hedef dosya boyutuna yalnızca kalite ayarlanarak ulaşılır (kalite alt sınırı %20). Hedef bu ölçüde tutturulamazsa dosya listesinde belirtilir.
- İsteğe bağlı “Küçük fotoğrafları büyütme” seçeneği eklendi.

Değişen dosyalar: `js/photo-tools.js`, `index.html`, `sw.js`, `README.md`.

## v2.18.7 — Video doğrulama kilitlenmesi düzeltmesi

- Video kare doğrulamasına kesin zaman sınırı eklendi: kısa videolarda en az 60 saniye, video süresine göre artan süre ve en fazla 5 dakika.
- Zaman aşımı dolduğunda sonuç, FFmpeg motorunun yeniden başlatılması beklenmeden arayüze bildirilir. Motor sıfırlama işlemi arka planda başlatılır; bu işlem takılsa bile kuyruk %80 aşamasında beklemez.
- Doğrulama sırasında FFmpeg ilerleme olayı gelmese de ilerleme göstergesi güncellenir. Zaman aşımında dönüştürülmüş çıktı korunur; yalnızca doğrulama sonucu başarısız/zaman aşımına uğramış olarak raporlanır.
- Alt bilgi, Hakkında sayfası, manifest parametresi ve Service Worker önbellek sürümü birlikte güncellendi.

Değişen dosyalar: `js/app.js`, `index.html`, `sw.js`, `README.md`.

## v2.18.4 — PDF→Word OCR seçiminde kalite denetimi

- OCR çıktısı artık daha uzun olduğu için metin katmanının yerine geçirilmez. Değiştirme kararı okunabilirlik, bozuk karakter işaretleri, anlamlı metin miktarı ve Tesseract güven puanıyla verilir.
- Kaynak metin okunabilir ve OCR metni büyük ölçüde aynıysa doğru metin katmanı korunur; bozuk veya çok seyrek metinde yalnızca yeterli kalitedeki OCR seçilir. Düşük güvenli OCR, zorla OCR seçeneğinde bile kaynağı ezmez.
- Word arayüz notu ve Service Worker önbellek sürümü güncellendi.

Değişen dosyalar: `js/pdf-advanced.js`, `index.html`, `sw.js`, `README.md`.

## v2.18.3 — PDF→Word tablo yanlış pozitiflerini azaltma

- Word tablo algılaması artık yalnızca bir satırda birden çok metin parçası görülmesine dayanmaz; sütun hizasının satırlar boyunca kararlılığı ve kısa/değer ya da sayısal hücre yapısı birlikte doğrulanır.
- Paragraf benzeri uzun cümle satırları Word tablolarına çevrilmez; düzeni belirsiz bloklar normal metin olarak korunur. Aynı güven ölçütü OCR ile çıkarılan satırlara da uygulanır.
- Word arayüz notu ve Service Worker önbellek sürümü güncellendi.

Değişen dosyalar: `js/pdf-advanced.js`, `index.html`, `sw.js`, `README.md`.

## v2.18.2 — PDF→Excel kısmi tarama OCR düzeltmesi

- OCR artık yalnızca metin katmanı bulunmayan sayfalarda değil, PDF.js operatörlerinden görüntü içeren sayfalarda da çalışır.
- OCR satırları metin katmanı satırlarıyla sayfa konumuna göre birleştirilir; benzer satırlar yinelenmeden aktarılır. Çıktı notunda OCR kullanılan sayfa sayısı gösterilir.
- OCR seçeneği ve arayüz açıklaması bu davranışa göre güncellendi; Service Worker önbellek sürümü artırıldı.

Değişen dosyalar: `js/pdf-advanced.js`, `js/pdf-tools.js`, `index.html`, `sw.js`, `README.md`.

## v2.18.1 — PDF→Excel sütun eşleştirme düzeltmesi

- PDF→Excel aktarımında sütunlar artık sayfa genelindeki sabit X başlangıç kümelerine göre değil, her satırdaki hücrelerin soldan sağa sırasına göre eşleştirilir. Bu, değişken genişlikli veya sağa/ortalanmış içeriklerde hücrelerin yanlış sütuna kaymasını önler.
- Eksik hücreli ve fazla parçalanmış satırlarda yerel sütun konumları yardımcı eşleştirme olarak kullanılır; sayfadaki ayrı tablolar kendi sütun sayılarını belirleyebilir.
- PDF→Excel açıklaması güncellendi ve Service Worker önbellek sürümü artırıldı.

Değişen dosyalar: `js/pdf-advanced.js`, `index.html`, `sw.js`, `README.md`.

## v2.18.0 — Kare seç (anında)

Video Stüdyosu'na **“Kare seç (anında)”** modu eklendi. “Kare ayıkla” ffmpeg.wasm ile her kareyi PNG’ye kodlayıp ZIP’lediği için
10 sn’lik bir videoda bile dakikalarca sürüyordu; yeni mod ffmpeg’i hiç kullanmaz.

- **Hızlı yol (MP4 / MOV / M4V):** `vendor/mp4box` ile ayrıştırılır, tarayıcının **WebCodecs `VideoDecoder`** (donanım) çözücüsüyle çözülür.
  Şerit iki aşamada dolar: önce yalnızca anahtar karelerle anında (seyrek), sonra arka planda tüm karelerle yoğunlaşır; kullanıcı bir kareye giderken tarama duraklar.
  Durum satırı hangi modun çalıştığını (“Hızlı mod (WebCodecs)” / “Yedek mod (<video>)”) her zaman gösterir. Seçilen kare, en yakın anahtar kareden itibaren
  çözülerek **tam çözünürlükte ve kare-doğru** alınır; B-kareler ve telefon videolarındaki 90°/180°/270° döndürme meta verisi dikkate alınır.
- **Yedek yol (WebM, MKV …, ya da kodek WebCodecs’te yoksa):** `<video>` öğesiyle arama (seek); kare sayısı süre × kare hızından tahmin edilir.
- Kare kare gezinme (← → / Shift = 10 kare / Home / End), **PNG indir**, **panoya kopyala**, birden çok kareyi seçip **ZIP indir**.
- Her şey tarayıcıda yapılır; dosya sunucuya gitmez. Eski “Kare ayıkla” (her kare → ZIP) olduğu gibi duruyor.
- Sınırlar: MP4 hızlı yolunda sıkıştırılmış örnekler belleğe alınır (2 GB üstü dosyalar yedek yola düşer). PNG renkleri tarayıcının
  gösterdiğiyle aynıdır; etiketsiz (renk matrisi belirtilmemiş) videolarda ffmpeg yolundan çok az farklı olabilir.

Değişen / eklenen dosyalar: `js/frame-picker.js` (yeni), `vendor/mp4box/` (yeni), `index.html`, `js/app.js`, `styles.css`, `sw.js`.

## v2.17.0 — Düzeltmeler ve video araçları
- **Video:** Tek sayılı boyutlu videolarda kırp/sıkıştır/sessize al/döndür/FPS artık hata vermez; “Çözünürlük” yukarı ölçeklemez; kırpmada `-ss` girişten önce (hızlı); sıkıştırma `veryfast` kullanır ve sonuç kaynaktan büyükse uyarır; birleştirme ilk videonun yönüne/fps'ine göre çerçeve seçer.
- **Yeni:** “Hedef boyuta sıkıştır” (MB; hedef aşılırsa ikinci geçiş) ve “Bitrate ayarla”. Video araçlarına **İptal** düğmesi, çökme sonrası motoru yeniden başlatma ve işlem öncesi bellek onayı eklendi.
- **Ses:** Sessizlik kırpma yalnızca baş/son sessizliği siler; `.opus`/`.wma` ile düzenleme çalışır; Ses Stüdyosu artık ana FFmpeg motorunu paylaşır (tek wasm örneği); Whisper worker/kayıt hataları giderildi.
- **HEIC:** Ana kuyruk `js/heic.js` ortak modülünü kullanır; `vendor/heic2any` yerel kopyası pakete eklendi (çevrimdışı çalışır). HEIC kartlarında PNG ara katmanı uyarısı gösterilir.
- **Service Worker:** Sürüm artırıldı; `heic.js` ve `heic2any` önbelleğe alınır; manifest sorgu parametresi eşleşir; 206 yanıtlar önbelleğe yazılmaz.
- **Bilinen sınır:** Whisper modeli ve `transformers.js` hâlâ CDN'den (jsDelivr/Hugging Face) yüklenir; ilk kullanımda internet gerekir.

## v2.13.0 — Stüdyo çarkı
- **Yeni ana ekran:** Format seçen halka, beş stüdyodan oluşan çarka dönüştü: Fotoğraf, Video, PDF, Ses, İşlem Merkezi. Çarkın içindeki biçim etiketleri, ortadaki “Dönüştür” düğmesi ve alt açıklama kaldırıldı. Bir dilime dokununca (ya da klavyede Enter) o stüdyoya girilir; dosya çarkın üstüne bırakılırsa türüne uygun stüdyo kendiliğinden açılır.
- **Fotoğraf Stüdyosu:** Fotoğrafla ilgili tüm araçlar tek yerde, sekmeler halinde: Dönüştür · Boyutlandır ve sıkıştır · Düzenle · Yüz ve plaka gizleme · Metadata. Ayrı bir fotoğraf özelliği kalmadı.
- **Video Stüdyosu:** Video dönüştürme, kare ayıklama ve hareketli resim hedefleri.
- **PDF Stüdyosu:** Birleştir, Böl, PDF → JPG, JPG → PDF, PDF Düzenle.
- **İşlem Merkezi:** Bütün dosyalar, işlem kuyruğu denetimleri (duraklat, iptal, yeniden dene, ZIP), çıktı klasörleme, işlem raporu ve geçmiş.
- **Ses Stüdyosu:** Uygulamada henüz ses aracı olmadığı için şimdilik bilgilendirme sayfası gösterir.
- Stüdyolar `#photo`, `#video`, `#pdf`, `#audio`, `#hub` bağlantılarıyla açılır; tarayıcı geri tuşu çarka döner. Hedef biçim listesi ve hızlı profiller bulunulan stüdyoya göre süzülür.
- Dönüştürme motoru, biçim mantığı ve araç modülleri değişmedi. Değişen: `index.html`, `styles.css`, `js/app.js`, `sw.js`. Service Worker önbellek sürümü `2.13.0`.

## v2.12.0 — Bellek yönetimi
Hepsi tarayıcıda çalıştığı için bellek ana kısıttır. Bu sürüm, bellek kullanımını **azaltır, önceden tahmin eder ve kritik seviyede uyarır**. Tahminler ve eşikler ölçüm değil kaba sezgisel hesaptır (aşağıdaki “Sınırlar”a bak).

- **İşlem öncesi tahmini bellek (`js/memory.js`):** Hazır her dosya kartında “Tahmini bellek ≈ …” görünür (piksel sayısı × piksel biçimi × hedef kodlayıcı çarpanı; videoda kare tamponları + çıktı boyutu). Yüksek ise renkli uyarı çıkar. Tahmin, o an seçili hedef biçime göredir.
- **Büyük dosyalarda bellek kontrolü:** “Dönüştür”e basınca tahmini ihtiyaç cihaz bütçesini aşan dosyalar ya da bellekte tutulan çıktılarla birlikte bütçeyi dolduracak toplu işler için onay sorulur; iptal edersen işlem başlamaz. Bütçe `navigator.deviceMemory` varsa ondan (≈ %30), yoksa telefon için 1 GB / masaüstü için ffmpeg.wasm tavanından türetilir.
- **İşlem sonrası geçici veri temizliği:**
  - Ağır bir işten sonra (tahmini wasm belleği ≥ 256 MB) ya da her 20 dosyada bir ffmpeg çekirdeği yeniden başlatılır; wasm yığını kendiliğinden küçülmediği için tek yol budur. Bedeli: her yeniden başlatmada birkaç saniye.
  - Kare dizisi çıktısında kareler okunur okunmaz Blob'a alınır ve (doğrulama kapalıysa) wasm belleğinden hemen silinir; tüm kareler aynı anda JS yığınında tutulmaz.
  - ffmpeg günlüğü işlem başına son 400 satırla sınırlandı (uzun videolarda binlerce uyarı satırı birikmesin).
- **Object URL / Blob serbest bırakma:**
  - Çıktılar için kalıcı Object URL tutulmaz; indirme düğmesi geçici URL üretir (60 sn sonra bırakılır).
  - Küçük önizlemeler artık tam boyutlu dosyadan değil, sırayla üretilen ~224 px'lik kopyadan çizilir (50 MP bir JPEG'i her kartta tam çözünürlükte çözdürmez). Tam çözünürlük yalnızca “Önce / Sonra” penceresi açıkken, geçici URL ile kullanılır; pencere kapanınca URL'ler bırakılır ve DOM temizlenir.
  - Kuyruktan kaldırma (×) ve Temizle, önizleme URL'lerini bırakır ve çıktı Blob referanslarını düşürür.
  - Yeni **“İndirilenleri bellekten bırak”**: indirilmiş çıktıların Blob'unu serbest bırakır; kartta “indirildi, bellekten bırakıldı” yazar. Bırakılan çıktı tekrar indirilemez/ZIP'e girmez (yeniden dönüştürmen gerekir).
- **Parçalı ZIP:** Blob girdileri artık tümüyle belleğe okunmaz; CRC 4 MB'lık parçalarla hesaplanır ve Blob arşive referansla eklenir (tepe bellek arşiv boyutu değil, tek parça kadardır). Bu, fotoğraf/PDF araçlarındaki ZIP'leri de kapsar. Ana kuyrukta “Hepsini ZIP indir”, çıktılar toplamı bütçeye göre büyükse (ZIP64 yok, 4 GB sınırı) sırayla birden çok bağımsız ZIP'e (`…-1-of-3.zip`) bölünür; rapor dosyaları ilk cilde girer.
- **Kritik bellek uyarısı:** Her 3 saniyede bellekte tutulan çıktılar, (Chromium'da) JS yığını ve depolama kotası izlenir; eşik aşılınca “Bellek doluyor / kritik seviyede” çubuğu çıkar ve “İndirilenleri bellekten bırak”, “Hepsini ZIP indir” eylemlerini sunar. Sarı uyarı kapatılabilir; kritik uyarı yeniden gösterilir.
- Yeni dosya: `js/memory.js` (Service Worker kabuğuna eklendi). Değişen: `js/app.js`, `js/zip.js`, `js/engine.js`, `js/queue-tools.js`, `index.html`, `styles.css`, `sw.js`. Önbellek sürümü `2.12.0`.

**Sınırlar (dürüst not)**
- ffmpeg.wasm tavanı olarak ~2 GB **varsayılmıştır** (çekirdek derlemesine bağlı; doğrulanmadı). Tahmin katsayıları (kodlayıcı çarpanları, ileri bakış kare sayısı, çıktı/ham oranı) kaba sezgiseldir; gerçek kullanım iki yöne de sapabilir.
- Tarayıcı, wasm çalışan Worker'ın gerçek bellek kullanımını sayfaya bildirmez; “kritik” uyarısı gerçek RSS değil, tutulan çıktı + (varsa) JS yığını + depolama kotası üzerinden dolaylı bir göstergedir. Chromium dışında JS yığını bilgisi yoktur. Chromium büyük Blob'ları diske taşıyabilir; Safari genelde bellekte tutar, bu yüzden uyarı muhafazakârdır.
- Kayıpsız büyük videolar (örn. 1080p, birkaç dakika) çıktısı birkaç GB olacağı için ffmpeg.wasm'a sığmaz; tahmin bunu işlem başlamadan gösterir, ama çözüm kısa parçalara bölmektir (uygulama bölme yapmaz).
- **Kapsam dışı kaldı:** Fotoğraf Düzenle'nin kıyaslama için tuttuğu tam çözünürlüklü referans PNG'leri, PDF birleştirme/bölme bellek kullanımı ve File System Access API ile ZIP'i doğrudan diske akıtma. Bu araçlar yalnızca paylaşılan ZIP iyileştirmesinden yararlanır.
- Test: mantık Node'da, arayüz akışı jsdom'da sahte motorla denendi (ZIP bütünlüğü `unzip`/Python ile doğrulandı). Gerçek tarayıcıda gerçek ffmpeg.wasm ile bellek ölçümü yapılmadı.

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
- **PDF Birleştir**, **PDF Böl**, **PDF → JPG**, **JPG → PDF**, **PDF Düzenle**, **PDF Metin Tanıma (OCR)** ve **PDF → Word**.
- PDF işlemleri tarayıcıda çalışır, dosyalar cihazdan çıkmaz. OCR, Tesseract.js ve Türkçe dil verisini ilk kullanımda yerel vendor dosyalarından alır; aynı-origin kaynaklar Service Worker tarafından istendiğinde önbelleğe alınır. PDF → Word, metin katmanını aktarır ve metinsiz/taranmış sayfalarda isteğe bağlı Türkçe OCR uygular. Karmaşık sayfa düzeni ve tablolar birebir korunmayabilir.
- Yeni/değişen dosyalar: `js/pdf-tools.js`, `js/pdf-advanced.js`, `vendor/pdf-lib/`, `vendor/pdfjs/`, `vendor/tesseract/`, `vendor/tesseract-core/`, `vendor/tessdata/`, `index.html`, `styles.css`, `sw.js` ve `js/app.js`.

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
Bu ZIP paketindeki dosyaları (`index.html`, `styles.css`, `manifest.webmanifest`, `sw.js`, `README.md`) mevcut `donusturucu/` klasörünüzdeki dosyaların üzerine yazmanız yeterlidir. `js/` ve `vendor/` klasörlerini de yeni içerikleriyle kopyalayın; PDF OCR için `vendor/tesseract/`, `vendor/tesseract-core/` ve `vendor/tessdata/` klasörleri gereklidir. `icons/` klasörü olduğu gibi korunur.

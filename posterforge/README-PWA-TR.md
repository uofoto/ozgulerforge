# PosterForge Studio Pro — PWA 2.4.1

## Kurulum
1. Bu klasörün içeriğinin tamamını GitHub Pages kök dizinine yükleyin.
2. `index.html`, `manifest.webmanifest`, `sw.js` ve `icons/` klasörü aynı kökte olmalı.
3. GitHub Pages HTTPS üzerinden yayımlanmalıdır.
4. Siteyi telefonda açın. Tarayıcı menüsünden **Ana ekrana ekle / Uygulamayı yükle** seçeneğini kullanın. Destekleyen tarayıcılarda üstteki **Yükle** düğmesi görünür.

## PWA kapsamı
- Uygulama kabuğu ve ikonlar önbelleğe alınır.
- İlk açılış için internet gerekir.
- Tailwind CSS (derlenmiş), jsPDF, Lucide ve yazı tipleri `assets/` klasöründen yerel sunulur ve kurulumda önbelleğe alınır; harici CDN kullanılmaz. Tailwind sınıfları değişirse `assets/tailwind.css` yeniden derlenmelidir.
- Güncelleme algılandığında uygulama yenileme bildirimi gösterir.

## Yayın öncesi yasal kontrol — zorunlu
`index.html` içindeki Yasal Bilgiler ekranında bulunan:
- `[Yayıncı adı veya işletme unvanı eklenmelidir]`
- `[Geçerli e-posta ve tebligat adresi eklenmelidir]`

alanlarını gerçek bilgilerle değiştirin. KVKK aydınlatma yükümlülükleri, veri sorumlusu bilgileri, üçüncü taraf CDN/Google Fonts veri akışları ve olası yurt dışına aktarım konuları gerçek dağıtım yapılandırmasına göre hukuk uzmanı tarafından kontrol edilmelidir. Hazır metin, hukuki danışmanlık veya mevzuata tam uyum garantisi değildir.

## Sürüm
- İlk yayın: 21.11.2026
- Son güncelleme: 15.12.2026
- Güncel sürüm: 2.4.1
- Mobil düzen, PWA manifesti, servis çalışanı, yükleme/güncelleme akışı ve uygulama içi yasal bilgilendirme.


## PosterForge Studio Pro 2.3.0 — Geliştirmeler
- Görsel yerleşimi: kırp/doldur, tam görseli koru ve esnet seçenekleri.
- Doldur modunda önizleme tuvali üzerinde sürükleyerek kırpma konumu ayarı.
- Sayfa sayfa küçük önizlemeler ve A1, A2… / A2, B2… montaj etiketleri.
- Baskı öncesi boyut, sayfa sayısı, yön ve efektif DPI kontrolü.
- Efektif kaynak DPI analizi ve kalite uyarısı.
- Ayrı montaj kılavuzu PDF çıktısı.
- PDF baskı kontrol onayı ve %100 gerçek boyut uyarısı.


## 2.3.1 — Alt bilgi sayfaları düzeltmesi
- Hakkında, Gizlilik Politikası ve Kullanım Koşulları bağlantıları için bağımsız ve olay yakalama aşamasında çalışan açma/kapama yöneticisi eklendi.
- Yasal bilgi penceresi görünürlük, kaydırma ve ESC ile kapatma davranışları sağlamlaştırıldı.
- Servis çalışanı önbellek sürümü yükseltildi; eski PWA kabuğunun güncel sayfayı gölgelemesi engellendi.


## PosterForge Studio Pro 2.3.3 — Aydınlık tema
- Kasvetli siyah arayüz, ferah açık renkli çalışma alanına dönüştürüldü.
- Kırık beyaz yüzeyler, yumuşak mavi/lila vurgular ve mint tonları kullanıldı.
- Paneller, alt bilgi, ayarlar, önizleme kartları ve iletişim pencereleri açık temaya uyarlandı.
- Kontrast, form alanları ve klavye odak durumları iyileştirildi.
- PWA servis çalışanı önbellek sürümü yükseltildi.


## Sürüm 2.3.4 — Uygulama içi montaj kılavuzu
- Montaj kılavuzu artık ayrı PDF açmak yerine uygulama içinde kart tabanlı bir pencerede görüntülenir.
- Sayfa planı, A1/B1 benzeri sayfa etiketleri ve poster/baskı özeti dinamik olarak gösterilir.
- PDF çıktısı, kılavuz ekranındaki isteğe bağlı indirme düğmesine taşındı.
- Service worker önbelleği 2.3.4 sürümüne yükseltildi.


## Sürüm 2.3.5 — Okunabilir açık tema
- Açık temadaki soluk metinlerin kontrastı artırıldı.
- Form alanları, açıklamalar, küçük etiketler ve kart yüzeyleri daha net hâle getirildi.
- Üst araç çubuğundaki ölçü kapsülü açık temayla uyumlu olacak şekilde düzenlendi.
- Önceki uygulama içi montaj kılavuzu korunmuştur.


## Sürüm 2.3.6 — Kontrast düzeltmesi
- Duvar Boyutu Özeti kartı açık ve yüksek kontrastlı yüzeye dönüştürüldü.
- Kart başlığı, ölçü ve yaprak sayısı metinleri netleştirildi.
- Canlı Önizleme / Orijinali Göster alt araç çubuğu açık yüzeye alındı.


## Sürüm 2.3.7 — Hata düzeltmeleri
- **Kritik:** Arayüzde bulunmayan `customPaperW/H` alanları yüzünden ana betik çöküyordu; başlangıç görseli, geri al/yinele, Kaydet/Aç, kontrast/parlaklık, hazır ayarlar, servis çalışanı ve “Yükle” düğmesi çalışmıyordu. Giderildi.
- Önizleme, PNG ve PDF artık aynı raster motorunu kullanır (daha önce önizleme ile PDF farklı görünebiliyordu).
- Sayfa önizleme küçük resimleri halftone stillerinde yanlış ölçekte çiziliyordu; düzeltildi. Panel dar ekranlarda varsayılan kapalıdır ve açılıp kapatılabilir.
- iOS Safari gibi `canvas.filter` desteklemeyen tarayıcılarda parlaklık/kontrast/Vintage/Duotone/Siyah-Beyaz etkisiz kalıyordu; piksel tabanlı yedek eklendi.
- Güncelleme algılandığında sayfa kendiliğinden yenilenip açık çalışmayı kaybettiriyordu; artık yalnızca “Yenile”ye basınca güncellenir.
- Dikey kırpma sürükleme yönü ve hızı düzeltildi; dokunmatik sürükleme (touch-action) eklendi.
- Kaydırıcı hareketleri tek geri alma adımında birleşir (60 adımlık geçmiş doldurulmuyordu). Geri al, kağıt/yön düğmelerinin vurgusunu da geri yükler.
- Çok uzun/dar panolarda ve büyük çıktılarda tuval sınırı (iOS ~16 MP) aşılıp boş çıktı üretilmesi engellendi.
- 26’dan fazla sütunda PDF sayfa etiketi (AA, AB…) düzeltildi.
- Proje dosyası: orijinal görsel kayıpsız ve küçük boyutta saklanır; açılan dosyadaki ayarlar doğrulanır.
- Aynı dosya art arda seçilince yüklenmemesi, bildirim kutusunun konumu (`top-16`), üst üste binen bildirim zamanlayıcısı, mobil adres çubuğu yüksekliği (`dvh`) ve iOS’ta sayı alanlarına yazamama sorunu giderildi.
- Servis çalışanı hatalı (404/500) sayfayı çevrimdışı kabuk olarak saklamaz. Lucide sürümü sabitlendi (0.468.0).

## Sürüm 2.3.8 — Tam çevrimdışı
- Tailwind CDN, jsPDF, Lucide ve Google Fonts bağımlılıkları kaldırıldı; hepsi `assets/` altına gömüldü ve servis çalışanı bunları kurulumda önbelleğe alır. İlk açılış dahil internetsiz çalışır (OForge araç menüsü hariç; o çevrimiçi olunca yüklenir).
- Gizlilik metni buna göre güncellendi. `/oforge-bridge.js` ağdan önce alınır.


## Sürüm 2.4.0 — Yeni arayüz düzeni
- Mobilde akış: önce poster, sonra yatay sayfa şeridi, en altta sekmeli ayarlar (ayar paneli en çok %40 yükseklik).
- Masaüstünde üç bölge: solda ayarlar, ortada tuval, sağda sayfa şeridi.
- Başlık çubuğu sadeleştirildi; ölçü, sayfa ve efektif DPI rozeti öne çıkarıldı.
- Açık tema, dört ayrı yama yerine değişkenlere dayalı tek bloğa indirildi.
- Sayfa şeridi artık dar ekranlarda da varsayılan açık; tuval boyutu yeniden boyutlandırmada otomatik uyarlanır.


## Sürüm 2.4.1 — Mobilde ferah düzen
- Dar ekranda ayarlar kapalı bir alt panel olarak başlar; sekmeye dokununca açılır, açık sekmeye tekrar dokununca kapanır. Poster ekranın büyük kısmını kullanır.
- Panel açıkken sayfa şeridi gizlenir, poster nefes alır.
- Alt bilgi (Hakkında, Gizlilik, Kullanım Koşulları, İletişim) dar ekranda ayar panelinin sonuna taşınır.
- Şerit ve başlıkta boşluklar artırıldı, dokunma hedefleri büyütüldü.

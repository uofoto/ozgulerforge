# Değişiklikler

## 0.5.8 (sürüm 59)
- Toplu işlemler: arşivde “Seç” ile çoklu seçim; favori, klasöre taşı, listeye ekle, sil.
- Hızlı filtreler: Son dinlenen, Bugün eklenen, Kısa (<2 dk), Uzun (>10 dk).
- Akıllı ekleme: dosya/bağlantı/X/Instagram eklerken metinden klasör ve etiket önerisi.
- PWA kısayolları: “Son sesi devam ettir” ve “Ses ekle”.
- Yedek hatırlatması: 7 gündür yedek yoksa uyarı.

## 0.5.7 (sürüm 57)
- Masaüstü senkronu: ≥900px görünüm artık Stitch “Ana Sayfa (Masaüstü)” tasarımını izliyor. v56'da masaüstü hâlâ eski düzendeydi (180px yan menü, Ana Sayfa'da Ekle formu, mobil tasarımın dışında kalan kontrol paneli).
- Yan çubuk 240px: marka (logo · Ses Cebi · Kişisel arşiv), Ana Sayfa · Ekle · Kütüphane (kayıt rozetli) · Stüdyo · Ayarlar, altta “Çevrimdışı hazır · N kayıt · X dk” kartı. Aktif sekme mobildekiyle aynı renkte.
- Ana Sayfa (masaüstü) iki sütun: solda başlık, “Son dinlediğin” kartı ve son eklenenler; sağda klasör satırları ve “Çalma listelerim” özeti. “Ekle” artık ayrı bir sekme (Ana Sayfa ile Ekle birbirine karışmıyor).
- Üst çubuk: sayfaya göre pas rengi üst yazı + “Stüdyo” ve “Ses ekle” düğmeleri.
- Ekle sayfası masaüstünde form + son eklenenler yan yana; Kütüphane, Stüdyo ve Ayarlar aynı başlık ölçeği, kart ve çip biçimleriyle.
- Oynatıcı masaüstünde ekranın altında tam genişlik koyu çubuk (başlık · kontroller ve arama çubuğu · ses düzeyi · seçenekler); seçenekler yukarı açılan küçük pencerede. Yan çubuk ve bildirimler çubuğun yüksekliğine göre ayarlanır.
- Ayarlar ve diğer pencerelerde masaüstünde alt köşeler de yuvarlak; mobil tutamaç masaüstünde gizli.
- Mobil görünüm değişmedi (alt gezinme, mini oynatıcı, Ana Sayfa sırası aynı). Gezinme etiketleri tek kümeye indi.

## 0.5.6 (sürüm 56)
- Tasarım senkronu: Ana Sayfa'nın petrol yeşili + pas paleti artık tüm uygulamada geçerli (Ekle, Kütüphane, Stüdyo, Ayarlar, oynatıcı, açık ve koyu tema). Eski mor/gül renkler kaldırıldı; renk jetonları tek `:root` bloğunda.
- Alt gezinme tüm mobil ekranlarda aynı: Ana Sayfa · Ekle · Kütüphane · Ayarlar (Ekle belirgin hap düğmesi). Stüdyo, Ana Sayfa'daki düğmeden ve sesin ⋯ menüsünden açılır.
- Tüm mobil sayfalarda ortak üst çubuk: logo, “Ses Cebi” ve kayıt sayısı rozeti.
- Sayfa başlıkları ortak biçimde: küçük pas rengi üst yazı + serif başlık + açıklama (Ses ekle, Stüdyo, Ayarlar); Kütüphane başlığında “N kayıt · X dk” özeti.
- Ses satırları kart görünümünde (yuvarlak çal düğmesi, çalan satırda vurgulu çerçeve, favori kalbi pas renginde); klasör çubuğu hap biçimli çipler; “Tümünü dinle” dolu hap düğmesi.
- Mini oynatıcı yalnızca Ana Sayfa'da değil tüm mobil ekranlarda; başlığına dokununca tam oynatıcı açılır.
- Ayarlar çekmecesinde başlık görünür (Tercihler & Yedek · Ayarlar), bölüm başlıkları serif.
- Stüdyo dalga formu renkleri palete uyduruldu.

## 0.5.5 (sürüm 55)
- Ana Sayfa (mobil) baştan tasarlandı: üstte logo ve kayıt sayısı, “Kendi ses arşivin, hep yanında.” karşılaması, Ses ekle / Stüdyo düğmeleri, ilerleme çubuklu “Son dinlediğin” kartı (Devam et / Stüdyo), dokununca arşivi o klasöre süzen Klasörler, Son eklenenler listesi (çal / Stüdyo’da aç) ve “Tümünü dinle”.
- Ana Sayfa’da çalan ses için kompakt mini oynatıcı (çal/duraklat, sonraki). Başlığına dokununca tam oynatıcı açılır; diğer ekranlarda oynatıcı olduğu gibi kalır.
- Ekle formu, Kütüphane, Stüdyo, Ayarlar, yedekleme ve masaüstü düzeni değişmedi.

## 0.5.4 (sürüm 54)
- Chrome ZIP dosyalarının paylaşılmasına izin vermediği için “Drive / e-posta ile gönder” indirmeye düşüyordu. Artık aynı yedek “.zip.txt” adıyla paylaşılır (Chrome metin dosyalarına izin verir); “Yedeği yükle” bu adı olduğu gibi kabul eder.

## 0.5.3 (sürüm 53)
- “Drive / e-posta ile gönder” düzeltildi: yedek hazırlanırken dokunma hakkı süresi doluyordu ve paylaşım menüsü açılmıyordu. Artık yedek hazır olunca “Gönder” kartı çıkar, dokununca paylaşım menüsü açılır. Tarayıcı ZIP paylaşımına izin vermiyorsa yedek indirilir ve nasıl paylaşılacağı anlatılır.

## 0.5.2 (sürüm 52)
- Yedek: ses eklenince veya değiştirilince üstte şık bir “Yedeğini al” uyarısı çıkar (Yedek al · Drive/e-posta · Sonra). Ayarlar özet şeridinde yedek durumu görünür (“Yedek güncel · 2 gün önce” / “3 değişiklik yedeklenmedi”).
- “Drive / e-posta ile gönder”: yedek ZIP’i Android paylaşım menüsüyle doğrudan gönderilir.
- Kullanım kılavuzu: yedek nasıl alınır, nerede kaydedilir, nasıl yüklenir; not/etiket ve liste düzenleme bölümleri.
- Not ve etiket: ⋯ → “Not ve etiket”. Arama ad, not ve etiket içinde çalışır; satırdaki etikete dokununca o etikete göre süzülür. Yedeğe dahildir.
- Çalma listeleri: “Düzenle” ile sürükle-bırak sıralama, listeden çıkarma, yeniden adlandırma.
- Tema: Sistemi izle (otomatik) / Açık / Koyu döngüsü.
- “Ne yeni”: güncellemeden sonra kısa bir pencere; Ayarlar’dan da açılır.

## 0.5.1 (sürüm 51)
- Daha hızlı açılış: uygulama kabuğu (sayfa, betik, stil) artık önce önbellekten gelir, güncelleme arka planda iner; açılışta ağı beklemek yok. Kalıcı depolama isteği de açılışı bekletmez.
- Yeni uygulama simgesi: gül → mor → lacivert geçişli zemin üzerinde beyaz ses dalgası çubukları. Sade, açık ve koyu temada okunur. Maskable sürümü de aynı.

## 0.5.0 (sürüm 50)
- Mobilde Stüdyo sayfasının üstündeki “Stüdyo” başlığı ve açıklaması kaldırıldı.
- Ses satırındaki ⋯ menüsü ekranın altında kesilmiyor: yer yoksa düğmenin üstüne açılır, o da sığmazsa kaydırılabilir olur.

## 0.4.9 (sürüm 49)
- Alt çubuk 5 sekme oldu (Ana Sayfa, Kütüphane, **Ekle**, Stüdyo, Ayarlar); Ekle tam ortada, iki yanı simetrik. Stüdyo sekmesi mobilde geri geldi.
- Mobilde “Ses ekle” sayfa başlığı ve açıklaması kaldırıldı; Ayarlar çekmecesinde görünür başlık yok, yalnızca kapat düğmesi var.

## 0.4.8 (sürüm 48)
- Alt çubuk: mobilde 5 eşit sütun; **Ekle** düğmesi artık ekranın tam ortasında.  Sıra: Ana Sayfa, Kütüphane, **Ekle**, Ayarlar (Stüdyo sekmesi yine ⋯ menüsünde).
- Ayarlar ve yedek: kartlı yeni yerleşim. Üstte gradyanlı özet şeridi, “Yedekleme / Uygulama / Görünüm ve bilgi” grupları, yan yana eşit düğmeler, ikonlu ve oklu liste satırları.

## 0.4.7 (sürüm 47)
- Ad verme: X videosundan ya da bağlantıdan ses eklenince “Bu sese bir ad ver” penceresi açılır. X gönderisinin metni (bağlantılar atılıp ~60 karaktere kısaltılarak) ad önerisi olur; böylece arşivde aynı adı taşıyan onlarca kayıt birikmez. Pencereyi kapatmak önerilen adı korur.
- Kütüphane: sesler artık ekranın üstünde; “Çalma listelerim” arama ve klasörlerin altında katlanır tek satıra indi (liste sayısı satırda görünür, liste oluşturma/seçme sırasında kendiliğinden açılır).
- Ana Sayfa: karşılama kartı yalnızca arşiv boşken görünür. Arşiv doluyken “Son dinlediğin” (hiç çalınmadıysa “Son eklenen”) kartı, tek dokunuşla çal/duraklat düğmesiyle gelir.
- Alt çubuk dört öğeye indi: Ana Sayfa, Ekle, Kütüphane, Ayarlar. Ara sekmesi kalktı (arama Kütüphane’nin üstünde); Stüdyo sekmesi yerine her sesin ⋯ menüsünde “Stüdyo: kes ve düzenle” var. Masaüstü menüsü aynı.

## 0.4.6 (sürüm 46)
- Mobilde en üstte görünen sayfa başlığı (Ana Sayfa, Ara, Kütüphane, Stüdyo…) kaldırıldı; içerik doğrudan başlıyor. Masaüstü üst çubuğu aynen duruyor.
- Yeni renk dili: krem/terracotta yerine gece mavisi, canlı mor ve gül tonlarında bir palet. Açık tema lavanta-beyaz, koyu tema derin gece mavisi; karşılama kartı gül → mor → lacivert geçişli. `theme-color`, manifest renkleri, dalga formu renkleri ve uygulama simgesi yeni paletle eşitlendi.
- Tanı: uygulama açılmazsa boş ekran yerine hata ve dosya durumları gösterilir (`index.html`).

## 0.4.5 (sürüm 45)
**Yeni**
- Mobil alt çubukta ortada yükseltilmiş **Ekle** düğmesi. Ana Sayfa artık karşılama ve “Son eklenenler”i, Ekle ise yalnızca ses ekleme formunu gösterir. Arşiv boşken Ana Sayfa’da “İlk sesini ekle” düğmesi çıkar.
- Kütüphane sekmesinde mobilde de ses sayısı rozeti görünür (arşiv boşsa gizlenir).
- Mobil açılış: arşivde ses varsa Kütüphane, yoksa Ana Sayfa açılır.
- Tek, bütünlüklü renk dili: krem/kahve/terracotta paleti masaüstü dahil her yerde, serif başlıklar tüm ekran boyutlarında. Açık ve koyu tema yeniden dengelendi; kontrast oranları artırıldı. `theme-color` ve manifest renkleri paletle eşitlendi.
- Masaüstü menü sırası eski haline döndü (Sesler, Ekle, Stüdyo); masaüstünde “Ekle” için artı ikonu, başlık “Ses ekle”.

**Düzeltmeler**
- Güvenlik: yedek (ZIP) içinden gelen ses kimlikleri artık doğrulanır (yalnızca harf, rakam, `-`, `_`); geçersizse yeni kimlik üretilir ve çalma listeleri bu kimliklere göre eşlenir. Ses kimlikleri HTML özniteliklerine kaçışlanarak yazılır, `escapeHtml` her değeri metne çevirir.
- Android’de Paylaş menüsünden gelen dosya artık ekleme ekranını açar (önceden seçili dosya görünmeyen ekranda kalabiliyordu).
- Menü etkin durumu masaüstü/mobil geçişlerinde ve ekran döndürmede doğru kalır.

**Temizlik**
- Kullanılmayan `editorial_v34_css.md`, `vite.config.js`, `tsconfig.json`, `app.config.ts` ve `.gitkeep` silindi; adı yanlış olan `download` dosyası `.gitignore` oldu.
- `TODO.md` güncel duruma getirildi; `npm run check` yeni davranışları ve güvenlik düzeltmelerini de denetler.

## 0.4.4 (sürüm 44)
- Mobil alt çubuk beş eşit sekmeye çıkarıldı: Ana Sayfa, Ara, Kütüphane, Stüdyo ve Ayarlar. Stüdyo mikser/ekolayzır görünümünde yeni bir ikonla alt menüye alındı; mobil üstteki yinelenen Ayarlar düğmesi kaldırıldı.
- Masaüstü navigasyonu ve ayar çekmecesinin mevcut davranışı korundu; Service Worker önbelleği sürüm 44’e çıkarıldı.

## 0.4.3 (sürüm 43)
- Mobil alt gezinme, istenen dört sekmeye dönüştürüldü: Ana Sayfa, Ara, Kütüphane ve Ayarlar. Ara doğrudan arama alanını odaklar; Ayarlar mevcut çekmeceyi açar. Stüdyo mobil üst çubuk ve Ana Sayfa kısayoluyla erişilebilir kaldı.
- Mobilde sıcak krem, kahve ve terracotta paleti ile serif başlık vurguları uygulandı; masaüstü navigasyonu ve mevcut oynatma, arşiv, ekleme ve ayar akışları korundu.
- Service Worker önbelleği sürüm 43’e yükseltildi.

## 0.4.2 (sürüm 42)
- Çalma listesi kaydetme adımı tarayıcıya ait bloklayıcı `prompt()` penceresinden uygulama içi, mobil uyumlu ve klavye ile kullanılabilen adlandırma çekmecesine taşındı. Vazgeçme, kapatma, Enter ile kaydetme ve boş ad doğrulaması eklendi; mevcut seçim/kayıt akışı korunuyor.
- Service Worker önbelleği yeni arayüzü alması için sürüm 42'ye çıkarıldı.

## 0.4.1 (sürüm 41)
- Arşiv, çalma listeleri, ekleme/Stüdyo ekranları ve sabit oynatıcı için mobil öncelikli görsel yenileme: daha net başlık hiyerarşisi, yumuşak yeşil renk paleti, daha geniş dokunma alanları, düzenlenmiş kartlar ve daha okunaklı boş durum.
- Var olan özellikler, veri modeli ve akışlar korunmuştur; Service Worker önbelleği güncelleme için sürüm 41'e çıkarılmıştır.

## 0.4.1 (sürüm 40)
- Çalma modu artık döngüsel bir düğme değil, açık bir seçim alanı: “Tek sefer çal”, “Bu sesi tekrarla”, “Sırayla çal”, “Sırayı tekrarla” ve “Karıştır”.
- “Bu sesi tekrarla” tarayıcının yerel ses döngüsünü kullanır; parça bitince başka kayda geçmez. Tek seferlik mod parça sonunda durur; sırayla çalma yalnızca seçildiğinde sonraki kayda ilerler.
- Oynatma modu ve Service Worker sürümü 40'a yükseltildi; eski yüklemelerin yeni düzeltmeyi alması sağlandı.

## 0.4.1 (sürüm 39)
- Kişisel çalma listeleri oluşturma, yeniden açma ve arşivden seçilen şarkıları sırayla çalma; listeler ZIP yedeğine dahildir.
- Tek parçada varsayılan davranış bitince durmaktır; “Sürekli çal” aynı parçayı baştan tekrarlar. Çoklu seçim sırayla ilerler.
- Oynatıcıyı kapatma düğmesi ve seçili şarkılar için sayı/ad özeti.
- Spotify, YouTube ve web arama kısayolları kaldırıldı.
- Kaynak temizliği: kullanılmayan CSS varyantları, eski `public/` kopyaları, `cloud_sync_js.js` ve kökte yinelenen `build.mjs`, `check.mjs`, `server.mjs` kaldırıldı. Etkin betikler `scripts/` altında; MP3 kodlayıcı `lame.min.js` korundu.

## 0.4.1 (sürüm 36)
- Bağlantı alanları: alana dokununca eski bağlantı tümüyle seçilir (yapıştırmak eskisini değiştirir); X bağlantısı yapıştırılınca eski sonuçlar kalkar; × düğmesi bağlantıyı, durumu ve sonuçları siler; sesi arşive ekledikten sonra X alanı kendiliğinden boşalır.
- Ayarlar → Bulut: “⬇ Bulut yedeğini indir” buluttaki favori/dinleme yedeğini JSON dosyası olarak indirir.
- Yasal metinler tamamlandı (Gizlilik & Koşullar): Kullanım Koşulları, Gizlilik Politikası, KVKK Aydınlatma Metni, Sorumluluk Reddi ve Telif Bildirimi. Google girişi artık yurt dışı aktarım için açık rıza kutusu işaretlenmeden yüklenmez; ses ekleme onayına sorumluluk beyanı eklendi.
- Düzeltme: listeden bir sese basınca ses artık her zaman baştan başlar (eski “kaldığı yerden devam” kaydı yüzünden yarıdan başlıyordu; özellik kaldırıldı, eski kayıtlar temizlenir).
- Ayarlar → “Kullanım kılavuzu”: ses ekleme, dinleme, stüdyo, indirme, yedekleme, seslerin ne zaman silineceği ve sık sorulanlar.
- “Yedeği yükle” artık bulut yedeği JSON dosyasını da kabul eder (favoriler ve dinleme verisi mevcut verilerle birleştirilir).
- Düzeltme: ⋯ menüsü bir işlem seçilince, dışarıya dokunulunca, kaydırılınca veya bir pencere açılınca kapanır (indirme penceresinin üstünde açık kalıyordu).
- Paylaş: Android'de M4A gibi dosyalar için Chrome'un kabul ettiği dosya türü seçilir; böylece Mail, WhatsApp, Drive vb. paylaşım listesi açılır, olmazsa indirmeye düşer.
- Klasörler artık uygulama içinden yönetilir: “＋ Klasör” ile yeni klasör ekle, adını değiştir, sil (içindeki sesler silinmez). Liste cihazda saklanır, ZIP yedeğe girer ve yedekten yüklemede geri gelir.
- Alt gezinmede “Arşiv” sekmesi “Sesler” oldu.
- `manus-routes.json` artık isteğe bağlı: yoksa build yine çalışır.

## 0.4.0 (sürüm 35)
**Yeni**
- Klasörler: Şiir, Müzik, Hayata dair. Ses eklerken “Klasör” seçilir (dosya, bağlantı ve X videosu sesi için geçerli); mevcut sesler satırdaki ⋯ → “Klasöre taşı” ile etiketlenir. Arşivde klasör çubuğu ve sayaçlar var; seçili klasöre yeniden dokunmak “Tümü”ne döner. Kesilen kayıt (kesit) orijinalin klasörünü miras alır.
- ZIP yedekte klasörlü sesler `sesler/siir/`, `sesler/muzik/`, `sesler/hayata-dair/` altında durur; `sescebi.json` içinde `category` alanı vardır ve yedekten yüklemede korunur. Klasörsüz sesler eskisi gibi `sesler/` altındadır; eski yedekler sorunsuz yüklenir.
- Tümünü dinle: arşivde görünen liste sırayla çalınır. Çalma düzeni “Tek seferlik / Bunu tekrarla” iken bile bu oturumda sıra ilerler (kayıtlı düzen değişmez). Klasör açıkken bir kayda dokunmak sırayı o klasör yapar; önceki/sonraki düğmeleri ve kilit ekranı kontrolleri klasör içinde kalır. Oynatıcı alt başlığında “Müzik 2/5” gibi konum görünür. “Tümü” görünümünde eski davranış (tüm arşiv sırası) aynen sürer.
- Bağlantı ve X gönderi bağlantısı alanlarında × düğmesi: eski bağlantıyı, durum mesajını ve bulunan videoları tek dokunuşla siler.

**Değişmeyenler**
- Veritabanı şeması, çalma düzeni, tema, yedek/geri yükleme, bulut eşitleme ve istatistik davranışı aynıdır; yeni alan (`category`) yalnızca etiketlenen kayıtlarda bulunur.

## 0.3.0 (sürüm 34)
**Düzeltmeler**
- Service Worker kaydı `sw.js?v=26` idi, önbellek v33'tü. Artık sürüm `sw.js` ve `main.js` içinde tek değerdir; `npm run check` uyuşmazlığı yakalar.
- `?v=` ekleri kaldırıldı; sayfa/betik/stil dosyaları önce ağdan alınır.
- Service Worker kurulumunda çekirdek dosyalar eksikse kurulum artık sessizce geçmez, hata verir ve yeniden denenir.
- Google Fonts kaldırıldı (çevrimdışı çalışma ve gizlilik); sistem yazı tipi kullanılıyor.
- `cloud_sync_js.js` (kullanılmayan, farklı Google Client ID'li kopya) silindi.
- Kullanılmayan ve e-postayı `innerHTML` ile yazan bulut şeridi/kenar çubuğu kodu `cloud-sync.js` içinden kaldırıldı.
- `window.alert` ile gösterilen tanılama, ayarlar sayfasında satır içi çıktıya taşındı.
- Dinleme istatistiği zamanlayıcısı yalnızca çalarken işler.
- İndirme bağlantıları 4 sn yerine 60 sn sonra iptal ediliyor (büyük dosyalarda kesilmesin diye).
- `npm run check` artık tüm JS dosyalarını, sürüm eşitliğini ve arayüz id'lerini denetliyor; `build` önce check çalıştırıyor ve eksik dosyada durur.

**Arayüz (sade ve minimal)**
- 8 CSS dosyası yerine tek `app.css`; tek vurgu rengi, sistem temasını izleyen açık/koyu tema.
- Alt gezinme: Arşiv · Ekle · Stüdyo (masaüstünde sol ray). Ayarlar ve yedek sağ üstte.
- Aynı işi yapan tekrarlı düğmeler kaldırıldı (4 "ekle" yolu → 1, 2 "ara" → 1).
- Liste satırı: oynat · ad · süre/boyut · favori · ⋯ menüsü. Öne çıkan büyük kart ve çift hap düğme yok.
- Oynatıcı tek satır kontrol; ek seçenekler "Seçenekler" altında.
- Unicode simgeler yerine tutarlı SVG simgeler.

**Temizlik**
- Önceki nottaki silme listesi bu kaynak paketiyle uyuşmuyordu. Bu sürümde doğrulanıp kaldırılan dosyalar, yukarıdaki sürüm 39 kaydında belirtilenlerle sınırlıdır.

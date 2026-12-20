## v1.5.24
- **Gizlilik metni** (TR/EN) 20 Aralık 2026 tarihiyle güncellendi: STUN artık varsayılan açık, "Yalnızca yerel ağ" kutusuyla kapanır; saklanan tercih adı düzeltildi.
- Artık var olmayan "Farklı ağlardayız" kutusuna yapılan tüm göndermeler (nasil-kullanilir.html, hata ve bağlantı yolu iletileri TR/EN, ölçüm rehberi) "Kodla bağlan" / "Yalnızca yerel ağ" ile değiştirildi. Koşullar metni değişmediği için tarihi korundu.

## v1.5.23
- Cihaz adı satırındaki ağ etiketi (v1.5.22) varsayılan olarak gizlendi; yalnızca adrese `?tani` eklenince görünür (örn. `/hadiget/?tani`). Cihaz adı eskisi gibi: `Windows bilgisayar · TZZ`.

## v1.5.22 – aynı Wi-Fi'da bağlanma güvenilirliği
- **Neden:** Aynı ağda STUN varsayılan kapalıydı; yalnızca yerel (Chrome'da mDNS `.local`) adaylar gidiyordu. Karşı cihaz `.local` adını çözemezse (güvenlik duvarı, multicast engeli) 20 sn sonra "Bağlanılamadı" çıkıyordu. Kodla bağlanmada STUN açık olduğu için o yol çalışıyordu.
- **Değişiklik:** STUN artık varsayılan açık (`makePeer`). Ayarlarda "Yalnızca yerel ağ" kutusu (`noStun`) kapatır. Gizlilik metni (TR/EN) ve README güncellendi. Eski `stun` ayarı artık kullanılmaz.
- **Aday seçimi (`signal.js`):** koda sığan 6 adayın en fazla 2'si genel (srflx) ayrılır, kalanı en yüksek öncelikli yerel adaylar alır. Önceden ilk 6'sı alınırdı; çok ağ kartlı bilgisayarda doğru yol ya da STUN adayı kesilebiliyordu.
- **Tanı:** Worker `hello` iletisine `net` (oda etiketi, IP'ye geri dönülemez) ve `fam` (IPv4/IPv6) ekler; "Bu cihazın adı" satırında `ağ a3f9 IPv6` gibi görünür. Aynı Wi-Fi'daki iki cihazda etiket aynı olmalı. Farklıysa cihazlar ayrı odada demektir (IPv4/IPv6 ayrımı, VPN, Private Relay). **Bu satırın görünmesi için worker'ı yeniden yayınlamak gerekir** (`cd worker && npx wrangler deploy`); yayınlanmazsa istemci eskisi gibi çalışır.

## v1.5.21
- **Yükleme kartı:** bilgisayarda varsayılan olarak ince şerit (kompakt); telefonda ilk ziyarette büyük düğme, sonraki ziyaretlerde kompakt.

## v1.5.20
- **Kurulum akışı:** Chrome yükleme istemi göndermediğinde arayüz artık "yüklü sayıyor" demez; hem "zaten yüklüyse" hem "yüklü değilse" adımlarını gösterir. Yalnızca `getInstalledRelatedApps` doğrularsa "yüklü" denir.
- Chrome menü adı düzeltildi ("Yayınla, kaydet ve paylaş"); aynı alan adında kökü kapsayan başka bir PWA yüzünden seçenek görünmezse çaresi eklendi (chrome://apps ▸ kaldır ▸ Chrome'u tamamen kapat/aç).

## v1.5.19
- "Zaten yüklü" mesajı Chrome'un kaydı tuttuğunu, "Uygulamada aç" ile yeniden kurulabildiğini ve chrome://apps'ten tam kaldırmayı anlatır.

## v1.5.18
- Tarayıcı yükleme istemi vermiyorsa kart açıkça "Bu uygulama cihazınızda zaten yüklü ✓" der (2,5 sn sonra kendiliğinden ya da YÜKLE'ye basınca). Yanlışsa "Yüklü değil mi? Elle yükle" adımları açar.

## v1.5.17
- Chrome tarayıcı yükleme istemi açmazsa (çoğunlukla uygulama zaten yüklüdür) kart artık "Uygulamada aç" simgesine / Başlat menüsüne yönlendirir.

# v1.5.16 – tek tık YÜKLE

- Anasayfanın en üstüne büyük **YÜKLE** kartı eklendi (uygulama olarak açılmadıysa görünür). Chrome/Edge/Brave'de tarayıcının yükleme istemini doğrudan açar; yükleme bitince "Yüklendi ✓" gösterir.
- Safari (iOS ve macOS) için YÜKLE paylaş menüsünü açar, adımlar kartta görünür. Firefox bilgisayarda yükleme olmadığı için "Bağlantıyı kopyala" sunulur.
- "Şimdilik web'de kullan" kartı küçük tek satıra indirir; YÜKLE düğmesi yine görünür kalır.
- Eski sayfa altındaki "Uygulamayı indir" düğmesi kaldırıldı. `beforeinstallprompt` olayı sayfa başında yakalanır, kaçırılmaz.
- Manifest'e `related_applications` eklendi: zaten yüklüyse bunu söyler.

# v1.5.15 – ölçüm kolaylığı

- Aktarım bitince kartta ortalama hız gösterilir ("ø 24,5 MB/sn"; 1 sn altı aktarımlarda gösterilmez). Hesap ilk ilerleme noktasından sonrasını kapsar, yani başlangıç gecikmesi hariçtir. Canlı hız ve kalan süre zaten vardı.
- `OLCUM_REHBERI.md`: gerçek telefon↔bilgisayar karşılaştırması için adım adım rehber ve sonuç tablosu.

# v1.5.14 – arka planda aktarımın kesilmesini azaltma

- Aktarım sürerken (iptal düğmesi olan kart varken) sessiz, döngülü bir ses çalınır ve Media Session ile "Aktarım sürüyor" kartı gösterilir; aktarım bitince durur. Android Chrome'da bu, uygulamadan çıkılınca sayfanın dondurulmasını büyük ölçüde engeller. Ayarlar'da kapatılabilir ("Aktarım sürerken uygulamayı arka planda canlı tut", varsayılan açık).
- Sınırlar: iOS Safari'de güvenilir değildir; üreticinin agresif pil tasarrufu (bazı Xiaomi/Huawei vb.) yine öldürebilir; alıcı tarafta ses ilk dokunuştan sonra çalabilir (tarayıcı otomatik çalma kuralı). Bağlantı yine de kopsa 1.5.7'deki yeniden bağlanma ve 4 MB'tan sürdürme devreye girer.
- Gerçek telefonda denenmedi; yayından önce Android'de aktarım sırasında başka uygulamaya geçip elle sınanmalı.

# v1.5.13 – aktarım hızı: bağlantı yolu, akan özet, 256 KB mesaj

- **Sürüm anlaşması (`hello`):** veri kanalı açılınca iki taraf `{t:'hello',v:2,caps:['hash-stream','chunk256']}` yollar. Gönderici yalnızca karşı taraf yeteneği bildirdiyse yeni yolu kullanır; eski (1.5.12 ve öncesi) eş `hello` yollamadığı için eski yol aynen sürer. Bilinmeyen iletiler eski sürümde yok sayılır, bu yüzden iki yönde de uyumlu.
- **Akan özet (`hash-stream`):** meta artık `hashes` taşımaz (`hashStream:true`); gönderim öncesi tüm dosyayı okuyup özetleme bekleyişi kalktı. Her 4 MB bloğun SHA-256'sı blok ağa verilirken hesaplanır ve verinin hemen ardından `{t:'hash',id,i,h}` ile gider (kanal sıralı). Alıcı blok özetini yerelde hesaplar, gönderenin özeti gelince (sıra fark etmez) karşılaştırır; bitişte her bloğun karşılaştırılmış olması şarttır, aksi halde `integrity` reddi. Sürdürmede alıcıda zaten olan bloklar için gönderici yalnızca özet yollar (veri tekrar gitmez).
- **256 KB mesaj (`chunk256`):** iki taraf da bildirirse ve SCTP `maxMessageSize` izin veriyorsa 256 KB; değilse 64 KB. `send()` büyük mesajı reddederse gönderici aynı parçayı 64 KB ile yeniden dener (yedek).
- **Bağlantı yolu:** `Peer.connectionInfo()` seçili ICE çiftini okur (`local` = host↔host, `public` = genel IP/STUN, `relay`). Bağlı ekranda rozet çıkar; yerel değilse uyarı kutusu "Farklı ağlardayız" kutusunu kapatıp yeniden bağlanmayı önerir. Not: yalnızca Google STUN tanımlı olduğundan gerçek bir relay (TURN) yoktur; `relay` ileride TURN eklenirse gösterilir.
- **Testler:** `test/peer-protocol.mjs` (hello, akan özet, bozulma reddi, boş/küçük dosya, 256 KB, 64 KB yedeği, eski eşle uyum), `test/e2e.mjs` (rozet). Tüm paket Chromium'da geçti. Aynı makinede (loopback) 300 MB: 1.5.12 ≈ 25 MB/s, 1.5.13 ≈ 27-29 MB/s; kazanç loopback'te sınırlı, gerçek Wi-Fi'de gönderim öncesi bekleme kalktığı için büyük dosyada daha belirgin olmalı. Gerçek telefon↔bilgisayar'da önce/sonra denenmeli.

# v1.5.12 – aktarım hızı iyileştirmeleri (protokol değişmedi)

- **Alıcı, toplu yazma:** gelen 64 KB'lık parçalar 4 MB'lık doğrulama bloğunda toplanır; blok dolunca SHA-256 özeti ve diske yazma aynı anda (Promise.all) yapılır. Eskiden her 64 KB için ayrı bir diske yazma beklemesi vardı (4 MB için 64 kez). Son kısmi blok da dosya bitince aynı yolla yazılır. Kesilen aktarımı sürdürme mantığı aynı kaldı (OPFS'te her zaman 4 MB'a hizalı veri vardır).
- **Gönderici, önden okuma:** bir sonraki 4 MB dilim, mevcut dilim ağa verilirken diskten okunur; ağ artık her dilim sonunda okumayı beklemez.
- **Başlangıç özeti:** blok özetleri hesaplanırken bir sonraki blok diskten okunur (okuma ve hesap üst üste biner); büyük dosyada gönderim öncesi bekleme kısalır.
- **Yapılmayanlar:** mesaj boyutu 64 KB'ta bırakıldı (256 KB'ın kazancı küçük, farklı tarayıcılar arası uyum riski var). Özetlerin aktarım sırasında akarak gönderilmesi protokol değişikliği ister; eski/yeni sürüm uyumsuzluğu riski yüzünden yapılmadı.
- **Testler:** `test/peer-protocol.mjs`'e 9,3 MB'lık çok bloklu dosyanın bayt bayt eşitliği ve ikinci bloğun ortasındaki tek baytın bozulmasının reddedilmesi eklendi (hem yeni hem eski kodda geçer). Gerçek hız kazancı ölçülmedi: Playwright/gerçek cihaz bu ortamda yok; telefon↔bilgisayar'da önce/sonra denenmeli.

# v1.5.7 – kaydetme konumu seçme, kasıtlı kesme düzeltmesi

- **Kaydetme konumu:** Masaüstü Chrome/Edge'de "Kaydet" dosya kaydetme penceresini açar (önerilen ad dosya adıdır, aynı adlı dosyanın üzerine yazma onayı tarayıcıdan gelir). "Tümünü indir" tek bir klasör seçtirir ve dosyaları oraya yazar; aynı adlı dosya varsa `ad (1).uzantı` üretilir, üzerine yazılmaz. Veri `blob.stream().pipeTo()` ile akıtılır, büyük dosya belleğe alınmaz. Vazgeçilirse dosya "Kaydedildi" sayılmaz. Ayarlar'daki "Kaydederken konumu sor" kutusu (varsayılan açık, yalnızca API varsa görünür) kapatılırsa eski tarayıcı indirmesi sürer.
- **Sınır:** File System Access API Android Chrome, iOS Safari ve Firefox'ta yoktur; orada eski "indir" davranışı değişmeden çalışır (Android'de konum, Chrome'un "İndirme konumu" ayarından seçilir).
- **Hata düzeltmesi (yakındaki cihaz oturumları):** Bir taraf "Bağlantıyı kes"e basınca diğer taraf bunu kopma sanıp 5 dakika "yeniden bağlanılıyor" ekranında bekliyordu (`test/e2e-yakin.mjs` bunu yakalıyordu; 1.5.4'te de başarısızdı). Artık kesen taraf veri kanalından `{t:'bye'}` gönderir; alan taraf yeniden bağlanmayı denemeden ana ekrana döner ve "Karşı cihaz bağlantıyı kesti." gösterir. Eski sürümle (bye göndermeyen) bağlantıda önceki davranış sürer.
- **Arka plan toleransı:** Sekme arka plandayken kopma toleransı 12 sn'den 30 sn'ye çıktı; uygulamaya dönünce kanal gerçekten kapanmışsa (`checkNow()`) bekleme olmadan yeniden bağlanmaya geçilir. Bu, PWA'nın arka plan sınırını kaldırmaz: işletim sistemi sayfayı dondurursa bağlantı yine kopar, yalnızca toparlanma hızlanır.
- **Testler:** Yeni `test/e2e-kaydet.mjs` (sahte seçicilerle: tek kayıt, vazgeçme, klasöre toplu kayıt, ad çakışması, ayar kapalıyken normal indirme). `e2e-ozellik.mjs` eski indirme davranışını sınadığı için seçiciyi kapatır; `e2e.mjs` kesme mesajı için "koptu" ya da "kesti" kabul eder.
- **Kontrol:** `peer-protocol`, `mobile-picker`, `zip64`, `worker/test.mjs` ve beş E2E testinin (e2e, e2e-yakin, e2e-ozellik, e2e-tarama, e2e-kaydet) hepsi geçti; E2E testleri Chromium'da iki gerçek tarayıcı bağlamıyla çalıştırıldı. Gerçek Windows/macOS Chrome'da konum penceresinin elle denenmesi ve gerçek telefonda arka plan davranışı hâlâ yayın öncesi elle sınanmalı.

# v1.5.6 – farklı ağdaki kullanıcı "Kodla bağlan"ı fark etsin

- Tarama bitip (9 sn) kimse bulunamayınca, kod odasında da değilken "Yakındaki cihazlar" kartında ipucu çıkar: "Cihaz görünmüyor mu? Diğeri farklı bir ağdaysa … kodla bağlanabilirsin." + "Kodla bağlan →" düğmesi (paneli açar, kaydırır, kod kutusuna odaklanır).
- Sunucuya ulaşılamıyorsa ipucu gösterilmez: kodla eşleşme de sinyal sunucusuna bağlı olduğundan orada QR önerilmeye devam eder.
- Boş durum metnine "Farklı ağdaysan kodla bağlan." eklendi; "Kodla bağlan" satırının altına "Farklı ağdaki cihazlar için" alt yazısı eklendi (TR/EN).
- STUN ayrıca açılmaz: kod odasındayken zaten otomatik açılıyor (`stun: settings.stun || !!roomCode`).
- Kontrol: sözdizimi ve offline testler geçti; Chromium'da sahte WebSocket ile ipucunun taramadan önce gizli, sonra görünür, cihaz bulunca gizli olduğu ve düğmenin paneli açıp kod kutusuna odaklandığı doğrulandı. Playwright E2E paketi bu ortamda çalıştırılamadı.

# v1.5.5 – ekran kilidi ve "Uygulamayı indir" düğmesi

- Ekran kilidi (Wake Lock) artık yalnızca bağlıyken değil, kopan bağlantı yeniden kurulurken de (5 dk pencere) tutulur; eskiden `leaveLive()` kilidi bırakıyor, ekran uyuyunca yeniden bağlanma da duruyordu. Kilit ihtiyacı `show()` içinde eşitlenir (`wantAwake()`).
- `keepAwake()` içine eşzamanlı istek koruması eklendi (iki istek açılıp birinin sızması ve ekranın açık kalması engellendi).
- Tarayıcı Wake Lock'u desteklemiyorsa ya da (pil tasarrufu vb.) reddederse bağlı ekranda uyarı çıkar ("Ekran otomatik açık tutulamıyor…").
- Aktarım sürerken sekme kapatılır/yenilenirse tarayıcı onay ister (`beforeunload`; etkin aktarım = iptal düğmesi olan kart).
- Ana ekranda "Uygulamayı indir" düğmesi: uygulama olarak açılmadıkça hep görünür. `beforeinstallprompt` varsa tek dokunuşla yükleme istemi açılır; yoksa (iOS Safari, Firefox, uygulama içi tarayıcılar) yolu gösteren ipucu açılır. Eski gizli "Ana ekrana ekle" bağlantısının yerini aldı.
- Not: arka plan/ekran kapalıyken aktarım PWA'larda hâlâ garanti edilemez; Wake Lock yalnızca ekranın kendiliğinden kapanmasını önler, kullanıcı ekranı kendisi kapatırsa ya da uygulamadan çıkarsa bağlantı yine kopabilir.
- Kontrol: `node --check`, `test/peer-protocol.mjs`, `test/mobile-picker.mjs`, `test/zip64.mjs`, `worker/test.mjs` geçti; Chromium'da düğme, ipucu, tek Wake Lock isteği ve desteksiz tarayıcı uyarısı elle denendi. `npm test` içindeki Playwright E2E testleri (iki gerçek tarayıcı arası) bu ortamda çalıştırılamadı; yayından önce kendi makinende çalıştır.

# v1.3.5 – "Tümünü indir" düğmesi: alınan, henüz kaydedilmemiş dosyalar (2+) tek dokunuşla sırayla indirilir.

# v1.3.3 – yakındaki cihaz taraması

- Ana ekranda cihaz yokken "Yakındaki cihazlar taranıyor…" göstergesi (dönen simge) çıkar; liste 2,5 sn'de yeniden istenir, 5,5 sn'de bağlantı tazelenir (eskiden elle "yenile" gerekiyordu), 9 sn sonra "Yakındaki cihazları tara" düğmesi görünür.
- Sunucuya `{t:'list'}` mesajı eklendi (worker yeniden yayınlanmalı: `cd worker && npx wrangler deploy`). Eski worker ile de istemci bağlantı tazelemesiyle çalışır.
- Sessizce ölen soket (uyku/ağ değişimi) artık yoklanıyor: pong gelmezse bağlantı yenilenir; böylece "çevrimiçi görünüp kimseyi görmeme" ve listede hayalet cihaz kalması azalır.
- Ana ekrana dönüşte eski cihaz listesi gösterilmiyor.
- "Kaydet" yeniden gerçek bir indirme bağlantısı; kaydedildi işareti kalır ama tekrar kaydedilebilir.
- Servis çalışanı yeni dosyaları HTTP önbelleğini atlayarak alır (sürüm karışması olmasın).
- Testler güncellendi (Kaydet bağlantısı, dil metni); yeni test: test/e2e-tarama.mjs.
- Uygulamaya geri dönülünce (sekme/uygulama öne gelince) liste boşsa tarama otomatik başlar.

# hadiGET 1.3.0 – güvenli, geriye dönük uyumlu iyileştirme

## Bu pakette yapılan değişiklik

- Mevcut WebRTC veri kanalı ve 16 KB aktarım parçalama yapısı korundu.
- Gönderen dosyayı 4 MB bloklara ayırarak her blok için SHA-256 özeti hesaplıyor.
- Özetler aktarım başlangıç bilgisinde alıcıya iletiliyor.
- Alıcı, gelen veriyi 4 MB bloklar halinde doğruluyor; doğrulama başarısızsa dosyayı kaydetmiyor ve aktarımı hata ile sonlandırıyor.
- Büyük dosyanın tamamı doğrulama için belleğe alınmıyor; en fazla bir doğrulama bloğu kullanılıyor.
- Eski sürüm istemcilerden gelen ve doğrulama alanı içermeyen aktarım bilgileri geriye dönük uyumluluk için kabul ediliyor.
- Önbellek sürümü 1.3.0'a yükseltildi.

## Mevcut kaynakta zaten bulunanlar

- 16 KB WebRTC veri parçaları ve geri basınç kontrolü.
- QR ile sunucusuz teklif/cevap eşleştirmesi. Aynı yerel ağ/hotspot üzerinde, cihazlar birbirine erişebiliyorsa internet olmadan kullanılabilir.
- QR kamera tarama desteği, tarayıcının BarcodeDetector API'sine bağlı.
- Büyük dosyaların alınmasında OPFS kullanımı (destekleyen tarayıcılarda).

## Henüz bu sürümde eklenmeyenler

- Kesilen aktarımı yeniden bağlantıdan sonra kaldığı byte konumundan sürdürme. Bunun için kalıcı transfer kimliği, OPFS parça günlüğü, yeniden bağlanma protokolü ve kullanıcıya devam/yeniden başlat seçimi gerekir.
- Aynı anda birden fazla aktif cihaz oturumu. Mevcut `app.js` ve `peer.js` uygulama akışı tek aktif `peer` değişkenine göre tasarlanmıştır; bunu değiştirmek çoklu oturum yöneticisi ve oturum bazlı aktarım listesi gerektirir.
- İnternetsiz otomatik yerel cihaz keşfi. Tarayıcı tabanlı PWA, işletim sistemi seviyesindeki mDNS/Bonjour/UDP yayınlarını doğrudan kullanamaz. Bu özellik için yerel ağda çalışan ek bir keşif servisi veya yerel/native yardımcı gerekir. QR ile sunucusuz bağlantı mevcut yedek yöntem olarak korunmuştur.

## Kontrol

- `node --check peer.js`, `node --check app.js`, `node --check i18n.js`: başarılı.
- `node worker/test.mjs`: başarılı.
- Playwright uçtan uca testleri bu çalışma ortamında çalıştırılamadı; `playwright` bağımlılığı kurulu değildi. Yayın öncesi `npm install` ve `npm test` çalıştırılmalı.


# hadiGET 1.4.0 – büyük dosya ve aktarım onayı

## Eklenenler

- Alıcı tarafında 64 MB ve üzerindeki dosyalar için OPFS zorunlu hale getirildi. OPFS yoksa veya depolama kotası yeterli değilse büyük dosya aktarımı RAM'e düşürülmeden reddedilir.
- OPFS kullanılmadan önce tarayıcının `storage.estimate()` bilgisiyle gerekli kalan alan kontrol edilir. Bu kontrol tarayıcı kotası hakkında yaklaşık bilgi verir; işletim sistemi boş alanını veya indirme klasörünün kapasitesini garanti etmez.
- Dosya alıcısı, SHA-256 doğrulamasını ve diske yazmayı bitirince göndericiye `complete` onayı yollar. Bütünlük/eksik dosya hatasında `reject` gönderilir; gönderici onay almadan başarılı durumuna geçmez.
- Yeniden başlatılan aktarımda OPFS'teki eski bloklar yeniden doğrulanır. Eski kısmi veri doğrulanamazsa dosya sıfırdan alınır.
- İlerleme satırında aktarılan miktar / toplam boyut, anlık hız ve tahmini kalan süre görünür. Göndermeden önceki SHA-256 hazırlığı da yüzdeyle gösterilir.
- ZIP üretimi ZIP64 yerel başlıkları, merkezi dizin, ZIP64 bitiş kaydı ve konumlandırıcı kullanır. İçerik parçaları Blob içinde referanslanır ve CRC32 1 MB bloklarla hesaplanır; bu, gerçek bir OPFS tabanlı streaming ZIP yazıcısı değildir. Büyük arşiv sınırı tarayıcının Blob kapasitesine bağlıdır.
- 5 dakikalık yeniden bağlantı denemesi sırasında başarısız ara bağlantıların ana oturum kimliklerini silmesi engellendi.

## Sınırlar ve test durumu

- 5 dakikalık otomatik yeniden bağlantı, yakındaki cihazlar üzerinden eşleşmiş ve karşı cihazın kalıcı kimliği bilinen oturumlarla sınırlıdır. QR/oda kodu oturumlarında otomatik sinyalleşme yolu yoktur.
- Tarayıcı sekmesi kapanır veya yenilenirse gönderen taraftaki `File` nesnesi kaybolabilir; kalıcı gönderici kuyruğu bu sürümde eklenmedi.
- 10 GB fiziksel dosyayla gerçek tarayıcı testi yapılamadı. ZIP64 başlıkları küçük arşiv üzerinde Python `zipfile` ile açılıp doğrulandı.
- `node test/peer-protocol.mjs`, `node test/zip64.mjs`, `node worker/test.mjs` ve JS sözdizimi kontrolleri başarılı.
- Tam Playwright E2E paketi çalıştırılamadı: `playwright` bağımlılığı kurulu değildi ve kurulum zaman aşımına uğradı. Bu nedenle iki gerçek tarayıcı bağlamı arasında yeniden bağlanma ve büyük dosya testi yayın öncesinde ayrıca yapılmalı.

# hadiGET 1.4.1 – gönderim performansı

- WebRTC/SCTP `maxMessageSize` değeri okunarak ikili mesaj boyutu dinamik seçilir: desteklenen cihazlarda en fazla 64 KB, SCTP bilgisi bulunmayan eski tarayıcılarda 16 KB güvenli geri dönüş.
- Diskten okuma dilimi 1 MB'tan 4 MB'a çıkarıldı.
- DataChannel geri basınç penceresi 4/1 MB'tan 8/2 MB'a çıkarıldı. `bufferedAmountLow` bekleyişinde zaman aşımı temizliği ve erken uyanma eklendi.
- SHA-256 blok doğrulaması ve aktarım ACK protokolü korunur.
- Gerçek hız kazanımı ağ, cihaz, tarayıcı ve doğrudan/relay bağlantısına bağlıdır; bu değişiklikler garanti edilmiş bir hız artışı anlamına gelmez.


## 1.4.2 – Alıcı iptali ve mobil galeri seçimi
- Gelen dosyanın satırındaki iptal düğmesi artık açıkça "Alımı iptal et" der; `cancel-recv` mesajı gönderenin o dosyaya ait gönderimini durdurur. OPFS geçici dosyası asenkron olarak temizlenir.
- Mobil cihazlarda ana dosya seçicisi `accept="image/*,video/*"` ile açılır; bu, destekleyen mobil tarayıcılarda galeri/medya kitaplığını öne çıkarır. Belgeler ve diğer dosyalar için ayrı genel dosya seçicisi eklendi. Masaüstü ana seçicisi değişmeden kalır.
- Tarayıcı/işletim sistemi arayüzü seçicinin tam olarak hangi klasör veya albümde açılacağını garanti etmez; `accept` medya türlerini filtreler.

# hadiGET 1.3.6 – aktarım onayı, imzalı eşleşme ve kaynak korumaları

## Bu pakette yapılan değişiklikler

- Gönderici, dosya aktarımını ancak alıcı SHA-256 doğrulamasını ve depolamayı tamamlayıp `ACK` gönderdiğinde başarılı sayar. Alıcı geçersiz metadata, depolama hatası, eksik veri veya bütünlük hatasında `NACK` gönderir.
- Yeni istemcilerde SHA-256 blok özeti zorunludur; imza/özet içermeyen eski istemci metadata'sı artık kabul edilmez. İki cihazın da 1.3.6 veya daha yeni sürümü kullanması gerekir.
- Dosya metadata'sı, dosya adı, MIME türü, hash listesi ve toplam boyut doğrulanır. Protokol üst sınırı 10 GiB'dir. OPFS alanı önceden kontrol edilir; OPFS başarısızsa 256 MiB üzeri dosyalar RAM'e yüklenmez.
- Güvenilen cihaz otomatik kabulü ECDSA P-256 imzalı teklif/cevap ve kayıtlı açık anahtar eşleşmesi gerektirir. Özel anahtar desteklenen tarayıcılarda dışa aktarılamaz CryptoKey olarak IndexedDB'de tutulur. Eski PID tabanlı güven kayıtları otomatik kabul sağlamaz.
- WebRTC özel ICE sunucusu/TURN yapılandırmasını destekler; aday seçimi server-reflexive adayları önceler.
- Discovery heartbeat zamanlayıcıları soket kimliğine bağlandı; eski soketlerin zamanlayıcıları yeni bağlantıyı çoğaltamaz.
- Eşleştirme Worker'ında Origin allowlist zorunlu hâle geldi, bağlantı başına mesaj/sinyal hız sınırları eklendi; opsiyonel Cloudflare `RATE_LIMITER` binding desteği eklendi.
- QR tarayıcı, BarcodeDetector'ın QR formatını gerçekten destekleyip desteklemediğini kontrol eder.
- Gizlilik metni yerel depolama, IndexedDB, OPFS ve isteğe bağlı TURN kullanımıyla uyumlu hâle getirildi.
- Birim testleri eklendi: `npm run test:unit` ACK, SHA-256 ve Worker sınamalarını çalıştırır.

## Yayına alma notları

- Cloudflare Worker ortamında `ALLOWED_ORIGINS` zorunlu olarak tanımlanmalıdır. Değer boşsa Worker WebSocket bağlantılarını 503 ile reddeder. Uygulamanın tam origin'ini yazın; birden fazla origin virgülle ayrılır.
- IP başına kod/oda denemesi sınırlaması için Cloudflare `RATE_LIMITER` Rate Limiting binding ayrıca yapılandırılmalıdır. Binding olmadan Worker yalnızca bağlantı başına hız sınırı uygular.
- TURN kullanılıyorsa kısa ömürlü kimlik bilgilerini `window.HADIGET_ICE_SERVERS` ile uygulamaya sağlayın; kalıcı TURN parolasını istemci koduna koymayın.
- İmzalı eşleşme protokolü eski sürümlerle uyumlu değildir; iki cihaz da güncellenmelidir.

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
- 1.3.6 itibarıyla doğrulama alanı içermeyen eski aktarım metadata'sı güvenlik nedeniyle reddedilir; eski istemcilerle dosya aktarımı uyumlu değildir.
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

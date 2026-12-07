# hadiGET 1.3.7 – 5 dakika otomatik yeniden bağlantı ve aktarımı sürdürme

## Bu pakette eklenenler

- Yakındaki cihazlar üzerinden keşif sunucusuyla eşleşmiş bağlantılarda, WebRTC bağlantısı koptuğunda 5 dakikalık otomatik yeniden bağlanma penceresi başlatılır.
- İki cihazın aynı anda teklif göndermesini önlemek için kalıcı cihaz kimlikleri karşılaştırılır; yalnızca bir taraf yeniden bağlantı teklifini başlatır.
- Yeniden bağlantı teklif/cevap iletileri mevcut eşleştirme WebSocket'i üzerinden taşınır. Dosya içeriği yine doğrudan WebRTC veri kanalından akar.
- Gönderici sekmede seçilmiş File nesnesini tutar. Bağlantı yeniden kurulunca aynı aktarım kimliğiyle tekrar gönderir.
- Alıcı, OPFS destekleniyorsa son doğrulanmış 4 MB sınırından devam eder; eksik/yarım doğrulama bloğu yeniden aktarılır.
- Bağlantı kurulduğunda bekleyen dosyalar kullanıcıya tekrar düğmesi göstermeden otomatik kuyruğa alınır.
- Kullanıcı bağlantıyı elle keserse otomatik yeniden bağlanma iptal edilir.

## Sınırlar ve koşullar

- Otomatik yeniden bağlanma şu an yalnızca "Yakındaki cihazlar" keşfi üzerinden eşleştirilmiş oturumlarda çalışır. QR/kod ile sunucusuz eşleştirmede karşı cihazın yeniden bulunabileceği bir sinyalleşme kimliği olmadığı için bu modda otomatik yeniden bağlanma yapılamaz.
- Her iki cihazın da aynı keşif odasında yeniden çevrimiçi olması, uygulama sekmelerinin açık kalması ve tarayıcının arka planda çalışmaya izin vermesi gerekir.
- Gönderici sekmesi kapanır veya yenilenirse tarayıcıdaki File nesnesi kaybolur; bu nedenle gönderim tarafında kaldığı yerden devam garantisi yoktur. Alıcıdaki OPFS geçici dosyası altı saat tutulur.
- OPFS desteklenmeyen tarayıcılarda alıcı veriyi bellekte tuttuğundan yeniden başlatma dosyanın başından olur.
- 5 dakika içinde eşleşme olmazsa otomatik deneme sona erer; sekme açık kaldığı sürece gönderici dosyaları bekleyen listede tutulur.

## Doğrulama

- JavaScript dosyalarının sözdizimi kontrolleri başarılı.
- `node worker/test.mjs` başarılı.
- Playwright uçtan uca testleri bu ortamda çalıştırılamadı; `playwright` bağımlılığı kurulu değil. Gerçek iki cihazla ağ kesintisi testi yayın öncesi yapılmalıdır.

---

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

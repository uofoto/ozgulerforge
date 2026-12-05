# Yapılacaklar

## Tamamlananlar
- [x] Arşivde arama, favoriler, sıralama, klasörler, çalma listeleri
- [x] Oynatma hızı, karıştırma, uyku zamanlayıcısı, çalma düzeni seçimi
- [x] Stüdyo: dalga formunda kesme, fade, bas/tiz, WAV dışa aktarma
- [x] ZIP yedekleme/geri yükleme (kimlik doğrulamalı), isteğe bağlı bulut yedeği
- [x] Açık/koyu tema, tek renk dili, mobil alt gezinme ve Ekle düğmesi
- [x] Service Worker sürüm eşitleme, bağımlılıksız build ve `npm run check`

## Yayın öncesi (geliştirici tarafında yapılmalı)
- [ ] Android Chrome ve iOS Safari’de gerçek cihaz testi (alt çubuk, Ekle düğmesi, çalma listesi penceresi, güncelleme akışı)
- [ ] Hukuki metinleri (Kullanım Koşulları, Gizlilik, KVKK Aydınlatma) bir avukata gösterme
- [ ] Veri sorumlusunun ticaret unvanı/adı, adresi ve varsa MERSİS/VERBİS bilgisini `main.js` içindeki `legal-overlay` bölümüne ekleme
- [ ] Cloudflare Worker tarafında: CORS yalnızca uygulamanın adresine açık olmalı, Google kimlik belirteci (`aud`, `exp`) sunucuda doğrulanmalı

## Fikirler
- [ ] Toplu işlemler (çoklu seçip klasöre taşıma/silme)
- [ ] Çalma listelerini bulut yedeğine dahil etme

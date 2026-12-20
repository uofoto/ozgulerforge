# Bahçem — Mimari ve Tasarım

## Mimari
- **Uygulama:** React 19 + Vite istemcisi, Express sunucusu, tRPC ve Drizzle ORM; başlangıç şablonunun React/Express/tRPC/Drizzle mimarisi korunur.
- **Kimlik doğrulama:** Standart Manus OAuth; istemci oturumunu yalnızca arayüz durumu için kullanır, özel işlemler sunucudaki `protectedProcedure` ile doğrulanır.
- **Kalıcı kayıtlar:** MySQL’de kullanıcıya bağlı harcama, günlük, bakım işi ve fotoğraf metaverisi tabloları.
- **Tarih semantiği:** Takvim tarihleri gün/ay sınırlarında istemci ve sunucuda `Europe/Istanbul` saat dilimine göre hesaplanır; tarih-only alanları takvim günü olarak doğrulanır.
- **Fotoğraflar:** Yetkili Express upload endpoint’i, 8 MB istek sınırı ve içerik türü doğrulaması; nesneler özel (`private/`) depolamada, görüntüleme adresleri doğrulanmış kullanıcıya 5 dakikalık imzalı URL ile verilir.
- **PWA:** Uygulama kendi `manifest.webmanifest` ve servis çalışanını sağlar. Servis çalışanı uygulama kabuğunu ve statik dosyaları önbelleğe alır; API isteklerini, özel fotoğrafları veya kullanıcı kayıtlarını önbelleğe almaz.
- **Paketleme:** Webdev tarafından yönetilen sunucu/veritabanı; fotoğraflar kaynak kod deposuna yazılmaz.

## Tasarım yönü
Üç olasılık değerlendirildi: **botanik editoryal** (0,08), **modern sera laboratuvarı** (0,07), **rustik bahçe defteri** (0,05). Seçim: botanik editoryal.

- **Design Movement:** Modern botanik editoryal; bahçe defterinin dokunsal sıcaklığıyla düzenli bir dijital kontrol panelini birleştirir.
- **Core Principles:** Bahçe verisini bir bakışta anlaşılır kıl; hızlı günlük kayıt ekle; fotoğrafı ve notu aynı hikâyede buluştur; her cihazda sade kal.
- **Color Philosophy:** Koyu orman yeşili güven ve canlılığı, adaçayı yeşili sakinliği, sıcak kırık beyaz nefes alan yüzeyleri, kiremit vurgular büyüme ve toprağı temsil eder; resmî logodaki lime ve zümrüt tonları marka enerjisini taşır.
- **Layout Paradigm:** Masaüstünde ince dikey gezinme rayı ile geniş, asimetrik dashboard; telefonda içerik öncelikli görünüm ve sabit alt gezinme.
- **Signature Elements:** Kullanıcının sağladığı parlak yeşil rozet logo; sakin, ince yeşil ölçüm çizgileri; kiremit tonlu küçük bakım rozetleri.
- **Interaction Philosophy:** Bir dokunuşla ekleme, formda anlamlı varsayılan tarih, nazik başarı/hata bildirimi; geri alınamayacak yıkıcı işlem yerine arşivleme.
- **Animation:** Sayfa ve kart girişlerinde 160–220 ms yumuşak geçiş; dekoratif sürekli animasyon yok; azaltılmış hareket tercihi desteklenir.
- **Typography System:** Başlıkta `DM Serif Display`/Georgia, gövdede `DM Sans`/sans-serif; başlıklar editoryal, tablolar ve ölçüler yalın.
- **Brand Essence:** Bahçeye emek veren kişinin bakım, harcama ve gelişim hikâyesini tek defterde tutar. Kişilik: dingin, özenli, güvenilir.
- **Brand Voice:** Başlıklar kısa ve sıcak, işlemler açık ve doğrudan. Örnek: “Bahçen bugün seni bekliyor.” / “Bir not bırak, gelişimini birlikte izleyelim.”
- **Wordmark & Logo:** Kullanıcının sağladığı, filiz ve toprak kıvrımını parlak yeşil rozet içinde “bahçem” wordmark’ıyla birleştiren resmî logo; favicon, PWA simgeleri, karşılama/yükleme alanı ve uygulama yan menüsünde aynı kaynak görsel kullanılır.
- **Signature Brand Color:** Rozette parlak lime ve zümrüt yeşili; uygulama arayüzünün ana yeşili koyu orman `#244C3B` olarak kalır.

## Ana veri akışları
1. OAuth ile doğrulanmış istek → `ctx.user.id` → kullanıcıya göre filtreli tRPC/DB işlemi.
2. Fotoğraf seçimi → yetkili, içerik türü/beden sınırlandırılmış Express endpoint’i → `private/` nesne yükleme → yalnızca sahip kullanıcı için DB kaydı → imzalı geçici gösterim adresi.
3. Bakım kaydı → MySQL’de tarih ve tamamlama durumu → takvim ve dashboard sorguları.

## Rota ve çevrimdışı davranış
- `/`: tek PWA uygulama yüzeyi; modüller uygulama içi gezinmeyle değiştirilir.
- `public/manus-routes.json` ana rotayı açıklar.
- Servis çalışanı statik kabuğu ağ yokken gösterebilir; çevrimdışı eklenen kayıtlar kuyruklanmaz ve canlı verinin çevrimdışı kullanılabildiği iddia edilmez.

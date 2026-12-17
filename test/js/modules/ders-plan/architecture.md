# DersPlan — Mimari ve Tasarım

## Ürün mimarisi
- Framework bağımsız, statik HTML/CSS/JavaScript uygulaması; bağımlılıksız Python HTTP sunucusuyla Preview ve statik dağıtım.
- `app.js` arayüz ve yerel depolamayı, `scheduler.mjs` başlangıç çizelgesi oluşturma/çakışma kontrolleri, art arda çift ders blokları ve aralarında 10 dakika teneffüs bulunan, 13.20'de başlayan 35 dakikalık ders saatlerini yönetir.
- Dersler, öğretmenler, sınıflar ve branş bazında uygun sınıf düzeyleri ile şube başı haftalık hedefler `localStorage` içinde tutulur. Servis çalışanı uygulama kabuğunu önbelleğe alarak tekrar ziyaret/offline erişim sağlar.
- PWA manifesti ve ikonları uygulamanın kendisi sağlar; `public/manus-routes.json` kaynakta tanımlı rotaları bildirir.

## Tasarım: Adaçayı Grid
Kullanıcının seçtiği yön: Adaçayı yeşili ve yumuşak fildişi, hafif ve ferah bir çizelge estetiği.
- **Tasarım hareketi:** Modern okul defteri ile düzenli çizelge panosu.
- **İlkeler:** İşlev önce; ders/öğretmen çakışmalarını açıkça göster; programı sınıf ve gün açısından kolay tarat; her değişikliği yerelde sakla.
- **Renk yaklaşımı:** Fildişi yüzeyler ve koyu yeşil başlıklar sakin bir çalışma alanı kurar; amber/mürdüm tonu uyarıları ve branşları ayırır.
- **Yerleşim:** Üstte kısa haftalık özet, altında geniş çizelge alanı; mobilde gün sütunları yatay kaydırılır.
- **İmza öğeleri:** İnce çizelge ızgarası; sınıf filtresi ve branş renk etiketleri; toplam saat/uyarı panosu.
- **Etkileşim:** Hücreye basarak ders ekleme veya mevcut dersi düzenleme; filtre ve kaydetme durumu görünür.
- **Hareket:** Kısa, düşük yoğunluklu hover/focus geçişleri; hareket erişilebilirlik ayarına saygı.
- **Tipografi:** Manrope/yerel sans-serif; başlıklar belirgin, içerik ve çizelge yüksek okunabilirlikte.
- **Marka:** 24 sınıf şubesinin haftalık öğretmen çizelgesini yerinde düzenleyen, anlaşılır ve uyarıcı bir planlayıcı. Kişilik: sakin, pratik, dikkatli.
- **Ses tonu:** Kısa ve açıklayıcı. Örnek: “Düzenle, kaydet, devam et.” “Bu saatte öğretmen başka sınıfta.”
- **Logo:** Çizelge karelerinin içinde filiz biçimi taşıyan küçük adaçayı işareti.
- **Marka rengi:** Adaçayı `#587568`.

## Gereksinimlerin yorumu
Varsayılan 24 sınıf şubesi (1-A…1-F, 2-A…2-F, 3-A…3-F, 4-A…4-F). İngilizce yalnız 2–4. sınıflara haftada ikişer saat (36 toplam), iki öğretmene dengeli olarak 18’er saat; Spor yalnız 3–4. sınıflara ikişer saat (24 toplam); Din Kültürü yalnız 4. sınıflara ikişer saat (12 toplam) ve yalnız Salı/Çarşamba günleri verilir. İki saatlik branş hedefleri aynı gün art arda planlanır; tüm şubeler okul-geneli tablosunda görülebilir. Önceki günlük Spor hedefi bu sınıf bazlı toplamla uyumlu olmadığı için kaldırılmıştır. Program haftada beş gün, günde altı adet 35 dakikalık ders saatiyle, ders aralarında 10 dakika teneffüsle ve ilk ders 13.20'de başlayacak şekilde sunulur. Sınıf adları, öğretmen adları ve şube başı hedefler kullanıcıca düzenlenebilir; branşın uygun sınıf düzeyi kuralları uygulanır.

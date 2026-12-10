# TopluPDF İsimlendir (v1.7.0)

PDF dosyalarını yerel olarak analiz eden, başlık ve tarih bilgisine göre yeniden adlandıran ve ZIP olarak indiren hızlı PWA.

## v1.7.0 hız ve performans iyileştirmeleri
- **Tembel Kütüphane Yükleme:** `tesseract.min.js` ve `jszip.min.js` ilk açılışta yüklenmez; yalnızca OCR gerektiğinde veya ZIP indirilirken yüklenir.
- **Paralel Analiz Havuzu:** Yüklenen PDF dosyaları donanım çekirdek sayısına göre paralel işçi kuyruğunda (2–4 dosya eşzamanlı) işlenir.
- **Tek Seferlik Küçük Önizleme:** Her PDF için yalnızca küçük önizleme (`0.42` ölçek) üretilir; yüksek çözünürlüklü büyük önizleme kullanıcı tıkladığında anlık hazırlanır ve önbelleğe alınır.
- **Paylaşımlı OCR Worker ve Üst Bölge Kırpma:** Tek bir `Tesseract` worker oturum boyunca yeniden kullanılır ve OCR yalnızca sayfanın üst %58 başlık bölgesinde çalıştırılır.
- **Erken Çıkış:** 1. sayfada geçerli başlık ve tarih bulunduğunda sonraki sayfalara geçmeden analiz tamamlanır.
- **Anında ZIP Paketleme (`STORE`):** Zaten sıkıştırılmış PDF'lere gereksiz DEFLATE sıkıştırması uygulanmadan doğrudan ZIP oluşturulur.

Web: https://ozgulerforge.com.tr | İletişim: iletisim@ozgulerforge.com.tr

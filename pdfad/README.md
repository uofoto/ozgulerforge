# TopluPDF İsimlendir (v1.7.1)

PDF dosyalarını yerel olarak analiz eden, başlık ve tarih bilgisine göre yeniden adlandıran ve ZIP olarak indiren hızlı PWA.

## v1.7.1 başlık tespiti ve hız iyileştirmeleri
- **1. Sayfa Önceliği:** 1. sayfada geçerli başlık bulunduğunda 2. veya 3. sayfadaki gövde paragraflarının başlığı ezmesi engellendi.
- **Tez Onay ve Künye Filtresi:** Jüri onay cümleleri, enstitü/anabilim dalı kalıpları, `editorial board` satırları ve yazar/kurum satırları başlık adaylarından elendi.
- **Konum ve Yazı Boyutu Puanlaması:** 1. sayfanın üst başlık bölgesinde (`relY` 0.08–0.42) büyük puntoyla yer alan başlık bloklarına öncelik verildi.
- **Boşluk ve Cümle Temizliği:** PDF metin katmanındaki kopuk harfler (`hayatlar ı ndaki` gibi) birleştirildi ve birden fazla tam cümle içeren gövde metinleri elendi.

Web: https://ozgulerforge.com.tr | İletişim: iletisim@ozgulerforge.com.tr

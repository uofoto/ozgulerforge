# TopluPDF İsimlendir (v1.7.5)

PDF dosyalarını yerel olarak analiz eden, seçilen çalışma grubuna (Genel/Makale, Bilimsel Tez, Kitap, Fatura/Resmi Belge) göre başlık ve tarih çıkaran, aynı içerikli kopya PDF'leri tespit edip ayıklayan ve ZIP olarak indiren PWA.

## v1.7.5 Yenilikleri
- **Çalışma Grubu (Belge Profili) Seçimi:**
  - **Genel / Makale & Rapor:** Ana çalışma başlığı ve belge tarihini çıkarır.
  - **Bilimsel Tez (Yüksek Lisans / Doktora):** Enstitü, üniversite, danışman ve jüri kabul satırlarını eleyerek doğrudan tez başlığını öne çıkarır.
  - **Kitap / E-Kitap:** Kapak ve iç kapak sayfalarındaki kitap adını yakalar; yayınevi, baskı ve ISBN satırlarını eler.
  - **Fatura / Makbuz & Resmi Belge:** Kurum/şirket ünvanı ile fatura/belge numarasını (`Kurum Adı - FaturaNo`) ve fatura düzenleme tarihini çıkarır.
- Profil değiştirildiğinde listedeki yüklü PDF'ler seçilen profile göre otomatik yeniden analiz edilir.

Web: https://ozgulerforge.com.tr | İletişim: iletisim@ozgulerforge.com.tr

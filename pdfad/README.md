# TopluPDF İsimlendir (v1.8.0)

PDF dosyalarını yerel olarak analiz eden, seçilen çalışma grubuna (Genel/Makale, Bilimsel Tez, Kitap, Fatura/Resmi Belge) göre başlık ve tarih çıkaran, önizleme üzerinden metin seçip kopyalayarak adlandırma imkânı sunan ve aynı içerikli kopya PDF'leri ayıklayan PWA.

## v1.8.3
- Altbilgi sadeleştirildi (mükerrer satır kaldırıldı); temaya duyarlı OForge logosu ve koyu tema eklendi.
- v1.8.2: önizlemede yakınlaştırma/uzaklaştırma. v1.8.1: "Uygulamayı Yükle" her zaman görünür.

## v1.8.0 Yenilikleri
- **Yeni arayüz:** Masaüstünde sol panel (yükleme + kurallar) / sağ panel (toplu önizleme tablosu) düzeni; mobilde kart listesi, daraltılabilir kural özeti ve sabit alt eylem çubuğu (CSV + ZIP).
- **Yeni sayfa önizleme penceresi:** Mobilde tam ekran, seçili metin paneli altta; masaüstünde "Oluşacak dosya adı" alt çubuğu.
- Yeni logo ve PWA simgeleri (192/512/maskable, favicon, Apple Touch).
- Satır içi SVG simgeler (çevrimdışı çalışır); Inter / Plus Jakarta Sans / JetBrains Mono yazı tipleri service worker ile önbelleğe alınır.
- Tüm işlevler, kurallar ve ayarlar önceki sürümle aynıdır.

## v1.7.9 Düzeltmeleri
- **Türkçe başlık hatası giderildi:** `\b` yalnızca ASCII çalıştığı için "Dünya", "Türk", "Şehir" gibi kelimeler önceki kelimeye yapışıyordu (ör. `veDünya`). Unicode duyarlı kontrollerle değiştirildi; "Vitamin D", "Hepatit B" gibi ifadeler artık korunur.
- Aynı `\b` sorunu nedeniyle hiç eşleşmeyen filtreler (yayınları, enstitüsü, bakanlığı vb.) düzeltildi.
- Elle yazılan/önizlemeden seçilen isimler ve toplu değiştirme sonuçları, kurallar yeniden uygulanınca artık ezilmez.
- Toplu değiştir: büyük/küçük harf duyarsız, geçersiz karakterleri temizler, kaç dosyanın değiştiğini bildirir.
- Kopya tespiti daha katı (daha uzun metin + sayfa sayısı) ve silmeden önce onay ister.
- OCR yalnızca metin katmanı olmayan (taranmış) sayfalarda çalışır.
- Çevrimdışı çalışma: pdf.js ve JSZip service worker ile önbelleğe alınır.
- **"Uygula ve İndir":** İsim kutusu düzenlenip ⬇️ düğmesine basılınca değişiklik artık kaybolmuyor (tablo yeniden çizilirken tıklama düşüyordu). ZIP ve CSV çıktısı da bekleyen düzenlemeyi uygular.
- Önizlemede hızlı sayfa geçişi hatası, bellek sızıntısı ve büyük ZIP uyarısı eklendi.

## v1.7.7 Yenilikleri
- **Önizleme Üzerinden Metin Seçme ve İsim Olarak Ekleme:**
  - Önizleme penceresinde PDF sayfa görüntüsünün üzerine hizalı **seçilebilir metin katmanı** (`textLayer`) eklendi.
  - Fareyle seçilen metin otomatik olarak **Seçilen / Kopyalanan İsim Metni** kutusuna gelir (veya elle yapıştırılabilir).
  - **Kopyala**, **Başlık Yap** (seçili format/tarih kuralıyla dosya adı üretir) ve **Dosya Adı Yap** (seçilen metni doğrudan yeni dosya adı olarak uygular) butonları eklendi.

Web: https://ozgulerforge.com.tr | İletişim: iletisim@ozgulerforge.com.tr

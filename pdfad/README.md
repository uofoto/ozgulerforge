# TopluPDF İsimlendir (v1.6.1)

PDF dosyalarını yerel olarak analiz eden, başlık ve tarih bilgisine göre yeniden adlandıran ve ZIP olarak indiren PWA.

## v1.6.1 yenilikleri
- OCR kaynaklı anlamsız karakter ve kısa gürültü parçalarını başlık adaylarından ayıklama.
- OCR satır güven puanını dikkate alma; temizlenmiş başlığı anlamlılık kontrolünden geçirme.
- Yetersiz/bozuk OCR sonucu başlık olarak kullanılmaz; geçerli başlık yoksa kullanıcıya kontrol edilmesi gereken durum bırakılır.
- Türkçe/İngilizce ve Kiril alfabeli başlıklarda temel karakter doğrulaması.
- İlk üç sayfada başlık arama; gerektiğinde sayfa bazlı OCR.
- PDF'in tüm sayfalarını önizlemede gezebilme.
- Manuel isim düzenlemelerinde güvenli dosya adı ve yinelenen ad kontrolü.
- ZIP içinde çakışan dosya adlarına otomatik sıra numarası ekleme.
- Toplu bul/değiştir ve CSV işlem raporu.
- İşlem iptali; tamamlanan dosyaları koruma.
- Aynı dosyanın aynı oturumda tekrar eklenmesini önleme.
- Tarih doğrulama ve PDF metadata tarihinin yayın tarihi olmayabileceğine dair açıklama.
- İndirme URL'lerini gecikmeli serbest bırakma.

## Kullanım
Uygulamayı HTTPS üzerinden veya localhost üzerinde sunun. PDF.js, JSZip ve Tesseract.js kütüphaneleri CDN üzerinden yüklenir; OCR için ilk kullanımda internet bağlantısı gerekir. PDF dosyaları uygulama tarafından uzak sunucuya yüklenmez.

Web: https://ozgulerforge.com.tr | İletişim: iletisim@ozgulerforge.com.tr

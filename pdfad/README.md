# Akıllı PDF İsimlendirici (PWA)

PDF dosyalarınızın ilk sayfasını analiz ederek **ilk/en belirgin başlığı** ve **belge tarihini** otomatik tespit eden, tamamen tarayıcı üzerinde (yerel olarak) çalışan Progressive Web App (PWA) uygulamasıdır.

## Özellikler
- **%100 Yerel ve Güvenli:** PDF dosyalarınız hiçbir sunucuya gönderilmez; tarayıcınızda işlenir.
- **Akıllı Başlık ve Tarih Tespiti:** Punto büyüklüğüne ve satır sırasına göre ilk başlığı, Türkçe/sayısal tarih formatlarına göre belge tarihini yakalar.
- **OCR Desteği:** Metin içermeyen taranmış PDF'ler için isteğe bağlı Türkçe + İngilizce OCR desteği sunar.
- **Toplu İşlem ve ZIP İndirme:** Onlarca PDF'i aynı anda yeniden adlandırıp tek ZIP paketi olarak indirebilirsiniz.
- **PWA (Uygulama Olarak Yükleme):** Masaüstü veya mobil cihazınıza uygulama olarak kurabilirsiniz.

## Nasıl Çalıştırılır?
PWA ve Service Worker özelliklerinin tam çalışması için dosyaları yerel bir HTTP sunucusu üzerinden açmanız gerekir (doğrudan `file://` ile açıldığında tarayıcı güvenlik kuralları Service Worker'ı kısıtlayabilir):

1. Klasör içinde terminal açın ve aşağıdaki komutlardan birini çalıştırın:
   - Python ile: `python -m http.server 8080`
   - Node.js ile: `npx serve .`
2. Tarayıcıda `http://localhost:8080` adresine gidin.
3. Adres çubuğundaki **"Yükle" (Install)** simgesine tıklayarak bilgisayarınıza veya telefonunuza uygulama olarak kurun.

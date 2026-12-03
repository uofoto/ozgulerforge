# Proje mimarisi

Çalışan uygulamanın giriş noktaları kökteki `index.html` ve `main.js` dosyalarıdır. Etkin stil dosyası `app.css`; PWA manifesti `manifest.webmanifest`, Service Worker ise `sw.js` dosyasıdır. `scripts/build.mjs`, bu dosyaları `dist/` içine kopyalar ve giriş HTML'indeki yerel kaynakların build listesinde bulunduğunu doğrular. ZIP içindeki diğer eski/alternatif CSS dosyaları `index.html` tarafından çağrılmaz ve dağıtım build'ine alınmaz; bunları silmeden önce kaynak paketinde ne amaçla bulunduğu ayrıca değerlendirilmelidir.

Ses dosyaları IndexedDB'de, çalma listeleri ise `sescebi-playlists-v1` anahtarıyla tarayıcı `localStorage` alanında tutulur. ZIP yedeği sesleri, klasörleri ve çalma listelerini içerir. Eski ZIP dosyalarında çalma listesi alanı bulunmayabilir; bu dosyalar yine desteklenir. Bulut eşitleme şu an ses dosyalarını ve çalma listelerini eşitlemez.

Tek bir ses varsayılan olarak bitince durur. `Sürekli çal` modu aynı sesi başa sarıp tekrar eder; `Sırayla çal` ve çoklu liste oynatımı kuyrukta sonraki kayda geçebilir. Uygulamada Spotify/YouTube/web arama kısayolu bulunmaz.

`npm run check` JavaScript sözdizimini, uygulama ile Service Worker sürüm uyuşmasını ve şablon ID'lerini denetler. `npm run build` kontrolün ardından dağıtım paketini `dist/` içine hazırlar.

# Proje mimarisi

Çalışan uygulamanın giriş noktaları kökteki `index.html` ve `main.js` dosyalarıdır. Tek etkin stil dosyası `app.css`; PWA manifesti `manifest.webmanifest`, Service Worker ise `sw.js` dosyasıdır. `scripts/build.mjs`, bu dosyaları `dist/` içine kopyalar ve giriş HTML'indeki yerel kaynakların build listesinde bulunduğunu doğrular. Eski CSS denemeleri ve `public/` altındaki kullanılmayan kopyalar kaynak paketinden temizlenmiştir. Build, kontrol ve geliştirme sunucusu betiklerinin tek etkin kopyası `scripts/` altındadır.

Ses dosyaları IndexedDB'de, çalma listeleri ise `sescebi-playlists-v1` anahtarıyla tarayıcı `localStorage` alanında tutulur. ZIP yedeği sesleri, klasörleri ve çalma listelerini içerir. Eski ZIP dosyalarında çalma listesi alanı bulunmayabilir; bu dosyalar yine desteklenir. Bulut eşitleme şu an ses dosyalarını ve çalma listelerini eşitlemez.

Tek bir ses varsayılan olarak bitince durur. Oynatıcıdaki açık çalma düzeni seçicisinde `Bu sesi tekrarla` aynı sesi tarayıcının yerel döngüsüyle tekrar eder; `Sırayla çal` kuyruktaki sonraki kayda geçer; `Sırayı tekrarla` son parçadan sonra başa döner. Çoklu liste oynatımı varsayılan olarak seçilen kayıtları sırayla çalar. Uygulamada Spotify/YouTube/web arama kısayolu bulunmaz.

`npm run check` JavaScript sözdizimini, uygulama ile Service Worker sürüm uyuşmasını ve şablon ID'lerini denetler. `npm run build` kontrolün ardından dağıtım paketini `dist/` içine hazırlar.

Masaüstü (≥900px) ve mobil aynı HTML şablonunu kullanır; fark `app.css` sonundaki “v57 · Masaüstü” bölümündedir. `body[data-mobile-view]` değeri (home · add · library · studio) her iki genişlikte de ayarlanır: Ana Sayfa kontrol panelini, Ekle formunu gösterir. Alt oynatıcı yüksekliği `--pbar-h` değişkenine yazılır (ResizeObserver).

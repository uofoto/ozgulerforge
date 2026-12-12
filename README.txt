OForge Bridge v17 — yayın paketi

Dosyalar:
- oforge-bridge.js: Yeni ürün logolarını kullanan ve daha kompakt menü.
- sw.js: Önbellek sürümü v17; eski oforge-bridge.js önbelleğini yeniler.

Logo eşleştirmeleri ana sayfadaki güncel dosya adlarıyla birebir:
- hadiGET: /assets/hadiget-logo-uniform.webp
- Kontak Studio: /assets/app-kontak-studio-uniform.webp
- Filigran: /assets/app-filigran-uniform.webp
- Ses Cebi: /assets/app-ses-cebi-uniform.webp
- PosterForge: /assets/app-posterforge-uniform.webp
- Foto Ritim: /assets/app-foto-ritim-uniform.webp
- Pdfad / TopluPDF: /assets/app-pdfad-uniform.webp

OForge Merkez, /assets/oforge-symbol.png kullanır. OForge AI için mevcut kaynakta
ayrı bir uygulama logosu tanımlanmadığından mevcut simge kutusu korunmuştur.

Panel boyutu:
- Masaüstü genişliği 310px (önceki 356px).
- Mobil genişliği en fazla 300px.
- Logo görsel alanı 35px (mobilde 32px).
- Yükseklik ekran yüksekliğine göre sınırlı; gerektiğinde panel içinde kaydırılır.

Yayınlama:
1. Her iki dosyayı web kök dizinindeki mevcut dosyaların üzerine yazın.
2. Ana sayfadaki ve alt uygulamalardaki /oforge-bridge.js çağrısı aynı dosyayı kullanmalıdır.
3. sw.js dosyasını da mutlaka birlikte yükleyin; v17 eski önbelleği temizler.
4. Tarayıcıda Ctrl+F5 ile yenileyin. PWA yüklüyse uygulamayı tamamen kapatıp yeniden açın.

Not: Paket, mevcut site kaynaklarının tamamı değil; yalnızca bridge ve cache güncellemesidir.

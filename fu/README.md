# Fotoğraf Ustası — Güncellenmiş AI & Reçete Dosyaları (v2)

Bu paket, mevcut **Fotoğraf Ustası** projenizde "ChatGPT / Gemini seviyesinde" doğal ve estetik düzenleme sonuçları alabilmeniz için güncellenmiş dosyaları içerir.

## İçindekiler
1. **`recipe.js` (Güncellendi)**
   - **Düzeltilen Hata:** `temperature` (sıcaklık) ve `tint` değerleri artık `hsl2rgb()` sonrasında uygulanıyor; böylece renk ısısı hesaplamalarının üzerine yazılması engellendi.
   - **Yeni `AI_PROMPTS`:** 01–08 reçetelerinin (Sisli Dağ, Sonbahar Sineması, Altın Saat, Belgesel S&B, Sinematik Portre, Kış Sessizliği, Derin Orman, Minimalist Güzel Sanat) her biri için Gemini'ye gönderilebilecek profesyonel sanat yönetmeni prompt'ları eklendi.

2. **`gemini-edit-v2.js` (Yeni)**
   - `app.js` içindeki `buildGeminiEditPrompt()` yerine doğrudan kullanabileceğiniz gelişmiş prompt motoru.
   - Plastikleştirme/HDR hale etkisini engelleyen, doğal doku ve kompozisyon kilidi içeren `AI_SYSTEM_DIRECTIVE` yapısı eklendi.
   - **Önemli Kullanım Notu:** `app.js` içindeki `applyGeminiEdit()` fonksiyonunda `const aiInput = await renderImage(source, ...)` yerine ham **`originalBitmap`** (veya yalnızca önceki AI çıktısı varsa `state.generatedBitmap || originalBitmap`) gönderirseniz Gemini en temiz fotoğraf üzerinde çalışır.

# Prompt kütüphanesi — montaj notları

Bu klasördeki `library/` ağacı, kullanıcı tarafından sağlanan **system_prompts_leaks** arşivinin (CC0 1.0) aynısıdır. Arşiv `ai/prompts/library/` altına, sağlayıcı klasörleriyle birlikte kopyalanmıştır; `.github/` klasörü (CI iş akışları) alınmamıştır.

## Nasıl çalışır?

- `../manifest.json` — kütüphanedeki tüm dosyaların göreli yol listesi (2.266 dosya). Uygulama açılışta bunu indirmez; yalnızca Ayarlar → "Prompt kütüphanesi kişiliği" seçici ilk kez odaklandığında katalog kurulur.
- `../personas.js` — katalog kurma (`buildCatalog`), dosya eleme (`isLibraryFile`) ve seçilen prompt'u çekip sistem metnine çevirme (`fetchPersonaText`, `personaToSystemText`) mantığı.
- Ayarlar ekranında bir kişilik seçilirse metni "Özel sistem talimatı" alanına gelir; **Kaydet** ile `forge_ai_system_prompt` anahtarına yazılır. Seçim ayrıca `forge_ai_persona` anahtarında saklanır.
- Hiçbir kişilik seçilmezse davranış eskisi gibidir: `BASE_IDENTITY` kullanılır. Seçili kişilik metni, `buildSystemText` içinde Oforge marka çekirdeği ve yanıt kurallarıyla birlikte gönderilir.

## Neden bazı dosyalar katalogda görünmez?

Katalog yalnızca `.md` prompt dosyalarını listeler. Şunlar kütüphanede durur ama seçicide görünmez (gerekçe: uygulama modülü değiller / tekrar):

- `LICENSE`, `README.md`, `CITATION.cff`, `.gitattributes`, `.editorconfig` — proje meta dosyaları.
- `Anthropic/official/all.md` — 1,3 MB'lık birleşik döküm; tekil prompt dosyalarının hepsi zaten kütüphanede var.
- `Anthropic/claude-code/skills/plugin-authoring/examples/*.test.tsx` (2 dosya) — örnek test dosyaları; `node --test` taramasında takılmaması için de dışarıda tutulur.

Ayrıca `tools/bump-version.mjs`, `prompts/library/` altındaki vendor JS dosyalarını importmap'e almaz (uygulama modülü değiller); yalnızca `prompts/personas.js` haritaya girer.

## Lisans ve kaynak

Arşiv CC0 1.0 ile yayınlanmıştır (bkz. `library/LICENSE`). Kaynak zip: `system_prompts_leaks-main.zip`.

## Güncelleme

Arşivi güncellemek için yeni zip'in içeriğini `library/` ile değiştirin, `manifest.json`'ı yeniden üretin (kökten: `find prompts/library -type f` göreli listesi), sürümü yükseltin (`node tools/bump-version.mjs <sürüm>`) ve testleri çalıştırın (`npm test`).

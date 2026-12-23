# Okul verisi dosyası

Kodda okula ait bilgi yoktur. sol menüdeki **Verileri Yükle** ile eklenir. Bütün verileri indirmek için **Tüm Verileri İndir** kullanılır.
Dosyada yalnızca değiştirmek istediğiniz bölümlerin bulunması yeterlidir. `tur` satırı zorunludur.

| Alan | Açıklama | Örnek |
|---|---|---|
| `tur` | Dosya türü (zorunlu) | `"okulforge-okul"` |
| `okulAdi` | Başlık ve çıktılardaki ad | `"Örnek İlkokulu"` |
| `il`, `ilce` | Kayıt bölgeleri ve harita araması | `"İl"`, `"İlçe"` |
| `siniflar.aidat` | Aidat-Bağış şubeleri | `["1-A","1-B"]` |
| `siniflar.karakalem` | Karakalem sınıfları | `["3A"]` |
| `siniflar.album` | Albüm çekimi sınıfları | `["1A"]` |
| `siniflar.dersProgrami` | Ders programı şubeleri | `["1-A"]` |
| `ucretler.aidatDonemlik` | Dönemlik bağış (TL) | `500` |
| `ucretler.halkOyunu` | Halk oyunu ücreti (TL) | `200` |
| `servisSayisi` | Servis kartı sayısı (1–20) | `2` |
| `dersProgrami` | `ilkDers`, `dersSuresi`, `teneffus`, `dersSayisi`, `dinGunleri`, `ogretmenler` | `{"ilkDers":"09:00"}` |
| `halkGruplari` | En çok 8 grup adı | `["1. grup"]` |
| `mudurYardimcisiGorev` | `title`, `legal`, `purpose`, `rules`, `headers` (3), `duties` (3'lü satırlar), `signatures` (4'lü satırlar), `approval` | |
| `harcamaKalemleri` | `id`, `ad`, `modul` | `{"id":"halk","ad":"Halk Oyunu","modul":"halk"}` |
| `calismaProgrami` | `title` (zorunlu), `owner`, `area`, `period`, `date` (YYYY-AA-GG), `status`, `note` | |

Kişisel bilgi içerdiği için kendi dosyanızı herkese açık depoya yüklemeyin (`okul-verisi*.json` `.gitignore` içindedir).

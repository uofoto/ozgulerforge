# hadiGET hız ölçüm rehberi

Amaç: telefon ↔ bilgisayar arasında gerçek hızı ölçmek ve eski/yeni sürümü karşılaştırmak.

## Hazırlık
- İki cihaz aynı Wi-Fi'de (mümkünse bilgisayar kablolu ya da 5 GHz). Üçüncü bir cihaz ağı yormasın.
- Ayarlarda "Yalnızca yerel ağ" kutusu işaretli olsun (STUN'suz saf yerel yolu ölçmek için). Bağlanınca ekranda **"Doğrudan yerel ağ bağlantısı"** rozetini gör; çıkmazsa ölçüm yerel yolu ölçmüyor demektir.
- Test dosyası: yaklaşık 500 MB tek dosya (video işe yarar). Küçük dosyalar hız değil başlangıç gecikmesini ölçer.
- Ekran açık, uygulama ön planda kalsın (arka plan hızı değiştirir).

## Ölçüm
- Aktarım bitince kartta **"ø X MB/s"** (ortalama hız) görünür; gönderen ve alan tarafta ayrı ayrı yazar. Alan taraftakini esas al (diske yazmayı da içerir).
- Her yön için (telefon→bilgisayar, bilgisayar→telefon) 3 deneme yap, ortancayı (ortadaki değeri) al.
- Yeni sürüm (1.5.14) ve eski sürüm (1.5.12) için aynı dosya, aynı yer, art arda dene; sırayı değiştir (bir tur eski-yeni, bir tur yeni-eski), çünkü ağ ve cihaz ısınması sonucu etkiler.

## Tablo
| Yön | Sürüm | 1. | 2. | 3. | Ortanca |
|---|---|---|---|---|---|
| Tel→PC | 1.5.12 | | | | |
| Tel→PC | 1.5.14 | | | | |
| PC→Tel | 1.5.12 | | | | |
| PC→Tel | 1.5.14 | | | | |

## Yorum
- Fark %10'un altındaysa ölçüm gürültüsüdür.
- Rozet "genel IP" ya da "relay" diyorsa o ölçümü ayrı tut.
- Beklenti: WebRTC tek kanalda genelde tavan yapar; yeni sürüm özellikle büyük dosyada gönderim öncesi bekleyişi kaldırdığı için başlangıçta fark eder.

# Okul Yönetim Sistemi: güvenli kurulum ve veri geçişi

## Önce acil güvenlik notu

Yüklenen ZIP’teki üç JavaScript modülü herkese açık GitHub’daki dosyalarla birebir aynıydı. Ayrıca ZIP’teki dört Excel ekran görüntüsü de kişi adları, telefon numaraları, sınıf/öğrenci bilgileri ve mali satırlar gösteriyordu. Bu güvenli kopyada sabit kayıtları boşalttım, kişi adı içeren bir mali başlığı genelleştirdim, ekran görüntülerini kaldırdım ve onları gösteren arayüz düğmelerini sildim.

Bu değişiklikler yalnızca bu ZIP çalışma kopyasındadır. Canlı siteye veya GitHub’a yükleme yapılmadı. Kayıtlar gerçekse, herkese açık kaynaktan veya yayımlanmış sayfadan daha önce indirilmiş kopyalar bulunabileceğini varsayın. Eski commit geçmişi, fork’lar ve önbellekler bu paketi güncellemekle silinmez. Hassas içerikleri herkese açık kaynaktan ve yayınlanan dosyalardan kaldırın; geçmişteki hassas commit’leri temizleme konusunu da ele alın. Depo başka uygulamalar barındırdığı için bütün depoyu gizliye almak diğer uygulamaları da etkileyebilir; okul uygulamasını ayrı ve özel bir depoya taşımayı veya yalnızca bu uygulamanın public dağıtımını ayırmayı değerlendirin. Gerçek öğrenci/çalışan verisi söz konusuysa okulunuzun ilgili veri olayı prosedürünü izleyin.

## Mimari ve önemli tercihler

- Supabase yalnızca `mektepidare@gmail.com` hesabının e-posta/parola girişi ve Supabase tarafından doğrulanan TOTP MFA (Authenticator) için kullanılır. Yeni kullanıcı kaydı kapatılmalı ve bu hesap Supabase panelinden önceden oluşturulmalıdır.
- Supabase oturumu tarayıcıda kalıcı saklanmaz. Uygulama her yeni sayfa oturumunda tekrar e-posta/parola ve TOTP ister. TOTP, Google Authenticator veya uyumlu bir uygulamayla çalışır.
- Uygulama verileri Supabase’e yüklenmez. Bu cihazın IndexedDB kasası ve Drive’daki yedek AES-256-GCM ile şifrelenir. Google Drive için yalnızca `drive.appdata` kapsamı istenir; dosya Google Drive arayüzünde görünmeyen uygulama veri alanında tutulur.
- Veri kasası parolası Supabase giriş parolasından ayrıdır. Aynı kasa parolasını her cihazda kullanın ve parola yöneticinizde saklayın. Bu parolayı unutursanız Drive dosyası ve şifreli yedekler açılamaz. Kasa parolası Supabase’e veya Google’a gönderilmez.
- Drive eşitlemesi düğmeyle elle başlatılır. Değişiklik yaptıktan sonra bir cihazda **Drive ile eşitle** düğmesine basın; diğer cihazda da giriş yaptıktan sonra aynı düğmeye basın. Çakışma algılanırsa hangi sürümün korunacağı sorulur; yanlış seçimin veri üzerine yazabileceğini unutmayın.
- İlk girişte Authenticator kaydı oluşturulur. QR kodunu tarayıp 6 haneli kodla doğruladıktan sonra sonraki oturumlarda kayıtlı faktör kodu istenir.

## Kurulum

### 1. Eski uygulamadan veriyi dışa aktarın

Yeni paketi yayımlamadan önce mevcut uygulamayı açın ve eski sürümdeki **Yedek Al (JSON)** düğmesiyle verilerinizi bilgisayarınıza indirin. Eski JSON yedeği şifresizdir: e-posta ile göndermeyin, herkese açık alana koymayın ve sohbet yoluyla paylaşmayın. Yeni uygulamada giriş ve Authenticator doğrulamasından sonra **Yedeği içe aktar** ile yerel olarak yükleyin; uygulama bu içeriği hemen şifreli kasaya yazar.

Önceki sürümde cihazın IndexedDB’sine yazılmış kayıtlar yeni sürüm tarafından algılanıp yeni kasa parolasıyla şifrelenir. Bu eski kayıtlar, yeni sürümde ilk başarılı giriş ve kasa kurulumu tamamlanana kadar tarayıcıda eski düz biçiminde kalır; bu geçişi ortak kullanılan/korumasız bir cihazda başlatmayın. Ancak eski sürümde modül JavaScript’inden varsayılan gelen, henüz IndexedDB’ye yazılmamış satırların eksiksiz geçişi için eski uygulamadan JSON yedeği alın.

### 2. Supabase Auth ve TOTP

1. Supabase’te yeni bir proje oluşturun.
2. Authentication ayarlarında e-posta/parola girişini etkin bırakın, kullanıcı kaydını (sign-up) kapatın ve `mektepidare@gmail.com` hesabını yönetici panelinden önceden oluşturup e-posta onayını tamamlayın.
3. Bu hesap için güçlü, benzersiz bir parola belirleyin. Service-role/secret anahtarını hiçbir zaman ön yüze koymayın.
4. Supabase proje URL’si ile **publishable** anahtarını (eski projelerde anon key olarak geçebilir) `js/config.js` dosyasındaki placeholder alanlara yazın. Bu iki değer web uygulamasında görünür; gizli anahtar değildir. Project URL `https://....supabase.co` biçiminde olmalıdır.
5. TOTP MFA Supabase’te etkin olmalıdır. Uygulamanın ilk girişi, kayıtlı faktör yoksa Authenticator faktörünü oluşturup doğrular.

Uygulamadaki sabit e-posta alanı yalnızca arayüz kısıtlamasıdır; güvenlik için Supabase panelinde yeni kullanıcı kaydını kapatmak gereklidir.

### 3. Google Drive OAuth

1. Google Cloud Console’da Drive API’yi etkinleştirin.
2. OAuth consent screen/uygulama erişim ayarlarında kendi Google hesabınızı test kullanıcısı olarak ekleyin.
3. Bir **Web application** OAuth istemci kimliği oluşturun. Yetkilendirilmiş JavaScript origin alanına uygulamanın gerçek origin’ini ekleyin; örneğin `https://ozgulerforge.com.tr`. URL’de `/okulyonetim/` gibi yolu yazmayın. Yerel denemede kullandığınız origin’i de ekleyin; örneğin `http://localhost:8080`.
4. `js/config.js` içindeki `googleClientId` alanına istemci kimliğini girin. Google OAuth istemci sırrını istemci tarafındaki bu projeye eklemeyin.
5. Uygulama `openid`, `email` ve `https://www.googleapis.com/auth/drive.appdata` kapsamlarını ister. E-posta kapsamı, Drive’ın yalnızca `mektepidare@gmail.com` hesabıyla kullanılmasını denetlemek içindir. Başka bir Google hesabı seçilirse eşitleme reddedilir.

### 4. Paketi yayımlama

Tüm placeholder değerleri girilip kurulum test edilmeden bu dosyaları canlı siteye koymayın. ZIP’teki dosyaları mevcut uygulama konumuna aktarabilirsiniz; ben GitHub’a bağlanmadım ve hiçbir şeyi yayımlamadım. ZIP’te artık bulunmayan eski `assets/ref/acik.webp`, `assets/ref/etk.webp`, `assets/ref/halk.webp` ve `assets/ref/par.webp` dosyalarını da public sunucudan/depodan ayrıca silin. Dosyaları yenileriyle üstüne yazmak, pakette olmayan eski dosyaları otomatik silmeyebilir. Site HTTPS üzerinden çalışmalıdır. İlk dağıtımda yeni `sw.js` eski önbellek sürümünü temizler; yine de tarayıcıda eski uygulama görünürse sayfayı yenileyip PWA önbelleğini temizleyin.

### 5. İlk giriş ve diğer cihazlar

İlk girişte sabit yönetici e-postası ve Supabase parolası girilir. Authenticator QR kodunu Google Authenticator’a ekleyin; gösterilen kurulum anahtarını kimseyle paylaşmayın. Kod doğrulandıktan sonra yeni bir veri kasası parolası belirleyin. Daha sonra eski JSON yedeğini içe aktarın ve Drive ile eşitleyin.

Başka bilgisayarda/konumda aynı uygulama origin’ini açın; aynı Supabase hesabı ile giriş yapıp TOTP kodunu doğrulayın. “Var olan veri kasasını açıyorum” seçeneğini işaretleyin, aynı veri kasası parolasını girin, **Drive ile eşitle** düğmesine basın ve Google izin penceresinde yalnızca `mektepidare@gmail.com` hesabını seçin.

## Sınırlar ve dikkat edilmesi gerekenler

Giriş ekranı statik dosyaları gizleyemez. Gerçek gizlilik, hassas kayıtları herkese açık JavaScript/görsellerden çıkarmaya ve uygulama verisini yalnızca şifreli Drive/yerel kasada tutmaya dayanır. Eski Git geçmişi ve indirilmiş kopyalar ayrıca temizlenmelidir. Bu ZIP canlı sistemdeki dosyaları veya GitHub geçmişini değiştirmez.

Excel/PDF dışa aktarma düğmeleri bilerek korunmuştur; bu dosyalar dışa aktarım sırasında okunabilir içerik taşır. Bunları güvenli konumda saklayın ve paylaşmayın. Yeni uygulama girişi için internet gerekir; çevrimdışıyken yeni bir giriş/TOTP doğrulaması ve Drive eşitlemesi yapılamaz. Oturum açıkken yerel değişiklikler şifreli IndexedDB’ye kaydedilir.

Authenticator cihazı kaybolursa hesabın MFA faktörünün Supabase yönetim panelinden güvenli biçimde sıfırlanması gerekir. TOTP kurulum anahtarını public depoya veya e-posta/mesajlara koymayın.

## Kaynaklar

- [Supabase TOTP MFA rehberi](https://supabase.com/docs/guides/auth/auth-mfa/totp)
- [Google Drive uygulama veri alanı (`appDataFolder`)](https://developers.google.com/workspace/drive/api/guides/appdata)
- [Google Drive API OAuth kapsamları](https://developers.google.com/workspace/drive/api/guides/api-specific-auth)
- Supabase JavaScript istemcisi ZIP içinde `js/vendor/supabase.umd.js` olarak, `@supabase/supabase-js` 2.120.0 sürümünden yerel eklenmiştir; lisans `js/vendor/SUPABASE-LICENSE.txt` dosyasındadır.

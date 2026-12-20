# Bahçem — Ürün Gereksinimleri

## Amaç
Bahçem, kişisel bahçe bakımını ve gelişimini tek yerde takip etmeye yarayan, Türkçe, mobil öncelikli ve kurulabilir bir PWA’dır. Arayüz estetik, kullanışlı ve şık olmalı; gündelik bahçe işlerini hızla kaydetmeye odaklanmalıdır.

## Temel modüller
- **Genel bakış:** Bahçenin durumunu, bu ayki harcamaları, planlı işleri, son günlük kayıtlarını ve en yeni fotoğrafları özetler.
- **Harcamalar:** Tutar, tarih, kategori ve açıklamayla bahçe gideri ekleme, listeleme ve silme.
- **Bahçe günlüğü:** Fidan/bitki adı, tarih, başlık ve notla bakım-gelişim kaydı ekleme ve görüntüleme.
- **Gelişim fotoğrafları:** Tarih, bitki adı ve kısa açıklamayla fotoğraf yükleme, galeride görüntüleme ve kaydı arşivleme.
- **Bakım/ilaçlama takvimi:** Sulama, gübreleme, budama, ekim, hasat, ilaçlama ve genel işler için tarihli görev ekleme, tamamlama ve görüntüleme.
- **PWA:** Uygulama manifesti, ekrana ekleme desteği ve kişisel verileri önbelleğe almayan çevrimdışı uygulama kabuğu; kullanıcının sağladığı parlak yeşil Bahçem rozeti favicon, PWA simgeleri ve uygulamanın marka alanlarında resmî logo olarak kullanılır.

## Veri ve gizlilik
- Kişisel bahçe kayıtları Manus hesabı ile oturum açmış kullanıcıya aittir; kullanıcı kimliği her sorgu ve değişiklikte sunucu tarafında doğrulanır.
- Kayıtlar veritabanında kullanıcıya göre ayrılır.
- Bahçe fotoğrafları GitHub’a eklenmez. Fotoğraflar `private/` depolama alanına yüklenir; istemci yalnızca yetkilendirilmiş, kısa süreli imzalı görüntüleme adresini alır. Arşivleme veritabanındaki kaydı gizler; nesne depolamasında fiziksel silme iddiası yoktur.
- Ana ekran yalnızca kullanıcının gerçek kayıtlarından türetilen özetleri gösterir; olmayan harcama veya bakım verileri uydurulmaz.
- İlaçlama takvimi hatırlatma/kayıt aracıdır; doz veya kimyasal kullanım önerisi sunmaz. Etiket ve yerel güvenlik kurallarına uyulması gerektiğini belirtir.

## Kullanılabilirlik
- Telefon ve masaüstünde uyumlu, klavyeyle gezilebilir ve yeterli kontrasta sahip arayüz.
- Hızlı ekleme akışı; boş, yükleniyor ve hata durumlarında açık yönlendirme.
- Türkçe tarih, para birimi ve metinler; tutarlar Türk lirası olarak gösterilir.
- Fotoğraf yüklemelerinde yalnızca JPEG/PNG/WebP ve en fazla 8 MB kabul edilir.

## Yayınlama ve kaynak kod
Uygulama kodu, kullanıcının onaylayacağı GitHub deposuna aktarılacak şekilde hazırlanır. Fotoğraf kayıtları ve yüklenen görseller kaynak kod deposunun dışında kalır. Uygulama çalışması için sunucu/veritabanı gerekir; GitHub deposu kaynak kodu barındırır, tek başına PWA’nın sunucu/veritabanı işlevlerini sağlamaz.

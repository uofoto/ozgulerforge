MUSTAFA NECATİ İLKOKULU YÖNETİM SİSTEMİ – v15

GENEL SAYFA TABLO EKLEME SİSTEMİ
- Ana Sayfa dışındaki tüm modül/sayfalara "Bu sayfaya Word / Excel tablosu ekle" alanı eklendi.
- Word (.docx), Excel (.xlsx/.xls) ve CSV dosyalarındaki ilk tablo/çalışma sayfası okunur.
- Kaynak tablonun sütun başlıkları ve satır yapısı korunarak ilgili sayfaya bağımsız tablo kaydı olarak eklenir.
- Aynı sayfaya birden fazla tablo eklenebilir.
- Eklenen tablolar ilgili sayfanın altında listelenir; açılabilir, hücreleri düzenlenebilir, satır eklenip silinebilir, yazdırılabilir ve Excel'e aktarılabilir.
- Var olan modüllerin kendi alanlarına özel aktarım düğmeleri korunmuştur. Bunlar kayıtları ilgili sistem alanlarına eşleştirir; genel tablo ekleme ise kaynak tabloyu biçimsel olarak ayrı saklar.
- Kayıtlar IndexedDB'de sayfa bazında saklanır ve sistem JSON yedek mekanizmasına dahil edilir.
- Kişisel veri içerebilecek tablolar için aktarım öncesi uyarı gösterilir.
- Çevrimdışı önbellek sürümü yenilendi.

KURULUM
1. Güncellemeden önce sistemden JSON yedeği alın.
2. ZIP içeriğini mevcut proje dosyalarının üzerine uygulayın.
3. Tarayıcıda sayfayı yenileyin. PWA kullanılıyorsa yeni servis çalışanı önbelleği güncelleyecektir.

NOT
Genel tablo ekleme, her modüle kaynak belge tablosunu iliştirir; otomatik olarak o modülün özel veri alanlarına dönüştürmez. Alanlara otomatik eşleme gereken sayfalarda mevcut sayfaya özel aktarım işlevi kullanılmaya devam eder.

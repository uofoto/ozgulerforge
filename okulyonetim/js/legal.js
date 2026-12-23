/* Alt bilgi: yasal metinler (Kullanım Koşulları, Gizlilik ve KVKK Aydınlatma, Telif Hakkı, Sorumluluk Reddi). */
(()=>{
const MAIL='iletisim@ozgulerforge.com.tr',SITE='https://ozgulerforge.com.tr';
const mail=`<a href="mailto:${MAIL}">${MAIL}</a>`;
const DOCS={
kullanim:{t:'Kullanım Koşulları',h:`
<p>Bu Yönetim Bilgi Sistemi ("Uygulama"), <b>Oforge</b> tarafından geliştirilmiş ve işletilmektedir. Uygulamayı kullanarak aşağıdaki koşulları kabul etmiş sayılırsınız.</p>
<h5>1. Kapsam</h5><p>Uygulama; okul yönetimi kapsamındaki kayıt, planlama, raporlama ve takip işlerini kolaylaştırmak amacıyla sunulan bir araçtır. Resmî sistemlerin (e-Okul, MEBBİS, DYS vb.) yerine geçmez.</p>
<h5>2. Kullanıcı Yükümlülükleri</h5><p>Kullanıcı; girdiği verilerin doğruluğundan, yetkisiz kişilerin cihaza ve yedek dosyalarına erişmemesi için gerekli önlemleri almaktan ve Uygulamayı yürürlükteki mevzuata uygun kullanmaktan sorumludur.</p>
<h5>3. Yasaklanan Kullanımlar</h5><p>Uygulamanın kaynak kodunun izinsiz kopyalanması, çoğaltılması, satılması, tersine mühendisliğe tabi tutulması veya hukuka aykırı amaçlarla kullanılması yasaktır.</p>
<h5>4. Güncellemeler ve Değişiklikler</h5><p>Oforge, Uygulamayı ve bu koşulları önceden haber vermeksizin güncelleme hakkını saklı tutar. Güncel sürüm alt bilgide gösterilir.</p>
<h5>5. Uygulanacak Hukuk</h5><p>Bu koşullara Türkiye Cumhuriyeti hukuku uygulanır.</p>
<h5>6. İletişim</h5><p>${mail}</p>`},
gizlilik:{t:'Gizlilik ve KVKK Aydınlatma Metni',h:`
<p>Bu metin, 6698 sayılı Kişisel Verilerin Korunması Kanunu ("KVKK") kapsamında bilgilendirme amacıyla hazırlanmıştır.</p>
<h5>1. Verilerin Saklanma Biçimi</h5><p>Uygulamaya girilen veriler (öğrenci, personel, mali kayıtlar vb.) <b>yalnızca kullanıcının kendi cihazındaki tarayıcı deposunda</b> saklanır. Oforge bu verileri kendi sunucularında toplamaz, görüntülemez ve üçüncü kişilerle paylaşmaz.</p>
<h5>2. Veri Sorumlusu</h5><p>Uygulamaya girilen kişisel verilerin işlenme amaçlarını ve araçlarını belirleyen kurum (okul) veri sorumlusudur. Oforge, yalnızca yazılımı sağlayan taraftır.</p>
<h5>3. İşleme Amaçları ve Hukuki Sebep</h5><p>Veriler; okul yönetimi, eğitim-öğretim faaliyetlerinin yürütülmesi, raporlama ve mevzuattan doğan yükümlülüklerin yerine getirilmesi amaçlarıyla, KVKK m.5 kapsamındaki hukuki sebeplere dayanarak kurum tarafından işlenir.</p>
<h5>4. Dışa Aktarma ve Yedekler</h5><p>"Tüm Verileri İndir", "PDF indir" ve "PDF Yazdır" ile oluşturulan dosyalar kullanıcının cihazına kaydedilir. Bu dosyalar kişisel veri içerebilir; yetkisiz erişime karşı korunması kullanıcının sorumluluğundadır.</p>
<h5>5. Oforge AI</h5><p>"Oforge AI" düğmesi yalnızca sizin onayınızla, sayfadaki veriyi Oforge AI servisine aktarır. Göndermeden önce metni görür ve kişi adları ile telefon/TC/IBAN bilgilerinin gizlenmesini seçebilirsiniz. Onaylamadığınız hiçbir veri aktarılmaz.</p>
<h5>6. Çerezler ve Benzeri Teknolojiler</h5><p>Uygulama reklam veya izleme çerezi kullanmaz. Tarayıcı deposu ve önbellek yalnızca uygulamanın çevrimdışı çalışması ve verilerinizin saklanması içindir.</p>
<h5>7. Haklarınız</h5><p>KVKK m.11 uyarınca verilerinize ilişkin bilgi talep etme, düzeltme, silme ve itiraz haklarınızı veri sorumlusu kuruma karşı kullanabilirsiniz. Uygulama ile ilgili sorularınız için: ${mail}</p>`},
telif:{t:'Telif Hakkı ve Fikri Mülkiyet',h:`
<p>© 2026 <b>Oforge</b>. Tüm hakları saklıdır.</p>
<p>Uygulamanın yazılımı, tasarımı, arayüzü, metinleri, "Oforge" adı ve logosu Oforge'a aittir ve 5846 sayılı Fikir ve Sanat Eserleri Kanunu ile ilgili mevzuat kapsamında korunmaktadır.</p>
<p>Yazılımın veya herhangi bir bölümünün, Oforge'un yazılı izni olmadan kopyalanması, çoğaltılması, değiştirilmesi, dağıtılması, kiralanması veya ticari amaçla kullanılması yasaktır.</p>
<p>Okul adı, logosu ve kullanıcının girdiği veriler ilgili kurum ve kullanıcılara aittir. Üçüncü taraf kütüphaneler (jsPDF, SheetJS, DejaVu yazı tipi vb.) kendi lisanslarına tabidir.</p>
<p>İzin ve iş birliği talepleri: ${mail} · <a href="${SITE}" target="_blank" rel="noopener">ozgulerforge.com.tr</a></p>`},
sorumluluk:{t:'Sorumluluk Reddi',h:`
<p>Uygulama "olduğu gibi" sunulur. Oforge, Uygulamanın kesintisiz veya hatasız çalışacağını garanti etmez.</p>
<p>Girilen verilerin doğruluğu, mali hesaplamaların ve raporların resmî işlemlerde kullanılması ve bunların sonuçları kullanıcının sorumluluğundadır. Resmî işlemlerden önce çıktıların kontrol edilmesi önerilir.</p>
<p>Veriler cihazda saklandığından; cihazın kaybolması, tarayıcı verilerinin silinmesi veya yedeğin alınmamış olması durumunda oluşabilecek veri kayıplarından Oforge sorumlu değildir. <b>Düzenli olarak "Tüm Verileri İndir" yapmanız önerilir.</b></p>
<p>Oforge AI tarafından üretilen içerikler yardımcı niteliktedir; hata içerebilir ve kullanılmadan önce doğrulanmalıdır.</p>
<p>Bu metinler genel bilgilendirme amaçlıdır; hukuki danışmanlık yerine geçmez.</p>`}
};
const css=document.createElement('style');
css.textContent='#legal-ov{position:fixed;inset:0;z-index:70;background:rgba(15,23,42,.55);display:flex;align-items:center;justify-content:center;padding:16px}#legal-box{background:#fff;border-radius:16px;max-width:640px;width:100%;max-height:88vh;display:flex;flex-direction:column;box-shadow:0 20px 50px rgba(0,0,0,.3)}#legal-box header{display:flex;justify-content:space-between;align-items:center;padding:14px 18px;border-bottom:1px solid #e2e8f0}#legal-box header h4{font-weight:700;font-size:16px}#legal-box header button{background:#0369a1;color:#fff;border:0;border-radius:10px;padding:7px 14px;font-size:13px;font-weight:700;cursor:pointer}#legal-box header button:hover{background:#075985}#legal-tabs{display:flex;flex-wrap:wrap;gap:6px;padding:10px 18px 0}#legal-tabs button{font-size:12.5px;padding:5px 12px;border-radius:999px;border:1px solid #cbd5e1;background:#fff}#legal-tabs button.on{background:#0369a1;color:#fff;border-color:#0369a1}#legal-body{padding:12px 18px 18px;overflow:auto;font-size:14px;line-height:1.6;color:#334155}#legal-body p{margin:0 0 8px}#legal-body h5{font-weight:700;margin:14px 0 2px;font-size:14px;color:#0f172a}#legal-body a{color:#0369a1;text-decoration:underline}@media print{#legal-ov{display:none!important}}';
document.head.appendChild(css);
function show(k){
  document.getElementById('legal-ov')?.remove();
  const d=DOCS[k];if(!d)return;
  const ov=document.createElement('div');ov.id='legal-ov';
  ov.innerHTML=`<div id="legal-box" role="dialog" aria-modal="true" aria-label="${d.t}"><header><h4>${d.t}</h4><button type="button" data-legal-close aria-label="Kapat">✕ Kapat</button></header><div id="legal-tabs">${Object.keys(DOCS).map(x=>`<button type="button" data-legal="${x}" class="${x===k?'on':''}">${DOCS[x].t.replace(' Aydınlatma Metni','')}</button>`).join('')}</div><div id="legal-body">${d.h}</div></div>`;
  document.body.appendChild(ov);
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-legal]');if(b){show(b.dataset.legal);return}
  if(e.target.closest('[data-legal-close]')||e.target.id==='legal-ov')document.getElementById('legal-ov')?.remove();
});
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.getElementById('legal-ov')?.remove()});
})();

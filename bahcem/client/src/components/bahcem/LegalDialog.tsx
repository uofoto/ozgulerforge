import { useState } from "react";
import { cn } from "@/lib/utils";
import { Modal } from "./ui";

export type LegalTab = "privacy" | "terms" | "licenses";
const UPDATED = "20 Aralık 2026";

type Section = { h: string; p: string[] };
const docs: Record<LegalTab, { title: string; sections: Section[] }> = {
  privacy: {
    title: "Gizlilik ve KVKK Aydınlatma",
    sections: [
      { h: "Kısaca", p: ["Bahçem'de hesap açılmaz, kayıtların sunucularımıza gönderilmez. Harcama, bakım, günlük notu ve fotoğraflar yalnızca kullandığın cihazdaki tarayıcı deposunda (localStorage) tutulur."] },
      { h: "Veri sorumlusu", p: ["Bahçem, Özgüler Forge tarafından sunulur. Kayıtların bizde tutulmadığı için bahçe verilerin bakımından verileri yalnızca sen kontrol edersin. İletişim için ozgulerforge.com.tr adresini kullanabilirsin."] },
      { h: "İşlenen veriler", p: ["Senin girdiğin bahçe kayıtları: başlık, tarih, tutar, not, bitki adı, boy ölçümü ve yüklediğin fotoğraflar.", "Bu veriler cihazından çıkmaz; yedek aldığında oluşan JSON dosyası da senin cihazında kalır ve saklamasından sen sorumlusun."] },
      { h: "Üçüncü taraf bağlantılar", p: ["Yazı tipleri Google Fonts üzerinden yüklenir; bu sırada IP adresin ve tarayıcı bilgin Google'a iletilebilir.", "Oforge AI paneli ozgulerforge.com.tr/ai adresini açar. Bir soruyu mesaj kutusuna yazmamız veri paylaşmak anlamına gelmez; Gönder'e bastığında metin, Oforge AI'de seçtiğin yapay zekâ sağlayıcısına iletilir. Göndermeden önce metni görebilir ve silebilirsin. Fotoğraflar Oforge AI'ye otomatik gönderilmez."] },
      { h: "Çerezler ve yerel depolama", p: ["Bahçem çerez kullanmaz, reklam veya izleme aracı içermez. Kayıtlar ve çevrimdışı çalışma için tarayıcı deposu ve servis çalışanı önbelleği kullanılır; tarayıcı ayarlarından ya da Veri ve Yedek ekranından silebilirsin."] },
      { h: "KVKK kapsamındaki haklarınız", p: ["6698 sayılı KVKK'nın 11. maddesi uyarınca verilerine erişme, düzeltme ve silme hakkına sahipsin. Verilerin cihazında olduğundan bu hakları doğrudan kullanabilirsin: Veri ve Yedek ekranından indirebilir, kayıtları tek tek veya toplu silebilirsin."] },
      { h: "Güncelleme", p: [`Bu metin ${UPDATED} tarihinde güncellenmiştir. Değişiklikler uygulamada yayınlanır.`] },
    ],
  },
  terms: {
    title: "Kullanım Şartları",
    sections: [
      { h: "Hizmetin kapsamı", p: ["Bahçem, bahçe bakımını, harcamaları ve bitki gelişimini kişisel olarak kaydetmeni sağlayan ücretsiz bir günlük uygulamasıdır. Uygulamayı kullanarak bu şartları kabul etmiş olursun."] },
      { h: "Yedekleme sorumluluğu", p: ["Kayıtların yalnızca cihazında saklanır. Tarayıcı verisinin temizlenmesi, cihazın kaybolması veya depolama alanının dolması gibi durumlarda veriler kaybolabilir. Önemli kayıtlar için düzenli JSON yedeği almak senin sorumluluğundadır."] },
      { h: "Bilgilendirme niteliği", p: ["Uygulamadaki ve Oforge AI'den alınan bakım, ilaçlama ve gübreleme önerileri genel bilgilendirme amaçlıdır; uzman tavsiyesi yerine geçmez. Zirai ilaç ve gübre kullanırken ürün etiketindeki doz ve güvenlik talimatlarına, gerekirse ziraat mühendisine başvurmalısın. Yapay zekâ yanıtları hatalı olabilir."] },
      { h: "Kullanım kuralları", p: ["Uygulamayı hukuka aykırı amaçlarla kullanmamayı, yalnızca hakkına sahip olduğun fotoğrafları yüklemeyi ve başkalarının kişisel verilerini izinsiz kaydetmemeyi kabul edersin."] },
      { h: "Sorumluluğun sınırı", p: ["Uygulama \"olduğu gibi\" sunulur. Hizmetin kesintisiz veya hatasız olacağı, veri kaybı yaşanmayacağı garanti edilmez. Yasaların izin verdiği ölçüde Özgüler Forge, kullanımdan doğan dolaylı zararlardan sorumlu tutulamaz."] },
      { h: "Fikri mülkiyet", p: ["Bahçem adı, logosu, tasarımı ve yazılımı Özgüler Forge'a aittir; tüm hakları saklıdır. Senin girdiğin kayıtlar ve fotoğraflar sana aittir."] },
      { h: "Değişiklikler ve uygulanacak hukuk", p: [`Bu şartlar zaman zaman güncellenebilir (son güncelleme: ${UPDATED}). Şartlara Türk hukuku uygulanır.`] },
    ],
  },
  licenses: {
    title: "Açık Kaynak Lisansları",
    sections: [
      { h: "Kullanılan bileşenler", p: ["React, Vite, Tailwind CSS, Lucide ikonları, Sonner ve Radix UI bileşenleri MIT lisansı altında dağıtılır.", "Cormorant Garamond, Lato ve Spline Sans Mono yazı tipleri SIL Open Font License 1.1 ile Google Fonts üzerinden sunulur.", "Bu bileşenlerin telif hakları ilgili sahiplerine aittir."] },
    ],
  },
};
const tabLabels: Record<LegalTab, string> = { privacy: "Gizlilik & KVKK", terms: "Kullanım Şartları", licenses: "Lisanslar" };

export function LegalDialog({ initial, onClose }: { initial: LegalTab; onClose: () => void }) {
  const [tab, setTab] = useState<LegalTab>(initial);
  const d = docs[tab];
  return (
    <Modal title="Yasal Bilgiler" onClose={onClose} wide>
      <div role="tablist" aria-label="Yasal metinler" className="flex gap-gutter-xs overflow-x-auto no-scrollbar p-gutter-xs rounded-full bg-sage-card border border-sage-border self-start max-w-full">
        {(Object.keys(tabLabels) as LegalTab[]).map(t => (
          <button key={t} role="tab" type="button" aria-selected={tab === t} onClick={() => setTab(t)} className={cn("shrink-0 px-gutter-md py-gutter-sm rounded-full font-label text-label-md whitespace-nowrap transition-colors", tab === t ? "bg-emerald-deep text-mint-text" : "text-ink-moss hover:bg-sage-surface")}>{tabLabels[t]}</button>
        ))}
      </div>
      <article className="rounded-card bg-sage-surface border border-sage-border p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-md">
        <h3 className="font-headline text-headline-md text-ink-forest">{d.title}</h3>
        {d.sections.map(s => (
          <section key={s.h} className="flex flex-col gap-gutter-xs">
            <h4 className="font-title text-title-md text-emerald-deep">{s.h}</h4>
            {s.p.map((t, i) => <p key={i} className="font-body text-body-md text-ink-forest text-pretty">{t}</p>)}
          </section>
        ))}
        <p className="font-mono text-mono-sm text-ink-moss">Son güncelleme: {UPDATED}</p>
      </article>
    </Modal>
  );
}

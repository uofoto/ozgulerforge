import { expenseGroupLabels, expenseGroupOf, formatCurrency, monthKey, monthName, photoStatusLabels, taskLabels, todayIso } from "./garden";
import type { Store } from "./store";

export type PageId = "overview" | "photos" | "care" | "expenses" | "journal";
export type AiPrompt = { label: string; text: string };

/** Oforge AI'ye gönderilecek kısa ve okunabilir bahçe özeti (yalnızca kullanıcının kendi kayıtları). */
export function gardenSummary(s: Store): string {
  const today = todayIso();
  const mk = monthKey(today);
  const lines: string[] = [`Bugün: ${today}`];

  const monthExp = s.expenses.filter(e => monthKey(e.expenseDate) === mk);
  const total = monthExp.reduce((a, e) => a + Number(e.amount), 0);
  const groups: Record<string, number> = {};
  monthExp.forEach(e => { const g = expenseGroupLabels[expenseGroupOf[e.category]]; groups[g] = (groups[g] || 0) + Number(e.amount); });
  lines.push(`${monthName(mk)} harcaması: ${formatCurrency(total)} (${monthExp.length} kalem)` + (Object.keys(groups).length ? " — " + Object.entries(groups).map(([k, v]) => `${k}: ${formatCurrency(v)}`).join(", ") : ""));

  const open = s.tasks.filter(t => !t.completed).sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 8);
  lines.push(open.length ? "Planlı bakım işleri: " + open.map(t => `${t.title} (${taskLabels[t.kind]}, ${t.dueDate})`).join("; ") : "Planlı bakım işi yok.");
  const done = s.tasks.filter(t => t.completed).slice(0, 5);
  if (done.length) lines.push("Son tamamlananlar: " + done.map(t => `${t.title} (${t.dueDate})`).join("; "));

  const latest = new Map<string, (typeof s.photos)[number]>();
  [...s.photos].sort((a, b) => a.photoDate.localeCompare(b.photoDate)).forEach(p => { if (p.plantName) latest.set(p.plantName, p); });
  if (latest.size) lines.push("Bitkiler (son kayıt): " + Array.from(latest.values()).slice(0, 10).map(p => `${p.plantName}${p.heightCm != null ? `, ${p.heightCm} cm` : ""}${p.status ? `, ${photoStatusLabels[p.status]}` : ""}, ${p.photoDate}`).join("; "));

  const notes = s.entries.slice(0, 4);
  if (notes.length) lines.push("Son günlük notları: " + notes.map(e => `${e.entryDate} ${e.title}${e.plantName ? ` (${e.plantName})` : ""}: ${e.note.slice(0, 120)}`).join(" | "));
  return lines.join("\n");
}

const intro = "Bahçem adlı bahçe günlüğü uygulamasını kullanıyorum. Aşağıdaki kendi kayıtlarıma göre yanıtla; kısa ve uygulanabilir ol.\n\n";

export function promptsFor(page: PageId, s: Store): AiPrompt[] {
  const data = gardenSummary(s);
  const mk = monthName(monthKey(todayIso()), false);
  const make = (label: string, ask: string): AiPrompt => ({ label, text: `${intro}${ask}\n\nKayıtlarım:\n${data}` });
  const common: Record<PageId, AiPrompt[]> = {
    overview: [make("Bahçemi özetle", "Bahçemin genel durumunu özetle ve bu hafta öncelik vermem gereken 3 işi söyle."), make(`${mk} ayında neler yapmalıyım?`, `${mk} ayında bahçemde hangi bakım ve ilaçlama işleri gerekir? Kayıtlarımda eksik gördüklerini belirt.`)],
    photos: [make("Gelişimi yorumla", "Bitkilerimin boy ve durum kayıtlarına bakarak gelişimlerini yorumla; dikkat etmem gereken bir şey var mı?"), make("Çekim düzeni öner", "Gelişimi düzenli takip etmek için fotoğraf çekim planı ve hangi ölçümleri not etmem gerektiğini öner.")],
    care: [make("Takvimimi değerlendir", "Bakım takvimimi değerlendir; mevsime göre zamanlaması yanlış ya da eksik iş var mı?"), make("Kış bakımı önerisi", "Bu mevsimde (don, nem, hastalık riski) bitkilerim için bakım ve ilaçlama önerileri ver. Kullanacağım ilaçlarda doz ve güvenlik için etiket talimatına uymam gerektiğini de hatırlat.")],
    expenses: [make("Harcamalarımı analiz et", "Bu ayki bahçe harcamalarımı analiz et ve gereksiz görünen kalemler ya da tasarruf önerileri sun."), make("Bütçe planı yap", "Önümüzdeki ay için bahçe bütçesi planı öner.")],
    journal: [make("Notlarımı özetle", "Günlük notlarımdan bahçemin son durumunu anlatan kısa bir özet çıkar."), make("Gözlemlerden öneri çıkar", "Günlük notlarımdaki gözlemlere göre dikkat etmem gereken noktaları listele.")],
  };
  return [...common[page], { label: "Serbest soru", text: "" }];
}

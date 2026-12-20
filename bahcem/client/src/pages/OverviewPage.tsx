import { ArrowRight, BookOpen, Camera, CalendarDays, Circle, ImagePlus, Leaf, Sparkles, Sprout, Wallet } from "lucide-react";
import { expenseLabels, formatCurrency, formatDate, greetingName, monthKey, taskLabels, todayIso } from "@/lib/garden";
import type { Store } from "@/lib/store";
import type { PageId } from "@/lib/aiPrompts";
import { Card, CardHeader, DeepCard, EmptyState, Hero, MintButton, RichButton } from "@/components/bahcem/ui";

type Add = "entry" | "expense" | "task" | "photo";

export default function OverviewPage({ store, onNavigate, onAdd, onToggle, onAsk }: { store: Store; onNavigate: (p: PageId) => void; onAdd: (k: Add) => void; onToggle: (id: number) => void; onAsk: () => void }) {
  const today = todayIso();
  const month = store.expenses.filter(e => monthKey(e.expenseDate) === monthKey(today)).reduce((a, e) => a + Number(e.amount), 0);
  const open = store.tasks.filter(t => !t.completed).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const overdue = open.filter(t => t.dueDate < today).length;
  const recent = [...store.expenses].sort((a, b) => b.expenseDate.localeCompare(a.expenseDate)).slice(0, 4);
  const latestPhoto = [...store.photos].sort((a, b) => b.photoDate.localeCompare(a.photoDate) || b.id - a.id)[0];
  const dateLabel = new Intl.DateTimeFormat("tr-TR", { weekday: "long", day: "numeric", month: "long" }).format(new Date());

  const stats = [
    { label: "Bu ayki harcama", value: formatCurrency(month), hint: "Bahçen için bu ay", icon: Wallet, to: "expenses" as PageId },
    { label: "Sıradaki işler", value: String(open.length), hint: overdue ? `${overdue} gecikmiş iş` : "Planlı bakım görevi", icon: CalendarDays, to: "care" as PageId },
    { label: "Günlük notları", value: String(store.entries.length), hint: "Biriken bahçe anısı", icon: BookOpen, to: "journal" as PageId },
    { label: "Gelişim kareleri", value: String(store.photos.length), hint: "Albümünde", icon: Camera, to: "photos" as PageId },
  ];

  return (
    <>
      <Hero
        eyebrow={dateLabel}
        title={<>Merhaba, {greetingName()}. Bahçen bugün seni <em>bekliyor</em></>}
        body={open.length ? `${open.length} bakım işi sırada${overdue ? `, ${overdue} tanesi gecikmiş` : ""}.` : "Bugün için planlı iş yok. Küçük bir gözlem notu bırakabilirsin."}
        actions={<><MintButton icon={ImagePlus} onClick={() => onAdd("photo")}>Yeni Fotoğraf</MintButton><RichButton icon={Sparkles} onClick={onAsk}>Oforge AI'ye sor</RichButton></>}
      >
        <div className="flex flex-wrap gap-gutter-sm pt-gutter-xs">
          <RichButton small icon={BookOpen} onClick={() => onAdd("entry")}>Günlük notu</RichButton>
          <RichButton small icon={Wallet} onClick={() => onAdd("expense")}>Harcama</RichButton>
          <RichButton small icon={CalendarDays} onClick={() => onAdd("task")}>Bakım işi</RichButton>
        </div>
      </Hero>

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md lg:gap-gutter-lg">
        {stats.map(s => (
          <button key={s.label} type="button" onClick={() => onNavigate(s.to)} className="text-left rounded-card bg-sage-surface border border-sage-border p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-sm hover:bg-sage-card transition-colors">
            <span className="flex items-center gap-gutter-sm"><span className="w-9 h-9 rounded-full bg-emerald-deep text-mint-glow flex items-center justify-center shrink-0"><s.icon size={17} aria-hidden /></span><span className="font-label text-label-sm text-ink-moss uppercase tracking-wider">{s.label}</span></span>
            <strong className="font-headline text-headline-md lg:text-headline-lg text-ink-forest tabular-nums">{s.value}</strong>
            <small className="font-body text-body-md text-ink-moss">{s.hint}</small>
          </button>
        ))}
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md lg:gap-gutter-lg items-start">
        <Card className="lg:col-span-7">
          <CardHeader title="Bahçende sırada" aside={<button type="button" onClick={() => onNavigate("care")} className="inline-flex items-center gap-gutter-xs font-label text-label-md text-emerald-mid hover:text-emerald-deep">Takvime git <ArrowRight size={15} aria-hidden /></button>} />
          {open.length ? (
            <div className="flex flex-col gap-gutter-sm">
              {open.slice(0, 4).map(t => (
                <div key={t.id} className="flex items-center justify-between gap-gutter-sm p-gutter-sm lg:p-gutter-md rounded-tile bg-sage-card">
                  <div className="flex flex-col min-w-0"><span className="font-title text-title-md text-ink-forest truncate">{t.title}</span><span className="font-body text-body-md text-ink-moss">{taskLabels[t.kind]} · {formatDate(t.dueDate, { day: "numeric", month: "short" })}</span></div>
                  <button type="button" onClick={() => onToggle(t.id)} aria-label={`${t.title} tamamlandı`} className="text-emerald-mid hover:text-emerald-deep p-1"><Circle size={22} aria-hidden /></button>
                </div>
              ))}
            </div>
          ) : <EmptyState icon={Sprout} title="Şimdilik sakin" copy="Takvimine bir bakım işi eklediğinde burada göreceksin." action={<MintButton small onClick={() => onAdd("task")} className="!bg-emerald-deep !text-mint-text">İş planla</MintButton>} />}
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader title="Son harcamalar" aside={<button type="button" onClick={() => onNavigate("expenses")} className="inline-flex items-center gap-gutter-xs font-label text-label-md text-emerald-mid hover:text-emerald-deep">Tümü <ArrowRight size={15} aria-hidden /></button>} />
          {recent.length ? (
            <div className="flex flex-col gap-gutter-sm">
              {recent.map(e => (
                <div key={e.id} className="flex items-center justify-between gap-gutter-sm p-gutter-sm lg:p-gutter-md rounded-tile bg-sage-card">
                  <div className="flex flex-col min-w-0"><span className="font-title text-title-md text-ink-forest truncate">{e.title}</span><span className="font-body text-body-md text-ink-moss">{expenseLabels[e.category]} · {formatDate(e.expenseDate, { day: "numeric", month: "short" })}</span></div>
                  <span className="font-mono text-mono-md text-emerald-deep tabular-nums shrink-0">{formatCurrency(e.amount)}</span>
                </div>
              ))}
            </div>
          ) : <EmptyState icon={Wallet} title="Harcamalar burada birikir" copy="Fide, toprak ve bahçe malzemelerini kolayca takip et." action={<MintButton small onClick={() => onAdd("expense")} className="!bg-emerald-deep !text-mint-text">İlk harcamayı ekle</MintButton>} />}
        </Card>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md lg:gap-gutter-lg">
        <Card className="gap-gutter-sm">
          <CardHeader title="Son gelişim karesi" aside={<button type="button" onClick={() => onNavigate("photos")} className="inline-flex items-center gap-gutter-xs font-label text-label-md text-emerald-mid hover:text-emerald-deep">Albümü aç <ArrowRight size={15} aria-hidden /></button>} />
          {latestPhoto ? (
            <div className="relative rounded-tile overflow-hidden"><img src={latestPhoto.url} alt={latestPhoto.plantName ?? "Son fotoğraf"} className="w-full h-44 object-cover" /><span className="absolute bottom-3 left-3 px-gutter-sm py-1 rounded-full bg-emerald-deep text-mint-glow font-label text-label-sm">{latestPhoto.plantName ?? "Fotoğraf"} · {formatDate(latestPhoto.photoDate, { day: "numeric", month: "short" })}</span></div>
          ) : <EmptyState icon={Camera} title="Bir kareyle sakla" copy="Bahçendeki değişimi fotoğraflarla biriktir." action={<MintButton small icon={ImagePlus} onClick={() => onAdd("photo")} className="!bg-emerald-deep !text-mint-text">Fotoğraf ekle</MintButton>} />}
        </Card>
        <DeepCard className="justify-between">
          <div className="flex flex-col gap-gutter-sm">
            <span className="w-12 h-12 rounded-full bg-emerald-rich text-mint-glow flex items-center justify-center"><Leaf size={22} aria-hidden /></span>
            <h2 className="font-headline text-headline-sm lg:text-headline-md text-mint-text">Oforge AI ile bahçeni konuş</h2>
            <p className="font-body text-body-md text-sage-card text-pretty">Takvimini, harcamalarını ve gelişim notlarını kendi kayıtlarınla Oforge AI'ye sor. Soru önce mesaj kutusuna yazılır, sen göndermeden hiçbir şey paylaşılmaz.</p>
          </div>
          <MintButton small icon={Sparkles} onClick={onAsk} className="self-start">Bahçemi özetle</MintButton>
        </DeepCard>
      </section>
    </>
  );
}

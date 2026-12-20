import { useState } from "react";
import { CalendarCheck, CalendarDays, CheckCircle2, Sparkles, Trash2 } from "lucide-react";
import { formatDate, taskLabels, todayIso, type TaskKind } from "@/lib/garden";
import type { Store, Task } from "@/lib/store";
import { Card, CardHeader, DeepCard, EmptyState, FilterChip, Hero, HeroStat, IconAction, MintButton, Pill, RichButton } from "@/components/bahcem/ui";
import { cn } from "@/lib/utils";

const filters: { id: string; label: string; kinds: TaskKind[] | null }[] = [
  { id: "all", label: "Tümü", kinds: null },
  { id: "ilac", label: "İlaçlama", kinds: ["ilaclama"] },
  { id: "budama", label: "Budama & Çapalama", kinds: ["budama"] },
  { id: "gubre", label: "Gübreleme", kinds: ["gubreleme"] },
  { id: "sulama", label: "Sulama", kinds: ["sulama"] },
  { id: "diger", label: "Ekim & Diğer", kinds: ["ekim", "hasat", "diger"] },
];

function weekEnd() { const d = new Date(); d.setDate(d.getDate() + 7); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }

export default function CarePage({ store, onAdd, onToggle, onDelete, onAsk }: { store: Store; onAdd: () => void; onToggle: (id: number) => void; onDelete: (id: number) => void; onAsk: () => void }) {
  const [filter, setFilter] = useState("all");
  const kinds = filters.find(f => f.id === filter)?.kinds;
  const pass = (t: Task) => !kinds || kinds.includes(t.kind);
  const today = todayIso();
  const planned = store.tasks.filter(t => !t.completed && pass(t)).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const done = store.tasks.filter(t => t.completed && pass(t)).sort((a, b) => b.dueDate.localeCompare(a.dueDate));
  const thisWeek = store.tasks.filter(t => !t.completed && t.dueDate <= weekEnd()).length;
  const allDone = store.tasks.filter(t => t.completed).length;
  const month = new Intl.DateTimeFormat("tr-TR", { month: "long", year: "numeric" }).format(new Date());

  return (
    <>
      <Hero
        eyebrow={`Bakım Dönemi · ${month}`}
        title={<>Mevsimsel bakım ve <em>ilaçlama</em> takvimi</>}
        body="Bordo bulamacı, gübreleme ve don koruma işlerini hava durumuna göre zamanla."
        actions={<><MintButton icon={CalendarCheck} onClick={onAdd}>Yeni Görev Planla</MintButton><RichButton icon={Sparkles} onClick={onAsk}>Oforge AI'ye sor</RichButton></>}
        stats={<><HeroStat accent value={`${thisWeek} Görev`} label="Bu Hafta" /><HeroStat value={`${allDone} Kayıt`} label="Tamamlanan" /></>}
      />

      <section aria-label="Bakım türü filtreleri" className="flex items-center gap-gutter-sm overflow-x-auto no-scrollbar lg:flex-wrap">
        {filters.map(f => <FilterChip key={f.id} active={filter === f.id} onClick={() => setFilter(f.id)}>{f.label}</FilterChip>)}
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md lg:gap-gutter-lg items-start">
        <Card className="lg:col-span-7">
          <CardHeader title="Planlanan Bakım İşleri" aside={<Pill tone="dark">{planned.length} Aktif</Pill>} />
          {planned.length ? (
            <div className="flex flex-col gap-gutter-sm">
              {planned.map(t => {
                const late = t.dueDate < today;
                return (
                  <div key={t.id} className="flex items-center justify-between gap-gutter-sm lg:gap-gutter-md p-gutter-sm lg:p-gutter-md rounded-tile bg-sage-card hover:bg-sage-border transition-colors">
                    <label className="flex items-center gap-gutter-sm lg:gap-gutter-md min-w-0 flex-1 cursor-pointer">
                      <input type="checkbox" checked={false} onChange={() => onToggle(t.id)} aria-label={`${t.title} tamamlandı`} className="w-5 h-5 rounded-chip accent-emerald-deep shrink-0" />
                      <span className="flex flex-col min-w-0">
                        <span className="font-title text-title-md text-ink-forest truncate">{t.title}</span>
                        <span className={cn("font-body text-body-md truncate", late ? "text-emerald-deep font-bold" : "text-ink-moss")}>{late ? "Gecikmiş · " : ""}{formatDate(t.dueDate, { day: "numeric", month: "long" })}{t.note ? ` · ${t.note}` : ""}</span>
                      </span>
                    </label>
                    <div className="flex items-center gap-gutter-xs">
                      <Pill tone={t.kind === "ilaclama" ? "dark" : "outline"} className="hidden sm:inline-flex">{taskLabels[t.kind]}</Pill>
                      <IconAction label="Görevi sil" icon={Trash2} onClick={() => onDelete(t.id)} />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyState icon={CalendarDays} title="Planlı iş yok" copy="Sulama, ilaçlama veya budama gibi bir bakım işi planlayınca burada listelenir." action={<MintButton small icon={CalendarCheck} onClick={onAdd} className="!bg-emerald-deep !text-mint-text">Görev planla</MintButton>} />
          )}
        </Card>

        <DeepCard className="lg:col-span-5">
          <CardHeader dark title="Tamamlanan Günlük" aside={<CheckCircle2 size={22} className="text-mint-glow" aria-hidden />} />
          {done.length ? (
            <div className="flex flex-col gap-gutter-sm">
              {done.slice(0, 12).map(t => (
                <div key={t.id} className="p-gutter-sm lg:p-gutter-md rounded-tile bg-emerald-rich flex flex-col gap-gutter-xs">
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <span className="font-title text-title-md text-mint-text">{t.title}</span>
                    <span className="font-mono text-mono-sm text-mint-glow tabular-nums shrink-0">{formatDate(t.dueDate, { day: "numeric", month: "short" })}</span>
                  </div>
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <span className="font-body text-body-md text-sage-card truncate">{taskLabels[t.kind]}{t.note ? ` · ${t.note}` : ""}</span>
                    <span className="flex items-center gap-gutter-xs shrink-0">
                      <button type="button" onClick={() => onToggle(t.id)} className="font-label text-label-sm text-mint-glow underline underline-offset-2">Geri al</button>
                      <IconAction dark label="Kaydı sil" icon={Trash2} onClick={() => onDelete(t.id)} />
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : <EmptyState dark icon={CheckCircle2} title="Henüz tamamlanan yok" copy="Bir işi işaretlediğinde burada günlük olarak birikir." />}
        </DeepCard>
      </section>
    </>
  );
}

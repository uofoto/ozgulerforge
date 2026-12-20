import { Receipt, Sparkles, Trash2, Wallet } from "lucide-react";
import { expenseGroupLabels, expenseGroupOf, expenseLabels, formatCurrency, formatDate, monthKey, monthName, shiftMonth, todayIso, type ExpenseGroup } from "@/lib/garden";
import type { Store } from "@/lib/store";
import { Card, CardHeader, EmptyState, Hero, IconAction, MintButton, Pill, RichButton } from "@/components/bahcem/ui";
import { cn } from "@/lib/utils";

const groupTone: Record<ExpenseGroup, string> = { toprak: "bg-mint-glow", fidan: "bg-sage-card", ekipman: "bg-emerald-mid" };

export default function ExpensesPage({ store, onAdd, onDelete, onAsk }: { store: Store; onAdd: () => void; onDelete: (id: number) => void; onAsk: () => void }) {
  const mk = monthKey(todayIso());
  const sum = (key: string) => store.expenses.filter(e => monthKey(e.expenseDate) === key).reduce((a, e) => a + Number(e.amount), 0);
  const items = store.expenses.filter(e => monthKey(e.expenseDate) === mk).sort((a, b) => b.expenseDate.localeCompare(a.expenseDate));
  const total = sum(mk), prev = sum(shiftMonth(mk, -1));
  const change = prev > 0 ? Math.round(((total - prev) / prev) * 100) : null;

  const groups = (Object.keys(expenseGroupLabels) as ExpenseGroup[]).map(g => ({ g, amount: items.filter(e => expenseGroupOf[e.category] === g).reduce((a, e) => a + Number(e.amount), 0) }));
  const pct = (v: number) => (total > 0 ? Math.round((v / total) * 100) : 0);
  const trend = [-2, -1, 0].map(d => ({ key: shiftMonth(mk, d), amount: sum(shiftMonth(mk, d)) }));

  return (
    <>
      <section className="rounded-card bg-emerald-deep text-mint-text p-gutter-lg lg:p-gutter-xl grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg lg:gap-gutter-xl items-center">
        <div className="lg:col-span-7 flex flex-col gap-gutter-md">
          <span className="font-mono text-mono-sm text-mint-glow uppercase tracking-widest tabular-nums">{monthName(mk)} · {items.length} Harcama Kalemi</span>
          <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-mint-text text-balance">{monthName(mk, false)} ayı bahçe <em className="italic text-mint-glow font-medium">bütçesi</em></h1>
          <div className="flex flex-wrap items-baseline gap-gutter-md">
            <span className="font-headline text-headline-lg text-mint-glow tabular-nums">{formatCurrency(total)}</span>
            {change !== null && <Pill tone="rich">{change > 0 ? "+" : ""}%{change} geçen aya göre</Pill>}
          </div>
        </div>
        <div className="lg:col-span-5 flex flex-col gap-gutter-md">
          <div className="w-full h-2.5 lg:h-3 rounded-full bg-emerald-rich overflow-hidden flex gap-0.5" role="img" aria-label="Harcama dağılımı">
            {total > 0 ? groups.filter(x => x.amount > 0).map(x => <div key={x.g} className={cn("h-full first:rounded-l-full last:rounded-r-full", groupTone[x.g])} style={{ width: `${pct(x.amount)}%` }} />) : null}
          </div>
          <div className="grid grid-cols-3 gap-gutter-sm">
            {groups.map((x, i) => (
              <div key={x.g} className="flex flex-col"><span className={cn("font-label text-label-sm", i === 0 ? "text-mint-glow" : "text-sage-card")}>{expenseGroupLabels[x.g]}</span><span className="font-mono text-mono-md text-mint-text tabular-nums">%{pct(x.amount)}</span></div>
            ))}
          </div>
          <div className="flex flex-wrap gap-gutter-sm">
            <MintButton icon={Receipt} onClick={onAdd}>Yeni Harcama Ekle</MintButton>
            <RichButton icon={Sparkles} onClick={onAsk}>Oforge AI'ye sor</RichButton>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md lg:gap-gutter-lg items-start">
        <Card className="lg:col-span-8">
          <CardHeader title={`${monthName(mk, false)} Harcama Kalemleri`} aside={<span className="font-mono text-mono-sm text-ink-moss tabular-nums">{items.length} kayıt</span>} />
          {items.length ? (
            <div className="flex flex-col gap-gutter-sm">
              {items.map(e => (
                <div key={e.id} className="flex items-center justify-between gap-gutter-sm lg:gap-gutter-md p-gutter-sm lg:p-gutter-md rounded-tile bg-sage-card">
                  <div className="flex flex-col min-w-0">
                    <span className="font-title text-title-md text-ink-forest truncate">{e.title}</span>
                    <span className="font-body text-body-md text-ink-moss truncate">{expenseLabels[e.category]} · {formatDate(e.expenseDate, { day: "numeric", month: "long" })}{e.note ? ` · ${e.note}` : ""}</span>
                  </div>
                  <div className="flex items-center gap-gutter-xs shrink-0">
                    <span className="font-mono text-mono-md text-emerald-deep tabular-nums">{formatCurrency(e.amount)}</span>
                    <IconAction label="Harcamayı sil" icon={Trash2} onClick={() => onDelete(e.id)} />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon={Wallet} title="Bu ay henüz harcama yok" copy="Fidan, tohum, toprak veya alet alışverişini ekleyerek bütçeni takip etmeye başla." action={<MintButton small icon={Receipt} onClick={onAdd} className="!bg-emerald-deep !text-mint-text">İlk harcamayı ekle</MintButton>} />
          )}
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader title="Aylık Trend" />
          <div className="flex flex-col gap-gutter-sm">
            {trend.map((t, i) => (
              <div key={t.key} className={cn("p-gutter-md rounded-tile flex items-center justify-between gap-gutter-sm", i === 2 ? "bg-emerald-deep text-mint-text" : "bg-sage-card")}>
                <span className={cn("font-title text-title-md capitalize", i === 2 ? "text-mint-text" : "text-ink-forest")}>{monthName(t.key)}</span>
                <span className={cn("font-mono text-mono-md tabular-nums", i === 2 ? "text-mint-glow" : "text-ink-moss")}>{formatCurrency(t.amount)}</span>
              </div>
            ))}
          </div>
        </Card>
      </section>
    </>
  );
}

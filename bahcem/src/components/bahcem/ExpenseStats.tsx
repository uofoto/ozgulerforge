import { expenseLabels, formatCurrency, monthKey, monthName, shiftMonth } from "@/lib/garden";
import { formatUsd, type withUsd } from "@/lib/rates";
import { Card, CardHeader } from "./ui";

type Item = ReturnType<typeof withUsd>[number];
const sum = (l: Item[]) => l.reduce((a, e) => a + e.tl, 0);
const usdSum = (l: Item[]) => l.reduce((a, e) => a + e.usd, 0);

function Bar({ label, value, max, text }: { label: string; value: number; max: number; text: string }) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex justify-between gap-gutter-sm font-mono text-mono-sm text-ink-forest tabular-nums"><span className="capitalize">{label}</span><span className="text-right">{text}</span></div>
      <div className="h-2 rounded-full bg-sage-card overflow-hidden"><div className="h-full rounded-full bg-emerald-mid" style={{ width: `${max > 0 ? (value / max) * 100 : 0}%` }} /></div>
    </div>
  );
}

/** items: seçili dönem; all: tüm kayıtlar; end: grafiğin son ayı. */
export function ExpenseStats({ items, all, end }: { items: Item[]; all: Item[]; end: string }) {
  const total = sum(items);
  const monthCount = new Set(items.map(e => monthKey(e.expenseDate))).size;
  const top = [...items].sort((a, b) => b.tl - a.tl).slice(0, 5);
  const cats = Object.entries(expenseLabels).map(([k, label]) => ({ label, v: sum(items.filter(e => e.category === k)) })).filter(c => c.v > 0).sort((a, b) => b.v - a.v);
  const months = Array.from({ length: 12 }, (_, i) => shiftMonth(end, i - 11)).map(key => {
    const l = all.filter(e => monthKey(e.expenseDate) === key);
    return { key, tl: sum(l), usd: usdSum(l) };
  });
  const max = Math.max(...months.map(m => m.tl));
  const cards = [
    ["Aylık ortalama", formatCurrency(monthCount ? total / monthCount : 0), formatUsd(monthCount ? usdSum(items) / monthCount : 0)],
    ["Kayıt başına ortalama", formatCurrency(items.length ? total / items.length : 0), formatUsd(items.length ? usdSum(items) / items.length : 0)],
    ["En büyük harcama", top[0] ? formatCurrency(top[0].tl) : "-", top[0]?.title ?? ""],
  ];
  return (
    <>
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
        {cards.map(([t, v, s]) => (
          <Card key={t}><span className="font-label text-label-md text-ink-moss">{t}</span><span className="font-headline text-headline-sm text-emerald-deep tabular-nums">{v}</span><span className="font-body text-body-md text-ink-moss truncate">{s}</span></Card>
        ))}
      </section>
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-md items-start">
        <Card>
          <CardHeader title="Son 12 Ay" />
          {months.map(m => <Bar key={m.key} label={monthName(m.key)} value={m.tl} max={max} text={`${formatCurrency(m.tl)} · ${formatUsd(m.usd)}`} />)}
        </Card>
        <Card>
          <CardHeader title="Kategoriler" />
          {cats.map(c => <Bar key={c.label} label={c.label} value={c.v} max={total} text={`${formatCurrency(c.v)} · %${Math.round((c.v / total) * 100)}`} />)}
        </Card>
        <Card>
          <CardHeader title="En Büyük 5 Harcama" />
          {top.map(e => <Bar key={e.id} label={e.title} value={e.tl} max={top[0].tl} text={formatCurrency(e.tl)} />)}
        </Card>
      </section>
    </>
  );
}

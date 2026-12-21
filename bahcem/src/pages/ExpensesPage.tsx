import { useState } from "react";
import { ExpenseStats } from "@/components/bahcem/ExpenseStats";
import { formatRate, formatUsd, withUsd } from "@/lib/rates";
import { Receipt, Trash2, Wallet } from "lucide-react";
import { expenseGroupLabels, expenseGroupOf, expenseLabels, formatCurrency, formatDate, monthKey, monthName, shiftMonth, todayIso, type ExpenseGroup } from "@/lib/garden";
import type { Store } from "@/lib/store";
import { Card, CardHeader, EmptyState, Hero, IconAction, MintButton, Pill, RichButton } from "@/components/bahcem/ui";
import { cn } from "@/lib/utils";

const groupTone: Record<ExpenseGroup, string> = { toprak: "bg-mint-glow", fidan: "bg-sage-card", ekipman: "bg-emerald-mid" };

export default function ExpensesPage({ store, onAdd, onDelete, onAsk }: { store: Store; onAdd: () => void; onDelete: (id: number) => void; onAsk: () => void }) {
  const [withoutLand, setWithoutLand] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [selected, setSelected] = useState<string | null>(null);

  const all = withUsd(store.expenses).filter(e => !withoutLand || !/bahçe alımı/i.test(e.title));
  const months = Array.from(new Set(all.map(e => monthKey(e.expenseDate)))).sort().reverse();
  const now = monthKey(todayIso());
  const period = selected ?? (months.includes(now) ? now : months[0] ?? now);
  const isAll = period === "all";
  const inPeriod = (key: string) => all.filter(e => key === "all" || monthKey(e.expenseDate) === key);
  const totals = (l: typeof all) => ({ tl: l.reduce((a, e) => a + e.tl, 0), usd: l.reduce((a, e) => a + e.usd, 0) });
  const items = inPeriod(period).sort((a, b) => b.expenseDate.localeCompare(a.expenseDate));
  const { tl: total, usd: totalUsd } = totals(items);
  const grand = totals(all);
  const prev = isAll ? 0 : totals(inPeriod(shiftMonth(period, -1))).tl;
  const change = prev > 0 ? Math.round(((total - prev) / prev) * 100) : null;
  const years = Array.from(new Set(months.map(m => m.slice(0, 4))));
  const estimated = all.filter(e => e.estimated).length;
  const periodName = isAll ? "Tüm zamanlar" : monthName(period);
  const found = items.filter(e => (!category || e.category === category) && `${e.title} ${e.note ?? ""}`.toLocaleLowerCase("tr").includes(query.toLocaleLowerCase("tr")));
  const control = "min-h-10 px-gutter-md rounded-full bg-sage-surface border border-sage-border text-ink-forest font-body text-body-md";

  const groups = (Object.keys(expenseGroupLabels) as ExpenseGroup[]).map(g => ({ g, amount: items.filter(e => expenseGroupOf[e.category] === g).reduce((a, e) => a + e.tl, 0) }));
  const pct = (v: number) => (total > 0 ? Math.round((v / total) * 100) : 0);

  return (
    <>
      <section className="rounded-card bg-emerald-deep text-mint-text p-gutter-lg lg:p-gutter-xl grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg lg:gap-gutter-xl items-center">
        <div className="lg:col-span-7 flex flex-col gap-gutter-md">
          <span className="font-mono text-mono-sm text-mint-glow uppercase tracking-widest tabular-nums">{periodName} · {items.length} Harcama Kalemi</span>
          <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-mint-text text-balance">{isAll ? "Toplam" : monthName(period)} bahçe <em className="italic text-mint-glow font-medium">bütçesi</em></h1>
          <div className="flex flex-wrap items-baseline gap-gutter-md">
            <span className="font-headline text-headline-lg text-mint-glow tabular-nums">{formatCurrency(total)}</span>
            <span className="font-headline text-headline-sm text-mint-text tabular-nums">{formatUsd(totalUsd)}</span>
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
          </div>
        </div>
      </section>

      <ExpenseStats items={items} all={all} end={isAll ? months[0] ?? now : period} />

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md lg:gap-gutter-lg items-start">
        <Card className="lg:col-span-8">
          <CardHeader title={`${periodName} Harcamaları`} aside={<span className="font-mono text-mono-sm text-ink-moss tabular-nums">{found.length} kayıt · {formatCurrency(totals(found).tl)}</span>} />
          <div className="flex flex-wrap gap-gutter-sm">
            <input type="search" aria-label="Harcama ara" placeholder="Ara: su deposu, nakliye…" className={cn(control, "flex-1 min-w-48")} value={query} onChange={e => setQuery(e.target.value)} />
            <select aria-label="Kategori filtresi" className={control} value={category} onChange={e => setCategory(e.target.value)}>
              <option value="">Tüm kategoriler</option>
              {Object.entries(expenseLabels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <label className="inline-flex items-center gap-gutter-xs font-body text-body-md text-ink-moss"><input type="checkbox" checked={withoutLand} onChange={e => setWithoutLand(e.target.checked)} />Bahçe alımını hariç tut</label>
          </div>
          {items.length && !found.length ? <p className="font-body text-body-md text-ink-moss">Aramaya uyan kayıt yok.</p> : null}
          {items.length ? (
            <div className="flex flex-col gap-gutter-sm">
              {found.map(e => (
                <div key={e.id} className="flex items-center justify-between gap-gutter-sm lg:gap-gutter-md p-gutter-sm lg:p-gutter-md rounded-tile bg-sage-card">
                  <div className="flex flex-col min-w-0">
                    <span className="font-title text-title-md text-ink-forest truncate">{e.title}</span>
                    <span className="font-body text-body-md text-ink-moss truncate">{expenseLabels[e.category]} · {formatDate(e.expenseDate, { day: "numeric", month: "long" })}{e.note ? ` · ${e.note}` : ""}</span>
                  </div>
                  <div className="flex items-center gap-gutter-xs shrink-0">
                    <div className="flex flex-col items-end">
                      <span className="font-mono text-mono-md text-emerald-deep tabular-nums">{formatCurrency(e.amount)}</span>
                      {e.rate ? <span className="font-mono text-mono-sm text-ink-moss tabular-nums text-right">{e.estimated ? "≈ " : ""}{formatUsd(e.usd)}<br />kur {formatRate(e.rate)}</span> : null}
                    </div>
                    <IconAction label="Harcamayı sil" icon={Trash2} onClick={() => onDelete(e.id)} />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon={Wallet} title="Bu ay henüz harcama yok" copy="Fidan, tohum, toprak veya alet alışverişini ekleyerek bütçeni takip etmeye başla." action={<MintButton small icon={Receipt} onClick={onAdd} className="!bg-emerald-deep !text-mint-text">İlk harcamayı ekle</MintButton>} />
          )}
        </Card>

        <div className="lg:col-span-4 flex flex-col gap-gutter-md">
          <Card>
            <CardHeader title="Toplam İstatistik" />
            <div className="flex flex-col gap-gutter-sm">
              {["all", ...years].map(y => {
                const t = y === "all" ? grand : totals(all.filter(e => e.expenseDate.startsWith(y)));
                return (
                  <div key={y} className="p-gutter-sm rounded-tile bg-sage-card flex items-center justify-between gap-gutter-sm">
                    <span className="font-title text-title-md text-ink-forest">{y === "all" ? "Genel toplam" : y}</span>
                    <span className="font-mono text-mono-md text-emerald-deep tabular-nums text-right">{formatCurrency(t.tl)}<br />{formatUsd(t.usd)}</span>
                  </div>
                );
              })}
              {grand.usd > 0 && <p className="font-body text-body-md text-ink-moss">Ortalama kur: {formatRate(grand.tl / grand.usd)} ₺</p>}
              {estimated > 0 && <p className="font-body text-body-md text-ink-moss">≈ işaretli {estimated} kayıtta kur yazılmamış; en yakın tarihli kurla tahmin edildi.</p>}
            </div>
          </Card>
          <Card>
            <CardHeader title="Aylar" />
            <div className="flex flex-col gap-gutter-sm max-h-96 overflow-y-auto">
              {["all", ...months].map(m => {
                const t = totals(inPeriod(m)), on = m === period;
                return (
                  <button key={m} type="button" aria-pressed={on} onClick={() => setSelected(m)} className={cn("p-gutter-sm rounded-tile flex items-center justify-between gap-gutter-sm text-left shrink-0", on ? "bg-emerald-deep text-mint-text" : "bg-sage-card text-ink-forest")}>
                    <span className="font-title text-title-md capitalize">{m === "all" ? "Tümü" : monthName(m)}</span>
                    <span className="font-mono text-mono-sm tabular-nums text-right">{formatCurrency(t.tl)}<br />{formatUsd(t.usd)}</span>
                  </button>
                );
              })}
            </div>
          </Card>
        </div>
      </section>
    </>
  );
}

import type { Expense } from "./store";

/** Kaydın kendi dolar kuru: rate alanı, yoksa nottaki "Dolar kuru: X". */
export function ownRate(e: Expense): number | null {
  const r = e.rate ?? Number(e.note?.match(/Dolar kuru: ([\d.]+)/)?.[1]);
  return Number.isFinite(r) && r > 0 ? r : null;
}

/** Kuru olmayan kayıtlar için tarihçe en yakın bilinen kur tahmini olarak kullanılır. */
export function withUsd(expenses: Expense[]) {
  const known = expenses.flatMap(e => { const r = ownRate(e); return r ? [{ t: Date.parse(e.expenseDate), r }] : []; });
  return expenses.map(e => {
    const own = ownRate(e), t = Date.parse(e.expenseDate);
    const rate = own ?? (known.length ? known.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a)).r : null);
    return { ...e, tl: Number(e.amount), rate, usd: rate ? Number(e.amount) / rate : 0, estimated: !own };
  });
}

export const formatUsd = (n: number) => new Intl.NumberFormat("tr-TR", { style: "currency", currency: "USD" }).format(n);
export const formatRate = (n: number) => n.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 4 });

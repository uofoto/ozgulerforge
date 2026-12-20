import { getGardenDateString } from "@shared/garden-date";

export type ExpenseCategory = "fidan" | "tohum" | "toprak" | "sulama" | "alet" | "ilaclama" | "diger";
export type TaskKind = "sulama" | "gubreleme" | "budama" | "ilaclama" | "ekim" | "hasat" | "diger";

export const expenseLabels: Record<ExpenseCategory, string> = {
  fidan: "Fidan", tohum: "Tohum", toprak: "Toprak & gübre", sulama: "Sulama", alet: "Bahçe aleti", ilaclama: "İlaçlama", diger: "Diğer",
};
export const taskLabels: Record<TaskKind, string> = {
  sulama: "Sulama", gubreleme: "Gübreleme", budama: "Budama", ilaclama: "İlaçlama", ekim: "Ekim", hasat: "Hasat", diger: "Genel bakım",
};

export function todayIso() {
  return getGardenDateString();
}

export function formatDate(value: string, options: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric" }) {
  const date = new Date(`${value}T12:00:00`);
  return new Intl.DateTimeFormat("tr-TR", options).format(date);
}

export function formatCurrency(value: number | string) {
  const amount = typeof value === "string" ? Number(value) : value;
  return new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 2 }).format(Number.isFinite(amount) ? amount : 0);
}

export function monthTitle(year: number, month: number) {
  return new Intl.DateTimeFormat("tr-TR", { month: "long", year: "numeric" }).format(new Date(year, month, 1));
}

export function greetingName(value?: string | null) {
  return value?.trim().split(/\s+/)[0] || "bahçıvan";
}

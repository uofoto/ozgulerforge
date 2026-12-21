export type ExpenseCategory = "fidan" | "tohum" | "toprak" | "sulama" | "alet" | "ilaclama" | "diger";
export type TaskKind = "sulama" | "gubreleme" | "budama" | "ilaclama" | "ekim" | "hasat" | "diger";
export const expenseLabels: Record<ExpenseCategory,string> = { fidan:"Fidan", tohum:"Tohum", toprak:"Toprak & gübre", sulama:"Sulama", alet:"Bahçe aleti", ilaclama:"İlaçlama", diger:"Diğer" };
export const taskLabels: Record<TaskKind,string> = { sulama:"Sulama", gubreleme:"Gübreleme", budama:"Budama", ilaclama:"İlaçlama", ekim:"Ekim", hasat:"Hasat", diger:"Genel bakım" };
export function todayIso(){ const d=new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; }
export function formatDate(value:string, options:Intl.DateTimeFormatOptions={day:"numeric",month:"long",year:"numeric"}){ return new Intl.DateTimeFormat("tr-TR",options).format(new Date(`${value}T12:00:00`)); }
export function formatCurrency(value:number|string){ const n=typeof value==="string"?Number(value):value; return new Intl.NumberFormat("tr-TR",{style:"currency",currency:"TRY",maximumFractionDigits:2}).format(Number.isFinite(n)?n:0); }
export function monthTitle(year:number,month:number){return new Intl.DateTimeFormat("tr-TR",{month:"long",year:"numeric"}).format(new Date(year,month,1));}
export function greetingName(value?:string|null){return value?.trim().split(/\s+/)[0]||"bahçıvan";}

/* ---- Bahçem tasarım sürümü yardımcıları ---- */
export type PlantGroup = "meyve" | "aromatik" | "teras" | "diger";
export type PhotoStatus = "saglikli" | "surgun" | "bakim";
export type ExpenseGroup = "toprak" | "fidan" | "ekipman";

export const plantGroupLabels: Record<PlantGroup, string> = { meyve: "Meyve Fidanları", aromatik: "Tıbbi & Aromatik", teras: "Teras Saksıları", diger: "Diğer" };
export const photoStatusLabels: Record<PhotoStatus, string> = { saglikli: "Sağlıklı", surgun: "Yeni Sürgün", bakim: "Bakım Gerekli" };
export const expenseGroupOf: Record<ExpenseCategory, ExpenseGroup> = { toprak: "toprak", fidan: "fidan", tohum: "fidan", sulama: "ekipman", alet: "ekipman", ilaclama: "ekipman", diger: "ekipman" };
export const expenseGroupLabels: Record<ExpenseGroup, string> = { toprak: "Toprak & Gübre", fidan: "Fidan & Tohum", ekipman: "İlaç & Ekipman" };

export function monthKey(iso: string) { return iso.slice(0, 7); }
export function shiftMonth(key: string, delta: number) {
  const [y, m] = key.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
export function monthName(key: string, withYear = true) {
  const [y, m] = key.split("-").map(Number);
  return new Intl.DateTimeFormat("tr-TR", withYear ? { month: "long", year: "numeric" } : { month: "long" }).format(new Date(y, m - 1, 1));
}
/** İki tarih arasında 1'den başlayan hafta numarası (ilk çekim = 1. hafta). */
export function weekNumber(fromIso: string, toIso: string) {
  const a = new Date(`${fromIso}T12:00:00`).getTime();
  const b = new Date(`${toIso}T12:00:00`).getTime();
  return Math.max(0, Math.floor((b - a) / 86400000 / 7)) + 1;
}
export function shortDate(iso: string) { return formatDate(iso, { day: "numeric", month: "long" }); }

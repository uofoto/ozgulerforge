export type ExpenseCategory = "fidan" | "tohum" | "toprak" | "sulama" | "alet" | "ilaclama" | "diger";
export type TaskKind = "sulama" | "gubreleme" | "budama" | "ilaclama" | "ekim" | "hasat" | "diger";
export const expenseLabels: Record<ExpenseCategory,string> = { fidan:"Fidan", tohum:"Tohum", toprak:"Toprak & gübre", sulama:"Sulama", alet:"Bahçe aleti", ilaclama:"İlaçlama", diger:"Diğer" };
export const taskLabels: Record<TaskKind,string> = { sulama:"Sulama", gubreleme:"Gübreleme", budama:"Budama", ilaclama:"İlaçlama", ekim:"Ekim", hasat:"Hasat", diger:"Genel bakım" };
export function todayIso(){ const d=new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; }
export function formatDate(value:string, options:Intl.DateTimeFormatOptions={day:"numeric",month:"long",year:"numeric"}){ return new Intl.DateTimeFormat("tr-TR",options).format(new Date(`${value}T12:00:00`)); }
export function formatCurrency(value:number|string){ const n=typeof value==="string"?Number(value):value; return new Intl.NumberFormat("tr-TR",{style:"currency",currency:"TRY",maximumFractionDigits:2}).format(Number.isFinite(n)?n:0); }
export function monthTitle(year:number,month:number){return new Intl.DateTimeFormat("tr-TR",{month:"long",year:"numeric"}).format(new Date(year,month,1));}
export function greetingName(value?:string|null){return value?.trim().split(/\s+/)[0]||"bahçıvan";}

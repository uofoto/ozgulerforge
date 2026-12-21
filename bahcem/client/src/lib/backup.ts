import type { Store } from "./store";

export const BACKUP_APP = "bahcem";
export const BACKUP_VERSION = 1;

export type BackupFile = { app: typeof BACKUP_APP; version: number; exportedAt: string; data: Store };

export function buildBackup(store: Store): string {
  const file: BackupFile = { app: BACKUP_APP, version: BACKUP_VERSION, exportedAt: new Date().toISOString(), data: store };
  return JSON.stringify(file, null, 2);
}

export function backupFileName(d = new Date()) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `bahcem-yedek-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.json`;
}

export function downloadBackup(store: Store) {
  const blob = new Blob([buildBackup(store)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = backupFileName();
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === "string" ? v : "");
const optStr = (v: unknown) => (typeof v === "string" && v ? v : null);
const date = (v: unknown, fallback: string) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : fallback);

/** Yedek dosyasını doğrular ve temizlenmiş bir Store döndürür. Hata durumunda Error fırlatır. */
export function parseBackup(text: string): Store {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { throw new Error("Dosya geçerli bir JSON değil."); }
  if (!isObj(raw) || raw.app !== BACKUP_APP || !isObj(raw.data)) throw new Error("Bu dosya bir Bahçem yedeği değil.");
  if (typeof raw.version === "number" && raw.version > BACKUP_VERSION) throw new Error("Yedek daha yeni bir sürümden; uygulamayı güncelleyin.");
  const d = raw.data;
  const list = (k: string) => (Array.isArray(d[k]) ? (d[k] as unknown[]).filter(isObj) : []);
  const today = new Date().toISOString().slice(0, 10);
  let seq = Date.now();
  const id = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : ++seq);

  return {
    expenses: list("expenses").map(e => ({ id: id(e.id), title: str(e.title) || "Harcama", category: (str(e.category) || "diger") as never, amount: String(Number(e.amount) || 0), expenseDate: date(e.expenseDate, today), note: optStr(e.note), rate: Number(e.rate) > 0 ? Number(e.rate) : null })),
    entries: list("entries").map(e => ({ id: id(e.id), title: str(e.title) || "Not", plantName: optStr(e.plantName), entryDate: date(e.entryDate, today), note: str(e.note) })),
    tasks: list("tasks").map(t => ({ id: id(t.id), title: str(t.title) || "Görev", kind: (str(t.kind) || "diger") as never, dueDate: date(t.dueDate, today), note: optStr(t.note), completed: t.completed === true })),
    photos: list("photos").filter(p => typeof p.url === "string" && (p.url as string).startsWith("data:image/")).map(p => ({
      id: id(p.id), url: p.url as string, photoDate: date(p.photoDate, today), plantName: optStr(p.plantName), caption: optStr(p.caption),
      group: p.group as never, area: optStr(p.area), heightCm: typeof p.heightCm === "number" ? p.heightCm : null, status: (p.status as never) ?? null, note: optStr(p.note),
    })),
  };
}

export function mergeStores(current: Store, incoming: Store): Store {
  const merge = <T extends { id: number }>(a: T[], b: T[]) => { const ids = new Set(a.map(x => x.id)); return [...a, ...b.filter(x => !ids.has(x.id))]; };
  return { expenses: merge(current.expenses, incoming.expenses), entries: merge(current.entries, incoming.entries), tasks: merge(current.tasks, incoming.tasks), photos: merge(current.photos, incoming.photos) };
}

export const countItems = (s: Store) => ({ expenses: s.expenses.length, entries: s.entries.length, tasks: s.tasks.length, photos: s.photos.length });

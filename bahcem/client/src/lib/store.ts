import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import type { ExpenseCategory, PhotoStatus, PlantGroup, TaskKind } from "./garden";

export type Expense = { id: number; title: string; category: ExpenseCategory; amount: string; expenseDate: string; note: string | null; rate?: number | null };
export type Entry = { id: number; title: string; plantName: string | null; entryDate: string; note: string };
export type Task = { id: number; title: string; kind: TaskKind; dueDate: string; note: string | null; completed: boolean };
export type Photo = {
  id: number; url: string; photoDate: string; plantName: string | null; caption: string | null;
  group?: PlantGroup; area?: string | null; heightCm?: number | null; status?: PhotoStatus | null; note?: string | null;
};
export type Store = { expenses: Expense[]; entries: Entry[]; tasks: Task[]; photos: Photo[] };
export type Kind = "expense" | "entry" | "task" | "photo";

const KEY = "bahcem-local-data-v1";
const empty: Store = { expenses: [], entries: [], tasks: [], photos: [] };
const bucket = { expense: "expenses", entry: "entries", task: "tasks", photo: "photos" } as const;

function read(): Store {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "null");
    return v ? { ...empty, ...v } : empty;
  } catch { return empty; }
}

export function useGardenStore() {
  const [store, setStore] = useState<Store>(read);
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(store)); }
    catch { toast.error("Depolama alanı doldu. Fotoğraf sayısını azalt veya eski kayıtları sil."); }
  }, [store]);

  const add = useCallback(<K extends Kind>(kind: K, item: Omit<Store[typeof bucket[K]][number], "id">) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setStore(s => ({ ...s, [bucket[kind]]: [{ ...item, id }, ...(s[bucket[kind]] as unknown[])] }));
  }, []);
  const remove = useCallback((kind: Kind, id: number) => {
    setStore(s => ({ ...s, [bucket[kind]]: (s[bucket[kind]] as { id: number }[]).filter(x => x.id !== id) }));
  }, []);
  const toggleTask = useCallback((id: number) => {
    setStore(s => ({ ...s, tasks: s.tasks.map(t => (t.id === id ? { ...t, completed: !t.completed } : t)) }));
  }, []);
  const replaceAll = useCallback((next: Store) => setStore(next), []);
  return { store, add, remove, toggleTask, replaceAll };
}

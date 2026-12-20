import { and, desc, eq } from "drizzle-orm";
import { gardenEntries, gardenExpenses, gardenPhotos, gardenTasks } from "../drizzle/schema";
import { getDb } from "./db";

async function database() {
  const db = await getDb();
  if (!db) throw new Error("Database is unavailable");
  return db;
}

export async function listExpenses(userId: number) {
  const db = await database();
  return db.select().from(gardenExpenses).where(eq(gardenExpenses.userId, userId)).orderBy(desc(gardenExpenses.expenseDate), desc(gardenExpenses.id));
}

export async function addExpense(userId: number, value: { title: string; category: "fidan" | "tohum" | "toprak" | "sulama" | "alet" | "ilaclama" | "diger"; amount: string; expenseDate: string; note?: string }) {
  const db = await database();
  await db.insert(gardenExpenses).values({ userId, ...value, note: value.note || null });
}

export async function removeExpense(userId: number, id: number) {
  const db = await database();
  await db.delete(gardenExpenses).where(and(eq(gardenExpenses.id, id), eq(gardenExpenses.userId, userId)));
}

export async function listEntries(userId: number) {
  const db = await database();
  return db.select().from(gardenEntries).where(eq(gardenEntries.userId, userId)).orderBy(desc(gardenEntries.entryDate), desc(gardenEntries.id));
}

export async function addEntry(userId: number, value: { title: string; plantName?: string; entryDate: string; note: string }) {
  const db = await database();
  await db.insert(gardenEntries).values({ userId, ...value, plantName: value.plantName || null });
}

export async function removeEntry(userId: number, id: number) {
  const db = await database();
  await db.delete(gardenEntries).where(and(eq(gardenEntries.id, id), eq(gardenEntries.userId, userId)));
}

export async function listTasks(userId: number) {
  const db = await database();
  return db.select().from(gardenTasks).where(eq(gardenTasks.userId, userId)).orderBy(gardenTasks.dueDate, desc(gardenTasks.id));
}

export async function addTask(userId: number, value: { title: string; kind: "sulama" | "gubreleme" | "budama" | "ilaclama" | "ekim" | "hasat" | "diger"; dueDate: string; note?: string }) {
  const db = await database();
  await db.insert(gardenTasks).values({ userId, ...value, note: value.note || null });
}

export async function setTaskCompleted(userId: number, id: number, completed: boolean) {
  const db = await database();
  await db.update(gardenTasks).set({ completed, completedAt: completed ? new Date() : null }).where(and(eq(gardenTasks.id, id), eq(gardenTasks.userId, userId)));
}

export async function removeTask(userId: number, id: number) {
  const db = await database();
  await db.delete(gardenTasks).where(and(eq(gardenTasks.id, id), eq(gardenTasks.userId, userId)));
}

export async function listPhotos(userId: number) {
  const db = await database();
  return db.select().from(gardenPhotos).where(and(eq(gardenPhotos.userId, userId), eq(gardenPhotos.isArchived, false))).orderBy(desc(gardenPhotos.photoDate), desc(gardenPhotos.id));
}

export async function addPhoto(userId: number, value: { storageKey: string; caption?: string; plantName?: string; photoDate: string }) {
  const db = await database();
  await db.insert(gardenPhotos).values({ userId, ...value, caption: value.caption || null, plantName: value.plantName || null });
}

export async function archivePhoto(userId: number, id: number) {
  const db = await database();
  await db.update(gardenPhotos).set({ isArchived: true }).where(and(eq(gardenPhotos.id, id), eq(gardenPhotos.userId, userId)));
}

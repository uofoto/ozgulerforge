import { z } from "zod";
import { getGardenDateString, isValidGardenDate } from "@shared/garden-date";
import { archivePhoto, addEntry, addExpense, addTask, listEntries, listExpenses, listPhotos, listTasks, removeEntry, removeExpense, removeTask, setTaskCompleted } from "./gardenDb";
import { storageGetSignedUrl } from "./storage";
import { protectedProcedure, router } from "./_core/trpc";

const dateValue = z.string().refine(isValidGardenDate, "Geçerli bir tarih seçin.");
const expenseCategory = z.enum(["fidan", "tohum", "toprak", "sulama", "alet", "ilaclama", "diger"]);
const taskKind = z.enum(["sulama", "gubreleme", "budama", "ilaclama", "ekim", "hasat", "diger"]);
const text = (max: number) => z.string().trim().max(max);

export const gardenRouter = router({
  overview: protectedProcedure.query(async ({ ctx }) => {
    const userId = ctx.user.id;
    const [expenses, entries, tasks, photos] = await Promise.all([
      listExpenses(userId), listEntries(userId), listTasks(userId), listPhotos(userId),
    ]);
    const today = getGardenDateString();
    const month = today.slice(0, 7);
    const upcoming = tasks.filter(task => !task.completed && task.dueDate >= today).slice(0, 4);
    const overdueCount = tasks.filter(task => !task.completed && task.dueDate < today).length;
    const spentThisMonth = expenses.reduce((sum, item) => item.expenseDate.startsWith(month) ? sum + Number(item.amount) : sum, 0);
    return {
      spentThisMonth,
      openTaskCount: tasks.filter(task => !task.completed).length,
      overdueCount,
      entryCount: entries.length,
      photoCount: photos.length,
      upcoming,
      recentEntries: entries.slice(0, 3),
      recentExpenses: expenses.slice(0, 4),
    };
  }),
  expenses: protectedProcedure.query(({ ctx }) => listExpenses(ctx.user.id)),
  addExpense: protectedProcedure.input(z.object({
    title: text(140).min(1), category: expenseCategory,
    amount: z.number().finite().positive().max(99_999_999), expenseDate: dateValue, note: text(1500).optional(),
  })).mutation(async ({ ctx, input }) => {
    await addExpense(ctx.user.id, { ...input, amount: input.amount.toFixed(2) });
    return { success: true };
  }),
  removeExpense: protectedProcedure.input(z.object({ id: z.number().int().positive() })).mutation(async ({ ctx, input }) => {
    await removeExpense(ctx.user.id, input.id);
    return { success: true };
  }),
  entries: protectedProcedure.query(({ ctx }) => listEntries(ctx.user.id)),
  addEntry: protectedProcedure.input(z.object({
    title: text(140).min(1), plantName: text(100).optional(), entryDate: dateValue, note: text(8000).min(1),
  })).mutation(async ({ ctx, input }) => {
    await addEntry(ctx.user.id, input);
    return { success: true };
  }),
  removeEntry: protectedProcedure.input(z.object({ id: z.number().int().positive() })).mutation(async ({ ctx, input }) => {
    await removeEntry(ctx.user.id, input.id);
    return { success: true };
  }),
  tasks: protectedProcedure.query(({ ctx }) => listTasks(ctx.user.id)),
  addTask: protectedProcedure.input(z.object({
    title: text(140).min(1), kind: taskKind, dueDate: dateValue, note: text(1500).optional(),
  })).mutation(async ({ ctx, input }) => {
    await addTask(ctx.user.id, input);
    return { success: true };
  }),
  setTaskCompleted: protectedProcedure.input(z.object({ id: z.number().int().positive(), completed: z.boolean() })).mutation(async ({ ctx, input }) => {
    await setTaskCompleted(ctx.user.id, input.id, input.completed);
    return { success: true };
  }),
  removeTask: protectedProcedure.input(z.object({ id: z.number().int().positive() })).mutation(async ({ ctx, input }) => {
    await removeTask(ctx.user.id, input.id);
    return { success: true };
  }),
  photos: protectedProcedure.query(async ({ ctx }) => {
    const photos = await listPhotos(ctx.user.id);
    return Promise.all(photos.map(async photo => ({
      id: photo.id,
      caption: photo.caption,
      plantName: photo.plantName,
      photoDate: photo.photoDate,
      url: await storageGetSignedUrl(photo.storageKey, 300),
    })));
  }),
  archivePhoto: protectedProcedure.input(z.object({ id: z.number().int().positive() })).mutation(async ({ ctx, input }) => {
    await archivePhoto(ctx.user.id, input.id);
    return { success: true };
  }),
});

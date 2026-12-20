import { afterAll, describe, expect, it } from "vitest";
import { getUserByOpenId, upsertUser } from "./db";
import { addExpense, addTask, listExpenses, listTasks, setTaskCompleted } from "./gardenDb";

const suffix = crypto.randomUUID();

async function userId(label: string) {
  const openId = `garden-test-${label}-${suffix}`;
  await upsertUser({ openId, name: label });
  const user = await getUserByOpenId(openId);
  if (!user) throw new Error("Isolated test user was not created");
  return user.id;
}

describe("Bahçem kullanıcıya özel kayıtları", () => {
  it("harcamaları kullanıcıya göre ayırır ve bakım işinin tamamlanmasını saklar", async () => {
    const owner = await userId("owner");
    const other = await userId("other");
    await addExpense(owner, { title: "Domates fidesi", category: "fidan", amount: "35.50", expenseDate: "2026-12-18" });
    await addExpense(other, { title: "Başka bahçe harcaması", category: "diger", amount: "10.00", expenseDate: "2026-12-18" });

    const ownerExpenses = await listExpenses(owner);
    const otherExpenses = await listExpenses(other);
    expect(ownerExpenses.map(row => row.title)).toContain("Domates fidesi");
    expect(ownerExpenses.map(row => row.title)).not.toContain("Başka bahçe harcaması");
    expect(otherExpenses.map(row => row.title)).toContain("Başka bahçe harcaması");

    await addTask(owner, { title: "Fidanları sula", kind: "sulama", dueDate: "2026-12-21" });
    let ownerTasks = await listTasks(owner);
    const task = ownerTasks.find(row => row.title === "Fidanları sula");
    expect(task?.completed).toBe(false);
    if (!task) throw new Error("Expected test task to exist");
    await setTaskCompleted(owner, task.id, true);
    ownerTasks = await listTasks(owner);
    expect(ownerTasks.find(row => row.id === task.id)?.completed).toBe(true);
    expect((await listTasks(other)).some(row => row.title === "Fidanları sula")).toBe(false);
  });
});

import { boolean, decimal, index, int, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

/** Manus OAuth users table backing authenticated, per-user garden data. */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  teamRole: varchar("teamRole", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

export const gardenExpenses = mysqlTable("garden_expenses", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().references(() => users.id, { onDelete: "cascade" }),
  title: varchar("title", { length: 140 }).notNull(),
  category: mysqlEnum("category", ["fidan", "tohum", "toprak", "sulama", "alet", "ilaclama", "diger"]).default("diger").notNull(),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  expenseDate: varchar("expenseDate", { length: 10 }).notNull(),
  note: text("note"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => ({ ownerDate: index("garden_expenses_owner_date_idx").on(table.userId, table.expenseDate) }));

export const gardenEntries = mysqlTable("garden_entries", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().references(() => users.id, { onDelete: "cascade" }),
  title: varchar("title", { length: 140 }).notNull(),
  plantName: varchar("plantName", { length: 100 }),
  entryDate: varchar("entryDate", { length: 10 }).notNull(),
  note: text("note").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => ({ ownerDate: index("garden_entries_owner_date_idx").on(table.userId, table.entryDate) }));

export const gardenTasks = mysqlTable("garden_tasks", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().references(() => users.id, { onDelete: "cascade" }),
  title: varchar("title", { length: 140 }).notNull(),
  kind: mysqlEnum("kind", ["sulama", "gubreleme", "budama", "ilaclama", "ekim", "hasat", "diger"]).default("diger").notNull(),
  dueDate: varchar("dueDate", { length: 10 }).notNull(),
  note: text("note"),
  completed: boolean("completed").default(false).notNull(),
  completedAt: timestamp("completedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => ({ ownerDate: index("garden_tasks_owner_date_idx").on(table.userId, table.dueDate) }));

export const gardenPhotos = mysqlTable("garden_photos", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().references(() => users.id, { onDelete: "cascade" }),
  storageKey: varchar("storageKey", { length: 512 }).notNull(),
  caption: varchar("caption", { length: 180 }),
  plantName: varchar("plantName", { length: 100 }),
  photoDate: varchar("photoDate", { length: 10 }).notNull(),
  isArchived: boolean("isArchived").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => ({ ownerDate: index("garden_photos_owner_date_idx").on(table.userId, table.photoDate) }));

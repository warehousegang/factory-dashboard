import { integer, numeric, pgTable, serial, text, timestamp, unique } from "drizzle-orm/pg-core";

export const runs = pgTable("runs", {
  id: serial("id").primaryKey(),
  ticket: text("ticket").notNull(),
  prNumber: integer("pr_number"),
  status: text("status").notNull(),
  turns: integer("turns").notNull(),
  minutes: integer("minutes").notNull(),
  costUsd: numeric("cost_usd", { precision: 10, scale: 4 }).notNull(),
  model: text("model").notNull(),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
}, (t) => [unique("runs_ticket_started_at_unique").on(t.ticket, t.startedAt)]);

export type Run = typeof runs.$inferSelect;
export type NewRun = typeof runs.$inferInsert;

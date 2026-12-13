import { boolean, integer, numeric, pgTable, serial, text, timestamp, unique } from "drizzle-orm/pg-core";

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
  // PR outcome from GitHub, filled by scripts/github-outcomes.ts during Ingest (FAC-10).
  merged: boolean("merged"),
  mergedAt: timestamp("merged_at", { withTimezone: true }),
  reviewConclusion: text("review_conclusion"),
  autofixRounds: integer("autofix_rounds").default(0),
  linesChanged: integer("lines_changed"),
}, (t) => [unique("runs_ticket_started_at_unique").on(t.ticket, t.startedAt)]);

// The PR outcome columns (FAC-10) are optional on Run: Ingest fills them later, and runs built
// before FAC-10 (app code, fixtures) don't carry them.
type RunRow = typeof runs.$inferSelect;
type Outcome = "merged" | "mergedAt" | "reviewConclusion" | "autofixRounds" | "linesChanged";
export type Run = Omit<RunRow, Outcome> & Partial<Pick<RunRow, Outcome>>;
export type NewRun = typeof runs.$inferInsert;

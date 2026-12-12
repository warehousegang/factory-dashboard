import { desc, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { type NewRun, type Run, runs } from "@/db/schema";

export async function getLatestRun(db: Db): Promise<Run | null> {
  const [row] = await db.select().from(runs).orderBy(desc(runs.startedAt)).limit(1);
  return row ?? null;
}

export async function replaceRuns(db: Db, rows: NewRun[]): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.delete(runs);
    if (rows.length > 0) await tx.insert(runs).values(rows);
  });
}

// Inserts the run, or updates the existing row with the same (ticket, started_at). Never deletes.
export async function upsertRun(db: Db, row: NewRun): Promise<"inserted" | "updated"> {
  const { prNumber, status, turns, minutes, costUsd, model, finishedAt } = row;
  const [res] = await db
    .insert(runs)
    .values(row)
    .onConflictDoUpdate({ target: [runs.ticket, runs.startedAt], set: { prNumber, status, turns, minutes, costUsd, model, finishedAt } })
    .returning({ inserted: sql<boolean>`(xmax = 0)` });
  return res.inserted ? "inserted" : "updated";
}

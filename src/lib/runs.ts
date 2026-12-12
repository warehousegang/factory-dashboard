import { desc } from "drizzle-orm";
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

export const unusedDemo = () => { const x = 1; };

import { desc, gt } from "drizzle-orm";
import type { Db } from "@/db/client";
import { type Run, runs } from "@/db/schema";

const NIGHT_MS = 12 * 3_600_000;

export type Totals = { minutes: number; costUsd: number };

export function summarize(rows: Pick<Run, "minutes" | "costUsd">[]): Totals {
  const units = rows.reduce((s, r) => s + Math.round(Number(r.costUsd) * 10_000), 0);
  return { minutes: rows.reduce((s, r) => s + r.minutes, 0), costUsd: units / 10_000 };
}

// "Last night" = runs that started within 12h of the most recent run.
export async function getLastNight(db: Db): Promise<{ runs: Run[]; totals: Totals }> {
  const [latest] = await db.select().from(runs).orderBy(desc(runs.startedAt)).limit(1);
  if (!latest) return { runs: [], totals: summarize([]) };
  const rows = await db
    .select()
    .from(runs)
    .where(gt(runs.startedAt, new Date(latest.startedAt.getTime() - NIGHT_MS)))
    .orderBy(runs.startedAt);
  return { runs: rows, totals: summarize(rows) };
}

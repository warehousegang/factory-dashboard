import { and, desc, eq, ne } from "drizzle-orm";
import type { Db } from "@/db/client";
import { type Run, runs } from "@/db/schema";

const MAX_ID = 2147483647; // Postgres integer max

// Plain positive digit string within the serial column range, else null (-> 404).
export function parseRunId(raw: string): number | null {
  if (!/^\d+$/.test(raw)) return null;
  const n = Number(raw);
  return Number.isSafeInteger(n) && n >= 1 && n <= MAX_ID ? n : null;
}

export type RunDetail = { run: Run; others: Run[] };

export async function getRunDetail(db: Db, id: number): Promise<RunDetail | null> {
  const [run] = await db.select().from(runs).where(eq(runs.id, id)).limit(1);
  if (!run) return null;
  const others = await db
    .select()
    .from(runs)
    .where(and(eq(runs.ticket, run.ticket), ne(runs.id, run.id)))
    .orderBy(desc(runs.startedAt), desc(runs.id));
  return { run, others };
}

export function prTitleOrFallback(n: number, titles: Map<number, string>): string {
  return titles.get(n) ?? `PR #${n}`;
}

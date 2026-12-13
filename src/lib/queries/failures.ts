import { count, desc, eq, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { type Run, runs } from "@/db/schema";

export const FAILURE_STATUSES = ["failed", "timeout", "no-changes"] as const;
export type FailureStatus = (typeof FAILURE_STATUSES)[number];

export const MAX_ROWS_PER_STATUS = 100;

export const STATUS_EXPLANATIONS: Record<FailureStatus, string> = {
  failed: "The agent stopped with an error before finishing.",
  timeout: "The agent ran out of its 24-minute limit.",
  "no-changes": "The agent finished without changing any code.",
};

export type FailureSection = { status: FailureStatus; count: number; rows: Run[]; more: number };
export type Failures = { total: number; failed: number; cost: number; sections: FailureSection[] };

export function formatPercent(n: number, total: number): string {
  return total === 0 ? "0.0" : ((n / total) * 100).toFixed(1);
}

export function summaryLine(failed: number, total: number, cost: number): string {
  return `${failed} of ${total} runs failed (${formatPercent(failed, total)}%), costing $${cost.toFixed(2)}.`;
}

export async function getFailures(db: Db): Promise<Failures> {
  const [{ total }] = await db.select({ total: count() }).from(runs);
  const sections: FailureSection[] = [];
  let failed = 0;
  let cost = 0;
  for (const status of FAILURE_STATUSES) {
    const [agg] = await db
      .select({ n: count(), cost: sql<string>`coalesce(sum(${runs.costUsd}), 0)` })
      .from(runs)
      .where(eq(runs.status, status));
    if (agg.n === 0) continue;
    const rows = await db
      .select()
      .from(runs)
      .where(eq(runs.status, status))
      .orderBy(desc(runs.startedAt), desc(runs.id))
      .limit(MAX_ROWS_PER_STATUS);
    failed += agg.n;
    cost += Number(agg.cost);
    sections.push({ status, count: agg.n, rows, more: Math.max(0, agg.n - rows.length) });
  }
  return { total, failed, cost, sections };
}

import { and, asc, desc, eq, inArray, isNotNull, sql, type SQL } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
import type { Db } from "@/db/client";
import { runs } from "@/db/schema";

const FASTEST_STATUSES = ["succeeded", "agent-done"];

export type Record_ = { runId: number; ticket: string; value: number } | null;
export type Records = {
  cheapestMerged: Record_;
  priciest: Record_;
  fastest: Record_;
  mostTurns: Record_;
  firstTryRate: { rate: number | null; merged: number; firstTry: number };
  linesShipped: number;
};

// Best run by `column` (asc = lowest, desc = highest). Ties: earliest startedAt, then lowest id.
async function best(db: Db, column: PgColumn, dir: "asc" | "desc", where?: SQL): Promise<Record_> {
  const [row] = await db
    .select({ runId: runs.id, ticket: runs.ticket, value: sql<string>`${column}::text` })
    .from(runs)
    .where(where)
    .orderBy(dir === "asc" ? asc(column) : desc(column), asc(runs.startedAt), asc(runs.id))
    .limit(1);
  return row ? { runId: row.runId, ticket: row.ticket, value: Number(row.value) } : null;
}

export async function getRecords(db: Db): Promise<Records> {
  const merged = eq(runs.merged, true);
  const [cheapestMerged, priciest, fastest, mostTurns, [totals]] = await Promise.all([
    best(db, runs.costUsd, "asc", merged),
    best(db, runs.costUsd, "desc"),
    best(db, runs.minutes, "asc", and(isNotNull(runs.prNumber), inArray(runs.status, FASTEST_STATUSES))),
    best(db, runs.turns, "desc"),
    db
      .select({
        merged: sql<number>`count(*)::int`,
        firstTry: sql<number>`(count(*) filter (where ${runs.autofixRounds} = 0))::int`,
        lines: sql<number>`coalesce(sum(${runs.linesChanged}), 0)::int`,
      })
      .from(runs)
      .where(merged),
  ]);
  return {
    cheapestMerged,
    priciest,
    fastest,
    mostTurns,
    firstTryRate: {
      rate: totals.merged === 0 ? null : totals.firstTry / totals.merged,
      merged: totals.merged,
      firstTry: totals.firstTry,
    },
    linesShipped: totals.lines,
  };
}

import { sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { runs } from "@/db/schema";

const TZ = "America/Detroit";
export const NIGHTS = 30;
const SUCCESS_STATUSES = ["succeeded", "agent-done"];

export type Night = { night: string; runs: number; prs: number; cost: number; successRate: number; merged: number; costPerMerged: number | null };

export function successRate(ok: number, total: number): number {
  return total === 0 ? 0 : (ok / total) * 100;
}

export function costPerMerged(cost: number, merged: number): number | null {
  return merged === 0 ? null : cost / merged;
}

export function nightsSummary(t: { nights: number; runs: number; prs: number; cost: number }): string {
  return `${t.nights} nights · ${t.runs} runs · ${t.prs} PRs · $${t.cost.toFixed(2)}`;
}

// Last NIGHTS nights (6 p.m.-6 a.m. Detroit, keyed by the evening's date) with at least one run, oldest first.
export async function getTrends(db: Db): Promise<Night[]> {
  const local = sql`(${runs.startedAt} AT TIME ZONE ${TZ})`;
  const night = sql<string>`((${local} - interval '6 hours')::date)::text`;
  const hour = sql`extract(hour from ${local})`;
  const ok = sql.join(SUCCESS_STATUSES.map((s) => sql`${s}`), sql`, `);
  const rows = await db
    .select({
      night,
      runs: sql<number>`count(*)::int`,
      prs: sql<number>`count(distinct ${runs.prNumber})::int`,
      cost: sql<string>`coalesce(sum(${runs.costUsd}), 0)::text`,
      merged: sql<number>`(count(distinct ${runs.prNumber}) filter (where ${runs.merged} = true))::int`,
      ok: sql<number>`(count(*) filter (where ${runs.status} in (${ok})))::int`,
    })
    .from(runs)
    .where(sql`(${hour} >= 18 or ${hour} < 6)`)
    .groupBy(sql`1`)
    .orderBy(sql`1 desc`)
    .limit(NIGHTS);
  return rows.reverse().map((r) => {
    const cost = Number(r.cost);
    return {
      night: r.night,
      runs: r.runs,
      prs: r.prs,
      cost,
      successRate: successRate(r.ok, r.runs),
      merged: r.merged,
      costPerMerged: costPerMerged(cost, r.merged),
    };
  });
}

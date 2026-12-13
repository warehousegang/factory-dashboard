import { count, countDistinct, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { runs } from "@/db/schema";
import { getLatestRun } from "../runs";

const TZ = "America/Detroit";

export type HomeStats = {
  runs: number;
  prs: number;
  totalCost: string;
  avgCostPerPr: string;
  lastNight: { date: string; runs: number };
  latestTicket: string | null;
};

// Date (YYYY-MM-DD, Detroit) on which the most recent 6 p.m.-6 a.m. window began.
export function lastNightDate(now: Date): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  const day = new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day)));
  if (Number(parts.hour) < 18) day.setUTCDate(day.getUTCDate() - 1);
  return day.toISOString().slice(0, 10);
}

export function formatAvgCostPerPr(totalCost: number, prs: number): string {
  return prs > 0 ? (totalCost / prs).toFixed(2) : "—";
}

export async function getHomeStats(db: Db, now: Date = new Date()): Promise<HomeStats> {
  const date = lastNightDate(now);
  const local = sql`(${runs.startedAt} AT TIME ZONE ${TZ})`;
  const windowStart = sql`(${date}::date + interval '18 hours')`;
  const [row] = await db
    .select({
      runs: count(),
      prs: countDistinct(runs.prNumber),
      total: sql<string>`coalesce(sum(${runs.costUsd}), 0)::text`,
      totalRounded: sql<string>`round(coalesce(sum(${runs.costUsd}), 0), 2)::text`,
      night: sql<number>`count(*) filter (where ${local} >= ${windowStart} and ${local} < ${windowStart} + interval '12 hours')::int`,
    })
    .from(runs);
  const total = Number(row.total);
  const latest = await getLatestRun(db);
  return {
    runs: row.runs,
    prs: row.prs,
    totalCost: Number(row.totalRounded).toFixed(2),
    avgCostPerPr: formatAvgCostPerPr(total, row.prs),
    lastNight: { date, runs: row.night },
    latestTicket: latest?.ticket ?? null,
  };
}

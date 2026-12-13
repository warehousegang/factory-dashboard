import { and, gte, lt, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { runs } from "@/db/schema";

const TZ = "America/Detroit";
const NIGHT_START_HOUR = 18;
const NIGHT_END_HOUR = 6;

export type NightWindow = { start: Date; end: Date; date: string };

export type HomeStats = {
  runs: number;
  prs: number;
  totalCost: string;
  avgCostPerPr: string;
  lastNight: { runs: number; date: string };
};

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function formatUsd(value: number): string {
  return usd.format(value);
}

function zonedParts(instant: number) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric",
  }).formatToParts(new Date(instant));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return { year: get("year"), month: get("month"), day: get("day"), hour: get("hour"), minute: get("minute"), second: get("second") };
}

// Converts a wall-clock time in America/Detroit to a UTC instant (handles DST).
function detroitToUtc(year: number, month: number, day: number, hour: number): Date {
  const wall = Date.UTC(year, month - 1, day, hour);
  let guess = wall;
  for (let i = 0; i < 2; i++) {
    const p = zonedParts(guess);
    const shown = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    guess += wall - shown;
  }
  return new Date(guess);
}

// The most recent 6 p.m.–6 a.m. America/Detroit window that has started; `date` is the evening it began (YYYY-MM-DD).
export function lastNightWindow(now: Date): NightWindow {
  const p = zonedParts(now.getTime());
  // Calendar-day arithmetic via UTC, so month/year rollover works.
  const startDay = new Date(Date.UTC(p.year, p.month - 1, p.day - (p.hour >= NIGHT_START_HOUR ? 0 : 1)));
  const endDay = new Date(startDay.getTime() + 86_400_000);
  const start = detroitToUtc(startDay.getUTCFullYear(), startDay.getUTCMonth() + 1, startDay.getUTCDate(), NIGHT_START_HOUR);
  const end = detroitToUtc(endDay.getUTCFullYear(), endDay.getUTCMonth() + 1, endDay.getUTCDate(), NIGHT_END_HOUR);
  return { start, end, date: startDay.toISOString().slice(0, 10) };
}

export async function getHomeStats(db: Db, now: Date = new Date()): Promise<HomeStats> {
  const window = lastNightWindow(now);
  const [row] = await db
    .select({
      runs: sql<number>`count(*)::int`,
      prs: sql<number>`count(distinct ${runs.prNumber})::int`,
      cost: sql<string>`coalesce(sum(${runs.costUsd}), 0)::text`,
    })
    .from(runs);
  const [night] = await db
    .select({ runs: sql<number>`count(*)::int` })
    .from(runs)
    .where(and(gte(runs.startedAt, window.start), lt(runs.startedAt, window.end)));

  const cost = Number(row.cost);
  return {
    runs: row.runs,
    prs: row.prs,
    totalCost: formatUsd(cost),
    avgCostPerPr: row.prs > 0 ? formatUsd(cost / row.prs) : "—",
    lastNight: { runs: night.runs, date: window.date },
  };
}

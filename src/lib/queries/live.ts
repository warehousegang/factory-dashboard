import { and, asc, gte, lte } from "drizzle-orm";
import type { Db } from "@/db/client";
import { type Run, runs } from "@/db/schema";
import { previousRunAt } from "../schedule";
import { REPO_URL } from "./latest-run";

export type LastNightRow = {
  ticket: string;
  status: string;
  prUrl: string | null;
  minutes: number;
  costUsd: string;
};

export type LastNight = { rows: LastNightRow[]; totalMinutes: number; totalCostUsd: string };

// Runs may be recorded a little before the cron instant, so the window starts an hour early.
const WINDOW_LEAD_MS = 3_600_000;

export function summarizeRuns(list: Run[]): LastNight {
  const rows = list.map((r) => ({
    ticket: r.ticket,
    status: r.status,
    prUrl: r.prNumber ? `${REPO_URL}/pull/${r.prNumber}` : null,
    minutes: r.minutes,
    costUsd: Number(r.costUsd).toFixed(2),
  }));
  const totalMinutes = list.reduce((s, r) => s + r.minutes, 0);
  const totalCostUsd = list.reduce((s, r) => s + Number(r.costUsd), 0).toFixed(2);
  return { rows, totalMinutes, totalCostUsd };
}

export async function getLastNight(db: Db, now: Date): Promise<LastNight> {
  const since = new Date(previousRunAt(now).getTime() - WINDOW_LEAD_MS);
  const list = await db
    .select()
    .from(runs)
    .where(and(gte(runs.startedAt, since), lte(runs.startedAt, now)))
    .orderBy(asc(runs.startedAt));
  return summarizeRuns(list);
}

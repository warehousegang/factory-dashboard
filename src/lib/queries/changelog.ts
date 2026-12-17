import { desc, isNotNull } from "drizzle-orm";
import type { Db } from "@/db/client";
import { type Run, runs } from "@/db/schema";
import { fetchPrTitles } from "../github-public";
import { type OutcomeLabel, outcomeLabel } from "../outcome";
import { REPO_URL } from "./latest-run";

export type ChangelogCard = {
  ticket: string;
  prNumber: number;
  title: string;
  prUrl: string;
  status: string;
  model: string;
  minutes: number;
  cost: string;
  outcome: OutcomeLabel;
};
export type ChangelogNight = { night: string; cards: ChangelogCard[] };
export type Changelog = { nights: ChangelogNight[]; runCount: number; totalCostUsd: number };

const fmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Detroit",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  hourCycle: "h23",
});

// A night runs 6 p.m.–6 a.m. Detroit local time and is named for the evening it starts.
// The local date and hour come from Intl, so the offset in force on that date (EST/EDT) applies.
export function nightKey(d: Date): string {
  const p: Record<string, string> = {};
  for (const part of fmt.formatToParts(d)) p[part.type] = part.value;
  const date = new Date(Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day)));
  if (Number(p.hour) < 6) date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

export function buildChangelog(rows: Run[], titles: Map<number, string>): Changelog {
  const withPr = rows
    .filter((r): r is Run & { prNumber: number } => r.prNumber !== null)
    .sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime());
  const nights: ChangelogNight[] = [];
  let total = 0;
  for (const r of withPr) {
    const key = nightKey(r.startedAt);
    let night = nights.find((n) => n.night === key);
    if (!night) nights.push((night = { night: key, cards: [] }));
    total += Number(r.costUsd);
    night.cards.push({
      ticket: r.ticket,
      prNumber: r.prNumber,
      title: titles.get(r.prNumber) ?? "PR #" + r.prNumber,
      prUrl: REPO_URL + "/pull/" + r.prNumber,
      status: r.status,
      model: r.model,
      minutes: r.minutes,
      cost: Number(r.costUsd).toFixed(2),
      outcome: outcomeLabel(r),
    });
  }
  return { nights, runCount: withPr.length, totalCostUsd: total };
}

export function summaryLine(c: Changelog, nightCount = c.nights.length): string {
  const runLabel = c.runCount + (c.runCount === 1 ? " run" : " runs");
  const nightLabel = nightCount + (nightCount === 1 ? " night" : " nights");
  return runLabel + " across " + nightLabel + ", $" + c.totalCostUsd.toFixed(2) + " total.";
}

export const EMPTY_CHANGELOG = "Nothing built yet. The swarm runs nightly at about 1 a.m. Eastern.";

// The line at the top of /changelog: the empty-state message with no runs, else the summary.
export function changelogHeadline(c: Changelog): { kind: "empty" | "summary"; text: string } {
  return c.runCount === 0 ? { kind: "empty", text: EMPTY_CHANGELOG } : { kind: "summary", text: summaryLine(c) };
}

export async function getChangelog(
  db: Db,
  getTitles: (n: number[]) => Promise<Map<number, string>> = fetchPrTitles,
): Promise<Changelog> {
  const rows = await db.select().from(runs).where(isNotNull(runs.prNumber)).orderBy(desc(runs.startedAt));
  let titles = new Map<number, string>();
  try {
    titles = await getTitles(rows.map((r) => r.prNumber as number));
  } catch {
    // never error the page over GitHub
  }
  return buildChangelog(rows, titles);
}

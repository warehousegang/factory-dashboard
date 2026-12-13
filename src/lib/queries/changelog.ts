import { desc, isNotNull } from "drizzle-orm";
import type { Db } from "@/db/client";
import { runs } from "@/db/schema";
import { fetchPrTitle, prUrl } from "@/lib/github-public";

export type ChangelogCard = {
  id: number;
  ticket: string;
  prNumber: number;
  prTitle: string;
  prUrl: string;
  status: string;
  model: string;
  minutes: number;
  costUsd: number;
  startedAt: Date;
};
export type ChangelogNight = { night: string; cards: ChangelogCard[] };
export type Changelog = { nights: ChangelogNight[]; runCount: number; totalCost: number };

const TZ = "America/Detroit";
const fmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23",
});

// Night runs 6 p.m. to 6 a.m. Detroit time, labelled with the date it starts on.
export function nightKey(d: Date): string {
  const p = Object.fromEntries(fmt.formatToParts(d).map((x) => [x.type, x.value]));
  const day = new Date(Date.UTC(+p.year, +p.month - 1, +p.day));
  if (+p.hour < 6) day.setUTCDate(day.getUTCDate() - 1);
  return day.toISOString().slice(0, 10);
}

type RunRow = Pick<typeof runs.$inferSelect, "id" | "ticket" | "prNumber" | "status" | "model" | "minutes" | "costUsd" | "startedAt">;

export async function buildChangelog(
  rows: RunRow[],
  getTitle: (n: number) => Promise<string | null> = fetchPrTitle,
): Promise<Changelog> {
  const withPr = rows
    .filter((r): r is RunRow & { prNumber: number } => r.prNumber !== null)
    .sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime());
  const nums = [...new Set(withPr.map((r) => r.prNumber))];
  const titles = new Map(await Promise.all(nums.map(async (n) => {
    const t = await getTitle(n).catch(() => null);
    return [n, t] as const;
  })));

  const nights: ChangelogNight[] = [];
  let totalCost = 0;
  for (const r of withPr) {
    const costUsd = Number(r.costUsd);
    totalCost += costUsd;
    const card: ChangelogCard = {
      id: r.id, ticket: r.ticket, prNumber: r.prNumber,
      prTitle: titles.get(r.prNumber) ?? `PR #${r.prNumber}`,
      prUrl: prUrl(r.prNumber), status: r.status, model: r.model,
      minutes: r.minutes, costUsd, startedAt: r.startedAt,
    };
    const key = nightKey(r.startedAt);
    const last = nights[nights.length - 1];
    if (last?.night === key) last.cards.push(card);
    else nights.push({ night: key, cards: [card] });
  }
  return { nights, runCount: withPr.length, totalCost };
}

export function summaryLine(c: Changelog): string {
  return `${c.runCount} runs across ${c.nights.length} nights, $${c.totalCost.toFixed(2)} total.`;
}

export async function getChangelog(db: Db): Promise<Changelog> {
  const rows = await db.select().from(runs).where(isNotNull(runs.prNumber)).orderBy(desc(runs.startedAt));
  return buildChangelog(rows);
}

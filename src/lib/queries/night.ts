import { sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { runs, type Run } from "@/db/schema";

const TZ = "America/Detroit";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export type NightSummary = {
  date: string;
  agents: number;
  prsMerged: number | null;
  costUsd: number;
  runs: Run[];
};

// Returns the YYYY-MM-DD string for a real calendar date, else null.
export function parseNightDate(raw: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return raw;
}

export function nightHeadline(night: NightSummary): string {
  const [, mo, d] = night.date.split("-").map(Number);
  const agents = `${night.agents} ${night.agents === 1 ? "agent" : "agents"}`;
  const prs =
    night.prsMerged === null
      ? "merge results unknown"
      : `${night.prsMerged} ${night.prsMerged === 1 ? "PR" : "PRs"} merged`;
  return `Night of ${MONTHS[mo - 1]} ${d}: ${agents}, ${prs}, $${night.costUsd.toFixed(2)}`;
}

// The night starting on `date` (6 p.m. Detroit) until 6 a.m. the next day, or null with no runs.
export async function getNight(db: Db, date: string): Promise<NightSummary | null> {
  const local = sql`(${runs.startedAt} AT TIME ZONE ${TZ})`;
  const hour = sql`extract(hour from ${local})`;
  const night = sql`((${local} - interval '6 hours')::date)`;
  const rows = await db
    .select()
    .from(runs)
    .where(sql`(${hour} >= 18 or ${hour} < 6) and ${night} = ${date}::date`)
    .orderBy(runs.startedAt);
  if (rows.length === 0) return null;

  const prRuns = rows.filter((r) => r.prNumber !== null);
  const prsMerged = prRuns.length > 0 && prRuns.every((r) => r.merged === null)
    ? null
    : new Set(prRuns.filter((r) => r.merged === true).map((r) => r.prNumber)).size;
  const costUsd = rows.reduce((sum, r) => sum + Number(r.costUsd), 0);
  return { date, agents: rows.length, prsMerged, costUsd, runs: rows };
}

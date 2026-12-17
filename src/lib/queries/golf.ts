import { inArray, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { runs } from "@/db/schema";
import type { Hole } from "@/lib/golf/types";

export type HoleReceipt = { runId: number; costUsd: number; minutes: number; prNumber: number | null };

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// One query: per ticket, the newest merged run, else the newest run.
export async function getHoleReceipts(db: Db, tickets: string[]): Promise<Map<string, HoleReceipt>> {
  const out = new Map<string, HoleReceipt>();
  if (tickets.length === 0) return out;
  const rows = await db
    .selectDistinctOn([runs.ticket], {
      ticket: runs.ticket,
      runId: runs.id,
      costUsd: runs.costUsd,
      minutes: runs.minutes,
      prNumber: runs.prNumber,
    })
    .from(runs)
    .where(inArray(runs.ticket, tickets))
    .orderBy(runs.ticket, sql`(${runs.merged} IS TRUE) DESC`, sql`${runs.startedAt} DESC`, sql`${runs.id} DESC`);
  for (const r of rows) {
    out.set(r.ticket, { runId: r.runId, costUsd: Number(r.costUsd), minutes: r.minutes, prNumber: r.prNumber });
  }
  return out;
}

function builtOnText(iso: string): string {
  const [, mo, d] = iso.split("-").map(Number);
  return `${MONTHS[mo - 1]} ${d}`;
}

export function signText(hole: Pick<Hole, "builtBy" | "builtOn">, receipt: HoleReceipt | undefined): string {
  const head = `Built by ${hole.builtBy} on ${builtOnText(hole.builtOn)}`;
  if (!receipt) return `${head} · receipt pending`;
  const pr = receipt.prNumber === null ? "" : ` · PR #${receipt.prNumber}`;
  return `${head} · ${receipt.minutes} min · $${receipt.costUsd.toFixed(2)}${pr}`;
}

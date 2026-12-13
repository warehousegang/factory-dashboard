import { desc } from "drizzle-orm";
import type { Db } from "@/db/client";
import { type Run, runs } from "@/db/schema";

export const PAGE_SIZE = 50;
export const REPO_URL = "https://github.com/warehousegang/factory-dashboard";

export type RunsPage = { rows: Run[]; page: number; hasNext: boolean; hasPrevious: boolean };

export function parsePage(value: string | undefined): number {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 ? n : 1;
}

// Read-only: newest run first, PAGE_SIZE per page.
export async function getRunsPage(db: Db, page: number): Promise<RunsPage> {
  const rows = await db
    .select()
    .from(runs)
    .orderBy(desc(runs.startedAt), desc(runs.id))
    .limit(PAGE_SIZE + 1)
    .offset((page - 1) * PAGE_SIZE);
  return { rows: rows.slice(0, PAGE_SIZE), page, hasNext: rows.length > PAGE_SIZE, hasPrevious: page > 1 };
}

export function prUrl(prNumber: number): string {
  return `${REPO_URL}/pull/${prNumber}`;
}

export function formatCost(costUsd: string): string {
  return `$${Number(costUsd).toFixed(2)}`;
}

export function formatFinishedAt(date: Date | null): string {
  if (!date) return "—";
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Detroit",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      timeZoneName: "short",
    })
      .formatToParts(date)
      .map((p) => [p.type, p.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute} ${parts.timeZoneName}`;
}

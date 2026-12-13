import { count, desc, eq } from "drizzle-orm";
import type { Db } from "@/db/client";
import { type Run, runs } from "@/db/schema";
import { REPO_URL } from "./latest-run";

export const PAGE_SIZE = 50;

export type RunsPage = { rows: Run[]; page: number; pageCount: number; total: number; status: string | null };

// Always returns a positive safe integer. Anything that is not a plain digit string -> 1.
// A digit string too big to be safe (or exponent form such as "1e20") -> MAX_SAFE_INTEGER,
// which getRunsPage caps to the last page.
export function parsePage(raw: string | string[] | undefined): number {
  if (typeof raw !== "string") return 1;
  if (/^\d+$/.test(raw)) {
    const n = Number(raw);
    if (n > Number.MAX_SAFE_INTEGER) return Number.MAX_SAFE_INTEGER;
    return Math.max(1, n);
  }
  if (/^\d+(\.\d+)?e\+?\d+$/i.test(raw) && Number(raw) > Number.MAX_SAFE_INTEGER) return Number.MAX_SAFE_INTEGER;
  return 1;
}

export function prUrl(prNumber: number | null): string | null {
  return prNumber ? `${REPO_URL}/pull/${prNumber}` : null;
}

const detroit = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Detroit",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export function formatFinishedAt(d: Date | null): string {
  if (!d) return "—";
  const p = Object.fromEntries(detroit.formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
}

export type StatusCount = { status: string; count: number };

export async function getStatusCounts(db: Db): Promise<StatusCount[]> {
  return db.select({ status: runs.status, count: count() }).from(runs).groupBy(runs.status).orderBy(desc(count()), runs.status);
}

export async function getRunsPage(db: Db, requestedPage: number, rawStatus?: string | string[]): Promise<RunsPage> {
  // Only a status that exists in the database is applied; anything else means "All".
  let status: string | null = null;
  if (typeof rawStatus === "string" && rawStatus !== "") {
    const [hit] = await db.select({ status: runs.status }).from(runs).where(eq(runs.status, rawStatus)).limit(1);
    status = hit ? hit.status : null;
  }
  const where = status === null ? undefined : eq(runs.status, status);
  const [{ total }] = await db.select({ total: count() }).from(runs).where(where);
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(Math.max(1, requestedPage), pageCount);
  const rows = await db
    .select()
    .from(runs)
    .where(where)
    .orderBy(desc(runs.startedAt), desc(runs.id))
    .limit(PAGE_SIZE)
    .offset((page - 1) * PAGE_SIZE);
  return { rows, page, pageCount, total, status };
}

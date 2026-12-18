import { REPO_URL } from "./queries/latest-run";

const API = "https://api.github.com/repos/" + REPO_URL.split("github.com/")[1] + "/pulls";

export type ReceiptRun = {
  ticket: string;
  prNumber: number | null;
  merged?: boolean | null;
  mergedAt?: Date | null;
  costUsd: string;
};

export type PageReceipt = { ticket: string; prNumber: number; mergedAt: Date; costUsd: string };

// Maps a changed file to the page route it affects, or null if it is not page code.
export function routeForFile(path: string): string | null {
  if (!path.startsWith("src/app/")) return null;
  const rest = path.slice("src/app/".length);
  const slash = rest.lastIndexOf("/");
  const dir = slash === -1 ? "" : rest.slice(0, slash);
  const file = rest.slice(slash + 1);
  if (dir === "api" || dir.startsWith("api/")) return null;
  if (dir === "" && (file === "layout.tsx" || file === "globals.css")) return null;
  const segments = dir.split("/").filter((s) => s && !/^\(.*\)$/.test(s));
  return "/" + segments.join("/");
}

// Unauthenticated, server-side only. Any failure returns null so the PR is left out.
export async function fetchPrFiles(prNumber: number, fetchFn: typeof fetch = fetch): Promise<string[] | null> {
  try {
    const res = await fetchFn(API + "/" + prNumber + "/files", {
      headers: { Accept: "application/vnd.github+json" },
      next: { revalidate: 3600 },
    } as RequestInit);
    if (!res.ok) return null;
    const body = (await res.json()) as unknown;
    if (!Array.isArray(body)) return null;
    return body.map((f) => (f as { filename?: unknown }).filename).filter((f): f is string => typeof f === "string");
  } catch {
    return null;
  }
}

type MergedRun = ReceiptRun & { prNumber: number; mergedAt: Date };

function mergedRunsNewestFirst(runs: ReceiptRun[]): MergedRun[] {
  return runs
    .filter((r): r is MergedRun => r.merged === true && r.prNumber != null && r.mergedAt != null)
    .sort((a, b) => b.mergedAt.getTime() - a.mergedAt.getTime());
}

export function buildPageReceipts(runs: ReceiptRun[], filesByPr: Map<number, string[]>): Record<string, PageReceipt> {
  const out: Record<string, PageReceipt> = {};
  for (const r of mergedRunsNewestFirst(runs)) {
    for (const file of filesByPr.get(r.prNumber) ?? []) {
      const route = routeForFile(file);
      if (route && !out[route]) out[route] = { ticket: r.ticket, prNumber: r.prNumber, mergedAt: r.mergedAt, costUsd: r.costUsd };
    }
  }
  return out;
}

export async function getPageReceipts(
  runs: ReceiptRun[],
  fetchFiles: (prNumber: number) => Promise<string[] | null> = fetchPrFiles,
): Promise<Record<string, PageReceipt>> {
  const merged = mergedRunsNewestFirst(runs);
  const prs = [...new Set(merged.map((r) => r.prNumber))];
  const filesByPr = new Map<number, string[]>();
  await Promise.all(
    prs.map(async (n) => {
      try {
        const files = await fetchFiles(n);
        if (files) filesByPr.set(n, files);
      } catch {
        // leave this PR out
      }
    }),
  );
  return buildPageReceipts(merged, filesByPr);
}

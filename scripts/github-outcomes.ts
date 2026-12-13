// Fills each run's PR outcome from GitHub (FAC-10): merged, merged_at, review conclusion, autofix rounds,
// lines changed. Called by scripts/ingest-runs.ts after the run logs are loaded.
// Read-only: GET requests with the workflow's GITHUB_TOKEN. A deleted PR (404) is skipped with a warning;
// a rate limit (403 with no requests left, or 429) stops cleanly and keeps what was already written.
import { and, asc, eq, isNotNull, isNull, or, sql } from "drizzle-orm";
import type { Db } from "../src/db/client";
import { runs } from "../src/db/schema";

export type OutcomeResult = { updated: number; missing: number[]; rateLimited: boolean };
type Opts = { repo: string; token: string; fetchImpl?: typeof fetch; warn?: (s: string) => void };
type Pull = { merged: boolean; merged_at: string | null; additions: number; deletions: number; labels: { name: string }[]; head: { sha: string } };

class RateLimited extends Error {}

async function get(opts: Opts, url: string): Promise<Response> {
  const res = await (opts.fetchImpl ?? fetch)(url, {
    method: "GET",
    headers: { Authorization: `Bearer ${opts.token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
  });
  if (res.status === 429 || (res.status === 403 && res.headers.get("x-ratelimit-remaining") === "0")) throw new RateLimited();
  return res;
}

// The latest `review` check run on the PR's head commit, following Link rel="next" pages.
async function reviewConclusion(opts: Opts, sha: string): Promise<string | null> {
  let url: string | null = `https://api.github.com/repos/${opts.repo}/commits/${sha}/check-runs?check_name=review&filter=latest&per_page=100`;
  while (url) {
    const res = await get(opts, url);
    if (!res.ok) return null;
    const { check_runs } = (await res.json()) as { check_runs: { name: string; conclusion: string | null }[] };
    const review = check_runs.find((c) => c.name === "review");
    if (review) return review.conclusion;
    url = res.headers.get("link")?.match(/<([^>]+)>;\s*rel="next"/)?.[1] ?? null;
  }
  return null;
}

export async function pendingPrNumbers(db: Db): Promise<number[]> {
  // Never-fetched PRs first, then closed-unmerged ones; oldest first within each. A rate limit then
  // spends its budget on new outcomes before re-checking PRs that were closed without merging.
  const rows = await db
    .selectDistinct({ pr: runs.prNumber, merged: runs.merged })
    .from(runs)
    .where(and(isNotNull(runs.prNumber), or(isNull(runs.merged), eq(runs.merged, false))))
    .orderBy(sql`${runs.merged} asc nulls first`, asc(runs.prNumber));
  return [...new Set(rows.map((r) => r.pr as number))];
}

export async function updateOutcomes(db: Db, opts: Opts): Promise<OutcomeResult> {
  const warn = opts.warn ?? ((s: string) => console.warn(`::warning::${s}`));
  const result: OutcomeResult = { updated: 0, missing: [], rateLimited: false };
  try {
    for (const n of await pendingPrNumbers(db)) {
      const res = await get(opts, `https://api.github.com/repos/${opts.repo}/pulls/${n}`);
      if (res.status === 404) {
        warn(`PR #${n} not found; its runs are left unchanged`);
        result.missing.push(n);
        continue;
      }
      if (!res.ok) {
        warn(`PR #${n}: GitHub returned HTTP ${res.status}; skipped`);
        continue;
      }
      const pr = (await res.json()) as Pull;
      const labels = pr.labels.map((l) => l.name);
      await db
        .update(runs)
        .set({
          merged: pr.merged,
          mergedAt: pr.merged_at ? new Date(pr.merged_at) : null,
          reviewConclusion: await reviewConclusion(opts, pr.head.sha),
          autofixRounds: labels.includes("autofix-2") ? 2 : labels.includes("autofix-1") ? 1 : 0,
          linesChanged: pr.additions + pr.deletions,
        })
        .where(eq(runs.prNumber, n));
      result.updated += 1;
    }
  } catch (err) {
    if (!(err instanceof RateLimited)) throw err;
    warn("GitHub rate limit reached; stopped updating PR outcomes");
    result.rateLimited = true;
  }
  return result;
}

export function formatOutcomes(r: OutcomeResult): string {
  const lines = ["## PR outcomes", "", "| result | count |", "| --- | --- |", `| PR outcomes updated | ${r.updated} |`, `| PRs not found | ${r.missing.length} |`];
  if (r.rateLimited) lines.push("", "Stopped early: GitHub rate limit. The rest are picked up on the next run.");
  return `${lines.join("\n")}\n`;
}

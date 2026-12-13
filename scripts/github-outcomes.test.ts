import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createDb } from "@/db/client";
import { type NewRun, runs } from "@/db/schema";
import { formatOutcomes, pendingPrNumbers, updateOutcomes } from "./github-outcomes";

// Integration tests: need Postgres at DATABASE_URL with migrations applied.
const { db, close } = createDb(process.env.DATABASE_URL!);
const REPO = "warehousegang/factory-dashboard";
const TOKEN = "ghs_SECRET_token";

beforeEach(async () => {
  await db.delete(runs);
});

afterAll(async () => {
  await close();
});

let seq = 0;
async function row(over: Partial<NewRun> = {}) {
  seq += 1;
  const [r] = await db
    .insert(runs)
    .values({
      ticket: `FAC-${seq}`,
      prNumber: seq,
      status: "pr-opened",
      turns: 5,
      minutes: 3,
      costUsd: "0.1000",
      model: "claude-sonnet-5-5",
      startedAt: new Date(Date.UTC(2026, 11, 12, 6, seq)),
      ...over,
    })
    .returning();
  return r;
}

type Reply = { status: number; body?: unknown; headers?: Record<string, string> };

// A fake GitHub REST API: routes by path; records every request.
function fakeGithub(routes: Record<string, Reply>) {
  const calls: { url: string; method: string; auth: string }[] = [];
  const fetchImpl = (async (url: string, init: RequestInit = {}) => {
    const headers = (init.headers ?? {}) as Record<string, string>;
    calls.push({ url, method: init.method ?? "GET", auth: headers.Authorization });
    const path = url.replace("https://api.github.com", "");
    const r = routes[path] ?? { status: 404, body: { message: "Not Found" } };
    return new Response(r.body === undefined ? null : JSON.stringify(r.body), { status: r.status, headers: r.headers });
  }) as unknown as typeof fetch;
  return { calls, fetchImpl };
}

const pull = (n: number, over: Record<string, unknown> = {}): Record<string, Reply> => ({
  [`/repos/${REPO}/pulls/${n}`]: {
    status: 200,
    body: { number: n, state: "closed", merged: true, merged_at: "2026-12-13T16:41:20Z", additions: 30, deletions: 12,
      labels: [], head: { sha: `sha${n}` }, ...over },
  },
  [`/repos/${REPO}/commits/sha${n}/check-runs?check_name=review&filter=latest&per_page=100`]: {
    status: 200,
    body: { total_count: 1, check_runs: [{ name: "review", status: "completed", conclusion: "success" }] },
  },
});

const quiet = { warn: () => {} };

describe("updateOutcomes (FAC-10)", () => {
  it("1. merged PR: merged = true, merged_at, review conclusion, lines changed", async () => {
    const r = await row();
    const { fetchImpl } = fakeGithub(pull(r.prNumber!));
    const result = await updateOutcomes(db, { repo: REPO, token: TOKEN, fetchImpl, ...quiet });
    expect(result).toEqual({ updated: 1, missing: [], rateLimited: false });
    const [after] = await db.select().from(runs).where(eq(runs.id, r.id));
    expect(after).toMatchObject({
      merged: true,
      mergedAt: new Date("2026-12-13T16:41:20Z"),
      reviewConclusion: "success",
      autofixRounds: 0,
      linesChanged: 42,
    });
  });

  it("2. closed without merging: merged = false, merged_at null", async () => {
    const r = await row();
    const { fetchImpl } = fakeGithub(pull(r.prNumber!, { merged: false, merged_at: null }));
    await updateOutcomes(db, { repo: REPO, token: TOKEN, fetchImpl, ...quiet });
    const [after] = await db.select().from(runs).where(eq(runs.id, r.id));
    expect(after).toMatchObject({ merged: false, mergedAt: null });
  });

  it("3. a deleted PR (404) leaves its row unchanged and logs a warning", async () => {
    const r = await row();
    const warnings: string[] = [];
    const { fetchImpl } = fakeGithub({});
    const result = await updateOutcomes(db, { repo: REPO, token: TOKEN, fetchImpl, warn: (s) => warnings.push(s) });
    expect(result).toEqual({ updated: 0, missing: [r.prNumber], rateLimited: false });
    const [after] = await db.select().from(runs).where(eq(runs.id, r.id));
    expect(after).toEqual(r);
    expect(warnings.join("\n")).toContain(`PR #${r.prNumber} not found`);
  });

  it("4. a 403 rate limit stops cleanly: no throw, earlier PRs kept, later PRs untouched", async () => {
    const a = await row();
    const b = await row();
    const c = await row();
    const { calls, fetchImpl } = fakeGithub({
      ...pull(a.prNumber!),
      [`/repos/${REPO}/pulls/${b.prNumber}`]: {
        status: 403,
        body: { message: "API rate limit exceeded" },
        headers: { "x-ratelimit-remaining": "0" },
      },
      ...pull(c.prNumber!),
    });
    const result = await updateOutcomes(db, { repo: REPO, token: TOKEN, fetchImpl, ...quiet });
    expect(result).toEqual({ updated: 1, missing: [], rateLimited: true });
    expect(calls.some((x) => x.url.includes(`/pulls/${c.prNumber}`))).toBe(false);
    const after = await db.select().from(runs);
    expect(after.find((x) => x.id === a.id)?.merged).toBe(true);
    expect(after.find((x) => x.id === b.id)?.merged).toBeNull();
    expect(after.find((x) => x.id === c.id)?.merged).toBeNull();
  });

  it("4b. a 429 is a rate limit too", async () => {
    const r = await row();
    const { fetchImpl } = fakeGithub({ [`/repos/${REPO}/pulls/${r.prNumber}`]: { status: 429 } });
    expect(await updateOutcomes(db, { repo: REPO, token: TOKEN, fetchImpl, ...quiet })).toMatchObject({ rateLimited: true });
  });

  it("5. autofix_rounds comes from the autofix-1 and autofix-2 labels", async () => {
    const one = await row();
    const two = await row();
    const { fetchImpl } = fakeGithub({
      ...pull(one.prNumber!, { labels: [{ name: "autofix-1" }, { name: "bug" }] }),
      ...pull(two.prNumber!, { labels: [{ name: "autofix-1" }, { name: "autofix-2" }, { name: "needs-human" }] }),
    });
    await updateOutcomes(db, { repo: REPO, token: TOKEN, fetchImpl, ...quiet });
    const after = await db.select().from(runs);
    expect(after.find((x) => x.id === one.id)?.autofixRounds).toBe(1);
    expect(after.find((x) => x.id === two.id)?.autofixRounds).toBe(2);
  });

  it("6. only rows with a PR whose merged is null or false are fetched; every run of that PR is updated", async () => {
    const done = await row({ merged: true });
    const open = await row({ merged: false });
    const fresh = await row();
    const again = await row({ prNumber: fresh.prNumber, ticket: fresh.ticket });
    await row({ prNumber: null, status: "failed" });
    expect((await pendingPrNumbers(db)).sort((x, y) => x - y)).toEqual([open.prNumber, fresh.prNumber]);
    const { calls, fetchImpl } = fakeGithub({ ...pull(open.prNumber!), ...pull(fresh.prNumber!) });
    expect(await updateOutcomes(db, { repo: REPO, token: TOKEN, fetchImpl, ...quiet })).toMatchObject({ updated: 2 });
    expect(calls.some((x) => x.url.includes(`/pulls/${done.prNumber}`))).toBe(false);
    const [a] = await db.select().from(runs).where(eq(runs.id, again.id));
    expect(a.merged).toBe(true);
  });

  it("7. follows Link rel=next pages of check runs and takes the review check", async () => {
    const r = await row();
    const base = `/repos/${REPO}/commits/sha${r.prNumber}/check-runs?check_name=review&filter=latest&per_page=100`;
    const { fetchImpl } = fakeGithub({
      ...pull(r.prNumber!),
      [base]: {
        status: 200,
        body: { total_count: 2, check_runs: [{ name: "lint", status: "completed", conclusion: "success" }] },
        headers: { link: `<https://api.github.com${base}&page=2>; rel="next"` },
      },
      [`${base}&page=2`]: { status: 200, body: { check_runs: [{ name: "review", status: "completed", conclusion: "failure" }] } },
    });
    await updateOutcomes(db, { repo: REPO, token: TOKEN, fetchImpl, ...quiet });
    const [after] = await db.select().from(runs).where(eq(runs.id, r.id));
    expect(after.reviewConclusion).toBe("failure");
  });

  it("8. read-only: GET requests to api.github.com only, token in the Authorization header", async () => {
    const r = await row();
    const { calls, fetchImpl } = fakeGithub(pull(r.prNumber!));
    await updateOutcomes(db, { repo: REPO, token: TOKEN, fetchImpl, ...quiet });
    expect(calls.length).toBeGreaterThan(0);
    for (const c of calls) {
      expect(c.method).toBe("GET");
      expect(c.url.startsWith("https://api.github.com/")).toBe(true);
      expect(c.url).not.toContain(TOKEN);
      expect(c.auth).toBe(`Bearer ${TOKEN}`);
    }
  });
});

describe("pendingPrNumbers order", () => {
  it("11. PRs never fetched (merged null) come before closed-unmerged ones, so old closed PRs can't starve new ones", async () => {
    const closed = await row({ merged: false });
    const fresh = await row();
    const closed2 = await row({ merged: false });
    expect(await pendingPrNumbers(db)).toEqual([fresh.prNumber, closed.prNumber, closed2.prNumber]);
  });
});

describe("formatOutcomes", () => {
  it("9. the job summary says how many PR outcomes were updated, and why it stopped", () => {
    expect(formatOutcomes({ updated: 3, missing: [7], rateLimited: false })).toContain("| PR outcomes updated | 3 |");
    expect(formatOutcomes({ updated: 3, missing: [7], rateLimited: false })).toContain("| PRs not found | 1 |");
    expect(formatOutcomes({ updated: 0, missing: [], rateLimited: true })).toContain("Stopped early: GitHub rate limit");
  });
});

describe("migration", () => {
  it("10. the FAC-10 migration only adds columns: no drops, renames or data rewrites", () => {
    const dir = join(__dirname, "..", "drizzle");
    const file = readdirSync(dir).filter((f) => /^0002_.*\.sql$/.test(f));
    expect(file).toHaveLength(1);
    const sql = readFileSync(join(dir, file[0]), "utf8");
    const statements = sql.split("--> statement-breakpoint").map((s) => s.trim()).filter(Boolean);
    expect(statements).toHaveLength(5);
    for (const s of statements) expect(s).toMatch(/^ALTER TABLE "runs" ADD COLUMN "[a-z_]+" [a-z ]+( DEFAULT 0)?;$/);
    expect(sql).not.toMatch(/\b(DROP|RENAME|UPDATE|DELETE|TRUNCATE)\b/i);
  });
});

import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createDb } from "@/db/client";
import { runs } from "@/db/schema";
import { generateFakeRuns } from "../fake-runs";
import { PAGE_SIZE, formatFinishedAt, getRunsPage, getStatusCounts, parsePage, prUrl } from "./runs";

const { db, close } = createDb(process.env.DATABASE_URL!);

beforeEach(async () => {
  await db.delete(runs);
});
afterAll(async () => {
  await close();
});

describe("parsePage", () => {
  it("defaults to 1", () => {
    expect(parsePage(undefined)).toBe(1);
    expect(parsePage("")).toBe(1);
  });
  it("accepts positive integers", () => {
    expect(parsePage("3")).toBe(3);
  });
  it.each(["0", "-2", "1.5", "abc", " 2", "NaN", "Infinity"])("falls back to 1 for %j", (v) => {
    expect(parsePage(v)).toBe(1);
  });
  it("falls back to 1 for repeated params", () => {
    expect(parsePage(["2", "3"])).toBe(1);
  });
  it.each(["1e20", "99999999999999999999", "9007199254740992"])("maps oversized %j to MAX_SAFE_INTEGER", (v) => {
    expect(parsePage(v)).toBe(Number.MAX_SAFE_INTEGER);
  });
});

describe("prUrl / formatFinishedAt", () => {
  it("links the PR on GitHub", () => {
    expect(prUrl(42)).toBe("https://github.com/warehousegang/factory-dashboard/pull/42");
    expect(prUrl(null)).toBeNull();
  });
  it("formats in America/Detroit", () => {
    expect(formatFinishedAt(new Date("2026-12-02T03:30:00Z"))).toBe("2026-12-01 22:30");
    expect(formatFinishedAt(new Date("2026-07-02T03:30:00Z"))).toBe("2026-07-01 23:30");
    expect(formatFinishedAt(null)).toBe("—");
  });
});

describe("getRunsPage", () => {
  it("is empty with no runs", async () => {
    expect(await getRunsPage(db, 1)).toMatchObject({ rows: [], page: 1, pageCount: 1, total: 0 });
  });

  it("orders newest first and paginates by 50", async () => {
    const fake = generateFakeRuns(120, 5);
    await db.insert(runs).values(fake.map((r, i) => ({ ...r, ticket: `FAC-${i}` })));
    const p1 = await getRunsPage(db, 1);
    expect(p1.rows).toHaveLength(PAGE_SIZE);
    expect(p1.pageCount).toBe(3);
    expect(p1.rows[0].ticket).toBe("FAC-119");
    const p3 = await getRunsPage(db, 3);
    expect(p3.rows).toHaveLength(20);
    expect(p3.rows.at(-1)!.ticket).toBe("FAC-0");
  });

  it("caps the page at the last page", async () => {
    await db.insert(runs).values(generateFakeRuns(60, 5).map((r, i) => ({ ...r, ticket: `FAC-${i}` })));
    const last = await getRunsPage(db, Number.MAX_SAFE_INTEGER);
    expect(last.page).toBe(2);
    expect(last.rows).toHaveLength(10);
  });
});

describe("status filter", () => {
  const seed = async (n: number, statuses: string[]) =>
    db.insert(runs).values(generateFakeRuns(n, 5).map((r, i) => ({ ...r, ticket: `FAC-${i}`, status: statuses[i % statuses.length] })));

  it("counts one chip per distinct status", async () => {
    await seed(6, ["failed", "agent-done", "failed"]);
    const counts = await getStatusCounts(db);
    expect(Object.fromEntries(counts.map((c) => [c.status, c.count]))).toEqual({ failed: 4, "agent-done": 2 });
  });

  it("filters rows and total by a known status", async () => {
    await seed(6, ["failed", "no-changes"]);
    const res = await getRunsPage(db, 1, "failed");
    expect(res.total).toBe(3);
    expect(res.status).toBe("failed");
    expect(res.rows.every((r) => r.status === "failed")).toBe(true);
  });

  it.each(["<script>", "nope", "' OR 1=1 --", ""])("treats unknown status %j as All", async (bad) => {
    await seed(6, ["failed", "timeout"]);
    const res = await getRunsPage(db, 1, bad);
    expect(res.total).toBe(6);
    expect(res.rows).toHaveLength(6);
    expect(res.status).toBeNull();
  });

  it("treats a missing or repeated status as All", async () => {
    await seed(4, ["failed", "timeout"]);
    expect((await getRunsPage(db, 1, undefined)).total).toBe(4);
    expect((await getRunsPage(db, 1, ["failed", "timeout"])).total).toBe(4);
  });

  it("caps the page to the filtered total", async () => {
    // 120 runs, 60 failed -> 2 filtered pages (unfiltered would be 3)
    await seed(120, ["failed", "succeeded"]);
    const last = await getRunsPage(db, Number.MAX_SAFE_INTEGER, "failed");
    expect(last.pageCount).toBe(2);
    expect(last.page).toBe(2);
    expect(last.rows).toHaveLength(10);
  });
});

import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createDb } from "@/db/client";
import { runs } from "@/db/schema";
import { costPerMerged, getTrends, nightsSummary, successRate } from "./trends";

const { db, close } = createDb(process.env.DATABASE_URL!);

beforeEach(async () => {
  await db.delete(runs);
});
afterAll(async () => {
  await close();
});

let n = 0;
async function add(iso: string, o: { status?: string; pr?: number | null; cost?: string; merged?: boolean | null } = {}) {
  n += 1;
  await db.insert(runs).values({
    ticket: `FAC-${n}`,
    prNumber: o.pr === undefined ? null : o.pr,
    status: o.status ?? "succeeded",
    turns: 1,
    minutes: 1,
    costUsd: o.cost ?? "1.0000",
    merged: o.merged ?? null,
    model: "m",
    startedAt: new Date(iso),
    finishedAt: null,
  });
}

describe("successRate", () => {
  it("is 0 with zero runs and never divides by zero", () => {
    expect(successRate(0, 0)).toBe(0);
    expect(Number.isFinite(successRate(0, 0))).toBe(true);
  });
  it("is a percent", () => {
    expect(successRate(1, 4)).toBe(25);
  });
});

describe("costPerMerged", () => {
  it("is null when nothing merged, never Infinity or NaN", () => {
    expect(costPerMerged(5, 0)).toBeNull();
    expect(costPerMerged(0, 0)).toBeNull();
  });
  it("divides cost by merged PRs", () => {
    expect(costPerMerged(6, 3)).toBe(2);
  });
});

describe("getTrends merged", () => {
  it("counts distinct merged PRs and divides the night cost by them", async () => {
    await add("2026-12-12T23:00:00Z", { pr: 7, merged: true, cost: "1.0000" });
    await add("2026-12-13T01:00:00Z", { pr: 7, merged: true, cost: "1.0000" });
    await add("2026-12-13T02:00:00Z", { pr: 8, merged: true, cost: "2.0000" });
    await add("2026-12-13T03:00:00Z", { pr: 9, merged: false, cost: "2.0000" });
    const [t] = await getTrends(db);
    expect(t.merged).toBe(2);
    expect(t.costPerMerged).toBe(3);
  });
  it("has null costPerMerged for a night with runs but none merged", async () => {
    await add("2026-12-12T23:00:00Z", { pr: 7, merged: false });
    const [t] = await getTrends(db);
    expect(t.merged).toBe(0);
    expect(t.costPerMerged).toBeNull();
  });
  it("does not count runs with merged null", async () => {
    await add("2026-12-12T23:00:00Z", { pr: 7, merged: null });
    const [t] = await getTrends(db);
    expect(t.merged).toBe(0);
    expect(t.costPerMerged).toBeNull();
  });
});

describe("nightsSummary", () => {
  it("formats the summary line", () => {
    expect(nightsSummary({ nights: 2, runs: 5, prs: 3, cost: 12.345 })).toBe("2 nights · 5 runs · 3 PRs · $12.35");
  });
});

describe("getTrends night grouping", () => {
  it("returns no nights with no runs", async () => {
    expect(await getTrends(db)).toEqual([]);
  });

  it("keys 5:59 a.m. to the previous evening and 6 p.m. to that evening (winter, EST)", async () => {
    await add("2026-12-12T10:59:00Z"); // 5:59 a.m. EST Dec 12 -> night of Dec 11
    await add("2026-12-12T23:00:00Z"); // 6:00 p.m. EST Dec 12 -> night of Dec 12
    const t = await getTrends(db);
    expect(t.map((x) => [x.night, x.runs])).toEqual([["2026-12-11", 1], ["2026-12-12", 1]]);
  });

  it("handles the spring-forward change (Mar 8 2026, EST -> EDT)", async () => {
    await add("2026-03-08T10:59:00Z"); // 6:59 a.m. EDT: daytime, excluded
    await add("2026-03-08T09:59:00Z"); // 5:59 a.m. EDT -> night of Mar 7
    await add("2026-03-08T22:00:00Z"); // 6:00 p.m. EDT -> night of Mar 8
    await add("2026-03-08T21:59:00Z"); // 5:59 p.m. EDT: daytime, excluded
    const t = await getTrends(db);
    expect(t.map((x) => [x.night, x.runs])).toEqual([["2026-03-07", 1], ["2026-03-08", 1]]);
  });

  it("handles the fall-back change (Nov 1 2026, EDT -> EST)", async () => {
    await add("2026-11-01T09:59:00Z"); // 5:59 a.m. EST -> night of Oct 31
    await add("2026-11-01T23:00:00Z"); // 6:00 p.m. EST -> night of Nov 1
    await add("2026-11-01T22:59:00Z"); // 5:59 p.m. EST: daytime, excluded
    const t = await getTrends(db);
    expect(t.map((x) => [x.night, x.runs])).toEqual([["2026-10-31", 1], ["2026-11-01", 1]]);
  });

  it("aggregates runs, distinct PRs, cost and success per night, handling both status sets", async () => {
    await add("2026-12-12T23:00:00Z", { status: "succeeded", pr: 7, cost: "1.5000" });
    await add("2026-12-13T01:00:00Z", { status: "agent-done", pr: 7, cost: "2.0000" });
    await add("2026-12-13T02:00:00Z", { status: "failed", pr: 8, cost: "0.5000" });
    await add("2026-12-13T03:00:00Z", { status: "timeout", pr: null, cost: "1.0000" });
    const [t] = await getTrends(db);
    expect(t).toEqual({ night: "2026-12-12", runs: 4, prs: 2, cost: 5, successRate: 50, merged: 0, costPerMerged: null });
  });

  it("returns only the last 30 nights that had runs, oldest first", async () => {
    for (let i = 0; i < 35; i++) await add(new Date(Date.UTC(2026, 0, 1 + i, 3)).toISOString());
    const t = await getTrends(db);
    expect(t).toHaveLength(30);
    expect(t[0].night).toBe("2026-01-05");
    expect(t[29].night).toBe("2026-02-03");
  });
});

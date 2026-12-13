import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createDb } from "@/db/client";
import { runs } from "@/db/schema";
import { generateFakeRuns } from "../fake-runs";
import { REPO_URL } from "./latest-run";
import { getLastNight, summarizeRuns } from "./live";

const { db, close } = createDb(process.env.DATABASE_URL!);

beforeEach(async () => {
  await db.delete(runs);
});
afterAll(async () => {
  await close();
});

describe("summarizeRuns", () => {
  it("returns an empty summary for no runs", () => {
    expect(summarizeRuns([])).toEqual({ rows: [], totalMinutes: 0, totalCostUsd: "0.00" });
  });

  it("maps rows, links PRs and totals minutes and cost", () => {
    const [a, b] = generateFakeRuns(2, 5);
    const out = summarizeRuns([
      { ...a, id: 1, ticket: "FAC-1", status: "succeeded", prNumber: 7, minutes: 10, costUsd: "1.2500", finishedAt: null },
      { ...b, id: 2, ticket: "FAC-2", status: "failed", prNumber: null, minutes: 5, costUsd: "2.2600", finishedAt: null },
    ]);
    expect(out.rows).toEqual([
      { ticket: "FAC-1", status: "succeeded", prUrl: `${REPO_URL}/pull/7`, minutes: 10, costUsd: "1.25" },
      { ticket: "FAC-2", status: "failed", prUrl: null, minutes: 5, costUsd: "2.26" },
    ]);
    expect(out.totalMinutes).toBe(15);
    expect(out.totalCostUsd).toBe("3.51");
  });
});

describe("getLastNight", () => {
  it("is empty with no runs", async () => {
    expect((await getLastNight(db, new Date("2026-12-13T12:00:00Z"))).rows).toEqual([]);
  });

  it("includes only runs from the latest nightly window, oldest first", async () => {
    const [a, b, c] = generateFakeRuns(3, 9);
    await db.insert(runs).values([
      { ...a, ticket: "FAC-OLD", startedAt: new Date("2026-12-11T06:30:00Z") },
      { ...b, ticket: "FAC-B", startedAt: new Date("2026-12-13T06:40:00Z") },
      { ...c, ticket: "FAC-A", startedAt: new Date("2026-12-13T06:25:00Z") },
    ]);
    const out = await getLastNight(db, new Date("2026-12-13T12:00:00Z"));
    expect(out.rows.map((r) => r.ticket)).toEqual(["FAC-A", "FAC-B"]);
  });
});

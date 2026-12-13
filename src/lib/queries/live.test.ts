import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDb } from "@/db/client";
import { replaceRuns } from "@/lib/runs";
import { getLastNight, summarize } from "./live";

const base = { turns: 1, model: "m", finishedAt: null };
const { db, close } = createDb(process.env.DATABASE_URL ?? "");
afterAll(() => close());

describe("getLastNight", () => {
  beforeAll(() => replaceRuns(db, []));

  it("returns empty with zero totals when there are no runs", async () => {
    const res = await getLastNight(db);
    expect(res.runs).toEqual([]);
    expect(res.totals).toEqual({ minutes: 0, costUsd: 0 });
  });

  it("returns only the latest night's runs with totals", async () => {
    await replaceRuns(db, [
      { ...base, ticket: "FAC-1", status: "succeeded", minutes: 10, costUsd: "1.5000", prNumber: 7, startedAt: new Date("2026-12-10T06:00:00Z") },
      { ...base, ticket: "FAC-2", status: "failed", minutes: 20, costUsd: "2.2500", prNumber: null, startedAt: new Date("2026-12-12T06:00:00Z") },
      { ...base, ticket: "FAC-3", status: "succeeded", minutes: 5, costUsd: "0.2500", prNumber: 9, startedAt: new Date("2026-12-12T07:00:00Z") },
    ]);
    const res = await getLastNight(db);
    expect(res.runs.map((r) => r.ticket)).toEqual(["FAC-2", "FAC-3"]);
    expect(res.totals).toEqual({ minutes: 25, costUsd: 2.5 });
  });
});

describe("summarize", () => {
  it("sums minutes and cost", () => {
    expect(summarize([{ minutes: 1, costUsd: "0.1000" }, { minutes: 2, costUsd: "0.2000" }])).toEqual({ minutes: 3, costUsd: 0.3 });
  });
});

import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createDb } from "@/db/client";
import { runs } from "@/db/schema";
import { generateFakeRuns } from "../fake-runs";
import { formatAvgCostPerPr, getHomeStats, lastNightDate } from "./home";

const { db, close } = createDb(process.env.DATABASE_URL!);

beforeEach(async () => {
  await db.delete(runs);
});
afterAll(async () => {
  await close();
});

describe("lastNightDate", () => {
  it("uses today's evening after 6 p.m. Detroit", () => {
    expect(lastNightDate(new Date("2026-12-13T00:30:00Z"))).toBe("2026-12-12"); // 7:30 p.m. EST on the 12th
  });
  it("uses the previous evening in the morning and daytime", () => {
    expect(lastNightDate(new Date("2026-12-13T15:00:00Z"))).toBe("2026-12-12"); // 10 a.m. EST on the 13th
  });
  it("handles daylight saving time", () => {
    expect(lastNightDate(new Date("2026-07-02T22:30:00Z"))).toBe("2026-07-02"); // 6:30 p.m. EDT
    expect(lastNightDate(new Date("2026-07-02T21:30:00Z"))).toBe("2026-07-01"); // 5:30 p.m. EDT
  });
});

describe("formatAvgCostPerPr", () => {
  it("shows a dash when there are no PRs", () => {
    expect(formatAvgCostPerPr(5, 0)).toBe("—");
  });
  it("formats with 2 decimals", () => {
    expect(formatAvgCostPerPr(10, 4)).toBe("2.50");
  });
});

describe("getHomeStats", () => {
  const now = new Date("2026-12-13T15:00:00Z");

  it("returns zeros and a dash with no runs", async () => {
    const s = await getHomeStats(db, now);
    expect(s).toMatchObject({ runs: 0, prs: 0, totalCost: "0.00", avgCostPerPr: "—" });
    expect(s.lastNight).toEqual({ date: "2026-12-12", runs: 0 });
    expect(s.latestTicket).toBeNull();
  });

  it("counts runs, PRs, cost and last-night runs", async () => {
    const [a] = generateFakeRuns(1, 5);
    const base = { ...a, status: "succeeded", turns: 1, minutes: 1, finishedAt: null };
    await db.insert(runs).values([
      { ...base, ticket: "FAC-1", prNumber: 10, costUsd: "1.0000", startedAt: new Date("2026-12-13T03:00:00Z") }, // 10 p.m. EST: in window
      { ...base, ticket: "FAC-2", prNumber: null, costUsd: "2.0000", startedAt: new Date("2026-12-12T22:59:00Z") }, // 5:59 p.m.: out
      { ...base, ticket: "FAC-3", prNumber: 11, costUsd: "3.0000", startedAt: new Date("2026-12-13T10:59:00Z") }, // 5:59 a.m.: in
      { ...base, ticket: "FAC-4", prNumber: 12, costUsd: "0.0050", startedAt: new Date("2026-12-13T11:00:00Z") }, // 6:00 a.m.: out
    ]);
    const s = await getHomeStats(db, now);
    expect(s.runs).toBe(4);
    expect(s.prs).toBe(3);
    expect(s.totalCost).toBe("6.01");
    expect(s.avgCostPerPr).toBe("2.00");
    expect(s.lastNight).toEqual({ date: "2026-12-12", runs: 2 });
    expect(s.latestTicket).toBe("FAC-4");
  });
});

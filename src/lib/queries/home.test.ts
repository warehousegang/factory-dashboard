import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createDb } from "@/db/client";
import { runs } from "@/db/schema";
import { formatUsd, getHomeStats, lastNightWindow } from "./home";

// Integration tests: need Postgres at DATABASE_URL with migrations applied.
const { db, close } = createDb(process.env.DATABASE_URL!);

beforeEach(async () => {
  await db.delete(runs);
});

afterAll(async () => {
  await close();
});

const base = { turns: 1, minutes: 1, model: "m", status: "succeeded" };

describe("lastNightWindow", () => {
  it("uses the window that started the previous evening before 6 a.m. Detroit", () => {
    // 2026-12-13 08:00Z = 03:00 EST -> window 12-12 18:00 EST .. 12-13 06:00 EST
    const w = lastNightWindow(new Date("2026-12-13T08:00:00Z"));
    expect(w.start.toISOString()).toBe("2026-12-12T23:00:00.000Z");
    expect(w.end.toISOString()).toBe("2026-12-13T11:00:00.000Z");
    expect(w.date).toBe("2026-12-12");
  });

  it("uses tonight's window after 6 p.m. and keeps the last one during the day", () => {
    expect(lastNightWindow(new Date("2026-12-13T23:30:00Z")).date).toBe("2026-12-13"); // 18:30 EST
    expect(lastNightWindow(new Date("2026-12-13T17:00:00Z")).date).toBe("2026-12-12"); // 12:00 EST
  });

  it("handles daylight saving time (EDT, UTC-4)", () => {
    const w = lastNightWindow(new Date("2026-07-02T12:00:00Z"));
    expect(w.start.toISOString()).toBe("2026-07-01T22:00:00.000Z");
    expect(w.end.toISOString()).toBe("2026-07-02T10:00:00.000Z");
  });
});

describe("formatUsd", () => {
  it("formats with 2 decimals", () => {
    expect(formatUsd(1234.5)).toBe("$1,234.50");
  });
});

describe("getHomeStats", () => {
  const now = new Date("2026-12-13T17:00:00Z"); // window: 12-12T23:00Z .. 12-13T11:00Z

  it("returns zeros and a dash for an empty table", async () => {
    const s = await getHomeStats(db, now);
    expect(s).toMatchObject({ runs: 0, prs: 0, totalCost: "$0.00", avgCostPerPr: "—" });
    expect(s.lastNight.runs).toBe(0);
    expect(s.lastNight.date).toBe("2026-12-12");
  });

  it("shows a dash when there are runs but no PRs", async () => {
    await db.insert(runs).values({ ...base, ticket: "FAC-1", prNumber: null, costUsd: "2.0000", startedAt: now });
    const s = await getHomeStats(db, now);
    expect(s).toMatchObject({ runs: 1, prs: 0, totalCost: "$2.00", avgCostPerPr: "—" });
  });

  it("counts runs, distinct PRs, cost, average and last night", async () => {
    await db.insert(runs).values([
      { ...base, ticket: "FAC-1", prNumber: 5, costUsd: "1.0000", startedAt: new Date("2026-12-12T20:00:00Z") }, // before window
      { ...base, ticket: "FAC-2", prNumber: 6, costUsd: "2.0000", startedAt: new Date("2026-12-13T01:00:00Z") }, // in window
      { ...base, ticket: "FAC-2", prNumber: 6, costUsd: "3.0000", startedAt: new Date("2026-12-13T02:00:00Z") }, // in window, same PR
      { ...base, ticket: "FAC-3", prNumber: null, costUsd: "0.0000", startedAt: new Date("2026-12-13T04:00:00Z") }, // in window
      { ...base, ticket: "FAC-4", prNumber: 7, costUsd: "0.5000", startedAt: new Date("2026-12-13T12:00:00Z") }, // after window
    ]);
    const s = await getHomeStats(db, now);
    expect(s.runs).toBe(5);
    expect(s.prs).toBe(3);
    expect(s.totalCost).toBe("$6.50");
    expect(s.avgCostPerPr).toBe("$2.17");
    expect(s.lastNight.runs).toBe(3);
  });
});

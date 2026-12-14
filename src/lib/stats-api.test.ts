import { describe, expect, it } from "vitest";
import type { HomeStats } from "./queries/home";
import { CORS_HEADERS, buildStatsResponse, shapeStats } from "./stats-api";

const stats: HomeStats = {
  runs: 12,
  prs: 4,
  totalCost: "10.50",
  avgCostPerPr: "2.63",
  lastNight: { date: "2026-12-13", runs: 3 },
  latestTicket: "FAC-44",
};
const now = new Date("2026-12-14T10:00:00Z");

describe("shapeStats", () => {
  it("shapes numbers and money fields", () => {
    expect(shapeStats(stats, now)).toEqual({
      runs: 12,
      prs: 4,
      totalCostUsd: 10.5,
      avgCostPerPrUsd: 2.63,
      lastNight: { date: "2026-12-13", runs: 3 },
      latestTicket: "FAC-44",
      generatedAt: "2026-12-14T10:00:00.000Z",
    });
  });

  it("gives avgCostPerPrUsd null with zero PRs", () => {
    const out = shapeStats({ ...stats, prs: 0, totalCost: "0.00", avgCostPerPr: "—", latestTicket: null }, now);
    expect(out.avgCostPerPrUsd).toBeNull();
    expect(out.totalCostUsd).toBe(0);
    expect(out.latestTicket).toBeNull();
  });
});

describe("buildStatsResponse", () => {
  it("returns 200 with cache and CORS headers", async () => {
    const res = await buildStatsResponse(async () => stats, now);
    expect(res.status).toBe(200);
    expect(res.headers["Content-Type"]).toBe("application/json");
    expect(res.headers["Cache-Control"]).toBe("public, s-maxage=300, stale-while-revalidate=600");
    expect(res.headers["Access-Control-Allow-Origin"]).toBe("https://thomashoward.dev");
    expect((res.body as { runs: number }).runs).toBe(12);
  });

  it("maps a database error to 503 without details", async () => {
    const res = await buildStatsResponse(async () => {
      throw new Error("connection refused: postgres://user:secret@host/db");
    }, now);
    expect(res.status).toBe(503);
    expect(res.body).toEqual({ error: "unavailable" });
    expect(JSON.stringify(res)).not.toContain("secret");
    expect(res.headers["Cache-Control"]).toBe("no-store");
  });

  it("never uses a wildcard origin", () => {
    expect(CORS_HEADERS["Access-Control-Allow-Origin"]).not.toBe("*");
  });
});

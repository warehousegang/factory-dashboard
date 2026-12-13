import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createDb } from "@/db/client";
import { runs } from "@/db/schema";
import { generateFakeRuns } from "../fake-runs";
import { PAGE_SIZE, formatCost, formatFinishedAt, getRunsPage, parsePage, prUrl } from "./runs";

const { db, close } = createDb(process.env.DATABASE_URL!);

beforeEach(async () => {
  await db.delete(runs);
});

afterAll(async () => {
  await close();
});

describe("getRunsPage", () => {
  it("returns an empty page when there are no runs", async () => {
    expect(await getRunsPage(db, 1)).toEqual({ rows: [], page: 1, hasNext: false, hasPrevious: false });
  });

  it("orders newest first and paginates 50 per page", async () => {
    const base = generateFakeRuns(PAGE_SIZE + 5, 3);
    await db.insert(runs).values(base.map((r, i) => ({ ...r, startedAt: new Date(Date.UTC(2026, 0, 1, i)) })));
    const p1 = await getRunsPage(db, 1);
    expect(p1.rows).toHaveLength(PAGE_SIZE);
    expect(p1.hasNext).toBe(true);
    expect(p1.hasPrevious).toBe(false);
    expect(p1.rows[0].startedAt.getTime()).toBeGreaterThan(p1.rows[1].startedAt.getTime());
    const p2 = await getRunsPage(db, 2);
    expect(p2.rows).toHaveLength(5);
    expect(p2.hasNext).toBe(false);
    expect(p2.hasPrevious).toBe(true);
  });
});

describe("parsePage", () => {
  it("defaults to 1 for missing or invalid input", () => {
    expect(parsePage(undefined)).toBe(1);
    expect(parsePage("0")).toBe(1);
    expect(parsePage("abc")).toBe(1);
    expect(parsePage("-3")).toBe(1);
  });
  it("parses valid pages", () => {
    expect(parsePage("4")).toBe(4);
  });
});

describe("formatting", () => {
  it("formats cost with 2 decimals", () => {
    expect(formatCost("3.14159")).toBe("$3.14");
    expect(formatCost("0.0000")).toBe("$0.00");
  });
  it("formats finished at in America/Detroit", () => {
    expect(formatFinishedAt(new Date("2026-01-15T17:30:00Z"))).toBe("2026-01-15 12:30 EST");
    expect(formatFinishedAt(new Date("2026-07-15T17:30:00Z"))).toBe("2026-07-15 13:30 EDT");
    expect(formatFinishedAt(null)).toBe("—");
  });
  it("builds PR urls", () => {
    expect(prUrl(12)).toBe("https://github.com/warehousegang/factory-dashboard/pull/12");
  });
});

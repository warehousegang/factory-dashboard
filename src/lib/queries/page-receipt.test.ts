import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createDb } from "@/db/client";
import { runs } from "@/db/schema";
import { generateFakeRuns } from "../fake-runs";
import { getPageReceiptForRoute } from "./page-receipt";

const { db, close } = createDb(process.env.DATABASE_URL!);
beforeEach(async () => {
  await db.delete(runs);
});
afterAll(async () => {
  await close();
});

const base = generateFakeRuns(1, 1)[0];
const mk = (ticket: string, prNumber: number, over: Record<string, unknown> = {}) => ({
  ...base,
  id: undefined,
  ticket,
  prNumber,
  startedAt: new Date("2026-12-01T00:00:00Z"),
  finishedAt: null,
  costUsd: "1.2500",
  merged: true,
  mergedAt: new Date("2026-12-02T10:00:00Z"),
  ...over,
});
const files = async (n: number) => (n === 7 ? ["src/app/trends/page.tsx"] : ["README.md"]);

describe("getPageReceiptForRoute", () => {
  it("returns the receipt of the merged run that touched the route", async () => {
    await db.insert(runs).values([mk("FAC-1", 7)] as never);
    const r = await getPageReceiptForRoute(db, "/trends", files);
    expect(r).toMatchObject({ ticket: "FAC-1", prNumber: 7, costUsd: "1.2500" });
    expect(await getPageReceiptForRoute(db, "/other", files)).toBeNull();
  });

  it("returns null when every fetchFiles call returns null or throws", async () => {
    await db.insert(runs).values([mk("FAC-1", 7), mk("FAC-2", 8, { startedAt: new Date("2026-12-03T00:00:00Z") })] as never);
    expect(await getPageReceiptForRoute(db, "/trends", async () => null)).toBeNull();
    expect(
      await getPageReceiptForRoute(db, "/trends", async () => {
        throw new Error("rate limited");
      }),
    ).toBeNull();
  });

  it("returns null when runs have merged = null or false", async () => {
    await db.insert(runs).values([
      mk("FAC-1", 7, { merged: null, mergedAt: null }),
      mk("FAC-2", 7, { merged: false, startedAt: new Date("2026-12-03T00:00:00Z") }),
    ] as never);
    expect(await getPageReceiptForRoute(db, "/trends", files)).toBeNull();
  });
});

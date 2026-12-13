import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createDb } from "@/db/client";
import { runs } from "@/db/schema";
import { getRunDetail, parseRunId, prTitleOrFallback } from "./run-detail";

const { db, close } = createDb(process.env.DATABASE_URL!);

beforeEach(async () => {
  await db.delete(runs);
});
afterAll(async () => {
  await close();
});

const base = { status: "agent-done", turns: 5, minutes: 7, costUsd: "1.2345", model: "m" };

describe("parseRunId", () => {
  it("accepts plain positive ints", () => {
    expect(parseRunId("12")).toBe(12);
  });
  it.each(["abc", "-1", "0", "1e20", "1.5", "", " 3", "99999999999999999999", "2147483648"])("rejects %j", (v) => {
    expect(parseRunId(v)).toBeNull();
  });
});

describe("getRunDetail", () => {
  it("returns null for an id not in the table", async () => {
    expect(await getRunDetail(db, parseRunId("9999999")!)).toBeNull();
  });

  it("returns the run and other runs of the same ticket, newest first", async () => {
    const rows = await db
      .insert(runs)
      .values([
        { ...base, ticket: "FAC-1", startedAt: new Date("2026-01-01T00:00:00Z") },
        { ...base, ticket: "FAC-1", startedAt: new Date("2026-01-03T00:00:00Z") },
        { ...base, ticket: "FAC-1", startedAt: new Date("2026-01-02T00:00:00Z") },
        { ...base, ticket: "FAC-2", startedAt: new Date("2026-01-04T00:00:00Z") },
      ])
      .returning();
    const detail = await getRunDetail(db, rows[0].id);
    expect(detail!.run.ticket).toBe("FAC-1");
    expect(detail!.others.map((r) => r.id)).toEqual([rows[1].id, rows[2].id]);
  });

  it("has no others for a single run", async () => {
    const [r] = await db.insert(runs).values({ ...base, ticket: "FAC-9", startedAt: new Date() }).returning();
    expect((await getRunDetail(db, r.id))!.others).toEqual([]);
  });
});

describe("prTitleOrFallback", () => {
  it("uses the fetched title or falls back", () => {
    expect(prTitleOrFallback(7, new Map([[7, "Hello"]]))).toBe("Hello");
    expect(prTitleOrFallback(7, new Map())).toBe("PR #7");
  });
});

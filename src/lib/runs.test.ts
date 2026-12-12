import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createDb } from "@/db/client";
import { runs } from "@/db/schema";
import { generateFakeRuns } from "./fake-runs";
import { getLatestRun, replaceRuns } from "./runs";

// Integration tests: need Postgres at DATABASE_URL with migrations applied.
const { db, close } = createDb(process.env.DATABASE_URL!);

beforeEach(async () => {
  await db.delete(runs);
});

afterAll(async () => {
  await close();
});

describe("getLatestRun", () => {
  it("returns null when the table is empty", async () => {
    expect(await getLatestRun(db)).toBeNull();
  });

  it("returns the run with the latest started_at", async () => {
    const [a, b] = generateFakeRuns(2, 7);
    await db.insert(runs).values([
      { ...a, ticket: "FAC-10", startedAt: new Date("2026-01-01T00:00:00Z") },
      { ...b, ticket: "FAC-11", startedAt: new Date("2026-02-01T00:00:00Z") },
    ]);
    const latest = await getLatestRun(db);
    expect(latest?.ticket).toBe("FAC-11");
  });

  it("returns the only run when there is one", async () => {
    const [a] = generateFakeRuns(1, 3);
    await db.insert(runs).values({ ...a, ticket: "FAC-12" });
    const latest = await getLatestRun(db);
    expect(latest?.ticket).toBe("FAC-12");
  });
});

describe("replaceRuns", () => {
  it("clears existing rows and inserts the given ones", async () => {
    await replaceRuns(db, generateFakeRuns(3, 1));
    await replaceRuns(db, generateFakeRuns(5, 2));
    expect(await db.$count(runs)).toBe(5);
  });

  it("handles an empty list", async () => {
    await replaceRuns(db, generateFakeRuns(3, 1));
    await replaceRuns(db, []);
    expect(await db.$count(runs)).toBe(0);
  });
});

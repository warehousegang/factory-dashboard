import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createDb } from "@/db/client";
import { runs, type NewRun } from "@/db/schema";
import { getRecords } from "./records";

const { db, close } = createDb(process.env.DATABASE_URL!);

beforeEach(async () => {
  await db.delete(runs);
});
afterAll(async () => {
  await close();
});

let n = 0;
async function add(o: Partial<NewRun> = {}) {
  n += 1;
  const [row] = await db
    .insert(runs)
    .values({
      ticket: `FAC-${n}`,
      prNumber: null,
      status: "succeeded",
      turns: 1,
      minutes: 1,
      costUsd: "1.0000",
      model: "m",
      startedAt: new Date(Date.UTC(2026, 0, 1, 0, n)),
      finishedAt: null,
      ...o,
    })
    .returning({ id: runs.id });
  return row.id;
}

describe("getRecords", () => {
  it("empty table: no throw, every record null, linesShipped 0", async () => {
    expect(await getRecords(db)).toEqual({
      cheapestMerged: null,
      priciest: null,
      fastest: null,
      mostTurns: null,
      firstTryRate: { rate: null, merged: 0, firstTry: 0 },
      linesShipped: 0,
    });
  });

  it("no merged run: cheapestMerged null, rate null, linesShipped 0", async () => {
    await add({ merged: null, linesChanged: 50 });
    await add({ merged: false, linesChanged: 70 });
    const r = await getRecords(db);
    expect(r.cheapestMerged).toBeNull();
    expect(r.firstTryRate).toEqual({ rate: null, merged: 0, firstTry: 0 });
    expect(r.linesShipped).toBe(0);
    expect(r.priciest).not.toBeNull();
  });

  it("a merged run with null linesChanged adds 0", async () => {
    await add({ merged: true, linesChanged: null });
    await add({ merged: true, linesChanged: 40 });
    await add({ merged: false, linesChanged: 900 });
    expect((await getRecords(db)).linesShipped).toBe(40);
  });

  it("linesShipped is 0 when the only merged run has null lines", async () => {
    await add({ merged: true, linesChanged: null });
    const r = await getRecords(db);
    expect(r.linesShipped).toBe(0);
    expect(Number.isNaN(r.linesShipped)).toBe(false);
  });

  it("computes each record", async () => {
    const a = await add({ ticket: "A", merged: true, costUsd: "3.0000", turns: 5, minutes: 30, prNumber: 1, linesChanged: 10, autofixRounds: 0 });
    const b = await add({ ticket: "B", merged: true, costUsd: "0.5000", turns: 9, minutes: 20, prNumber: 2, linesChanged: 20, autofixRounds: 2 });
    const c = await add({ ticket: "C", merged: false, costUsd: "9.0000", turns: 2, minutes: 5, prNumber: 3, status: "failed" });
    const d = await add({ ticket: "D", merged: null, costUsd: "0.1000", turns: 3, minutes: 2, prNumber: null });
    const e = await add({ ticket: "E", merged: null, costUsd: "2.0000", turns: 1, minutes: 7, prNumber: 4, status: "agent-done" });
    expect(await getRecords(db)).toEqual({
      cheapestMerged: { runId: b, ticket: "B", value: 0.5 },
      priciest: { runId: c, ticket: "C", value: 9 },
      fastest: { runId: e, ticket: "E", value: 7 },
      mostTurns: { runId: b, ticket: "B", value: 9 },
      firstTryRate: { rate: 0.5, merged: 2, firstTry: 1 },
      linesShipped: 30,
    });
    void a; void d;
  });

  it("ties go to the earliest startedAt", async () => {
    const late = await add({ ticket: "LATE", merged: true, costUsd: "1.0000", turns: 4, minutes: 3, prNumber: 1, startedAt: new Date("2026-02-02T00:00:00Z") });
    const early = await add({ ticket: "EARLY", merged: true, costUsd: "1.0000", turns: 4, minutes: 3, prNumber: 2, startedAt: new Date("2026-02-01T00:00:00Z") });
    const r = await getRecords(db);
    for (const rec of [r.cheapestMerged, r.priciest, r.fastest, r.mostTurns]) {
      expect(rec?.runId).toBe(early);
    }
    expect(late).not.toBe(early);
  });

  it("ties on value and startedAt go to the lowest id", async () => {
    const at = new Date("2026-03-01T00:00:00Z");
    const first = await add({ ticket: "X1", merged: true, turns: 4, startedAt: at });
    await add({ ticket: "X2", merged: true, turns: 4, startedAt: at });
    expect((await getRecords(db)).mostTurns?.runId).toBe(first);
  });

  it("fastest ignores runs without a PR or with other statuses", async () => {
    await add({ minutes: 1, prNumber: null });
    await add({ minutes: 2, prNumber: 5, status: "failed" });
    const ok = await add({ minutes: 9, prNumber: 6, status: "succeeded" });
    expect((await getRecords(db)).fastest?.runId).toBe(ok);
  });
});

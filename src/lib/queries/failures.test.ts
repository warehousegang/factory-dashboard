import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createDb } from "@/db/client";
import { type NewRun, runs } from "@/db/schema";
import {
  FAILURE_STATUSES,
  MAX_ROWS_PER_STATUS,
  STATUS_EXPLANATIONS,
  formatPercent,
  getFailures,
  summaryLine,
} from "./failures";

const { db, close } = createDb(process.env.DATABASE_URL!);

beforeEach(async () => {
  await db.delete(runs);
});
afterAll(async () => {
  await close();
});

function run(i: number, status: string, over: Partial<NewRun> = {}): NewRun {
  return {
    ticket: `FAC-${i}`,
    prNumber: null,
    status,
    turns: 3,
    minutes: 10,
    costUsd: "1.5000",
    model: "m",
    startedAt: new Date(Date.UTC(2026, 0, 1, 0, i)),
    finishedAt: null,
    ...over,
  };
}

describe("constants", () => {
  it("lists exactly failed, timeout and no-changes", () => {
    expect([...FAILURE_STATUSES]).toEqual(["failed", "timeout", "no-changes"]);
  });
  it("explains each status", () => {
    expect(STATUS_EXPLANATIONS.failed).toBe("The agent stopped with an error before finishing.");
    expect(STATUS_EXPLANATIONS.timeout).toBe("The agent ran out of its 24-minute limit.");
    expect(STATUS_EXPLANATIONS["no-changes"]).toBe("The agent finished without changing any code.");
  });
});

describe("formatPercent", () => {
  it("never divides by zero", () => {
    expect(formatPercent(0, 0)).toBe("0.0");
  });
  it("rounds to one decimal", () => {
    expect(formatPercent(1, 3)).toBe("33.3");
    expect(formatPercent(2, 2)).toBe("100.0");
  });
});

describe("summaryLine", () => {
  it("formats the headline", () => {
    expect(summaryLine(3, 8, 12.5)).toBe("3 of 8 runs failed (37.5%), costing $12.50.");
  });
});

describe("getFailures", () => {
  it("is empty with no runs", async () => {
    expect(await getFailures(db)).toMatchObject({ total: 0, failed: 0, cost: 0, sections: [] });
  });

  it("never counts agent-done or succeeded runs", async () => {
    await db.insert(runs).values([
      run(1, "agent-done"),
      run(2, "succeeded"),
      run(3, "queued"),
      run(4, "running"),
      run(5, "failed", { costUsd: "2.2500" }),
      run(6, "timeout", { costUsd: "3.0000" }),
      run(7, "no-changes", { costUsd: "0.5000" }),
    ]);
    const r = await getFailures(db);
    expect(r.total).toBe(7);
    expect(r.failed).toBe(3);
    expect(r.cost).toBeCloseTo(5.75);
    expect(r.sections.map((s) => s.status)).toEqual(["failed", "timeout", "no-changes"]);
    const tickets = r.sections.flatMap((s) => s.rows.map((x) => x.ticket));
    expect(tickets.sort()).toEqual(["FAC-5", "FAC-6", "FAC-7"]);
  });

  it("has no failures when every run is good", async () => {
    await db.insert(runs).values([run(1, "agent-done"), run(2, "succeeded")]);
    const r = await getFailures(db);
    expect(r).toMatchObject({ total: 2, failed: 0, sections: [] });
  });

  it("orders newest first and caps rows with a remainder", async () => {
    const n = MAX_ROWS_PER_STATUS + 5;
    await db.insert(runs).values(Array.from({ length: n }, (_, i) => run(i, "failed")));
    const r = await getFailures(db);
    const s = r.sections[0];
    expect(s.count).toBe(n);
    expect(s.rows).toHaveLength(MAX_ROWS_PER_STATUS);
    expect(s.more).toBe(5);
    expect(s.rows[0].ticket).toBe(`FAC-${n - 1}`);
  });
});

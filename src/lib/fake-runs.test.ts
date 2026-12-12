import { describe, expect, it } from "vitest";
import { RUN_STATUSES, generateFakeRuns } from "./fake-runs";

describe("generateFakeRuns", () => {
  it("returns the requested number of runs", () => {
    expect(generateFakeRuns(25, 1)).toHaveLength(25);
    expect(generateFakeRuns(0, 1)).toHaveLength(0);
  });

  it("is deterministic for the same seed", () => {
    expect(generateFakeRuns(10, 42)).toEqual(generateFakeRuns(10, 42));
  });

  it("differs for different seeds", () => {
    expect(generateFakeRuns(10, 1)).not.toEqual(generateFakeRuns(10, 2));
  });

  it("produces valid rows for many seeds", () => {
    for (let seed = 0; seed < 200; seed++) {
      for (const run of generateFakeRuns(20, seed)) {
        expect(run.ticket).toMatch(/^FAC-\d+$/);
        expect(RUN_STATUSES).toContain(run.status);
        expect(run.turns).toBeGreaterThanOrEqual(0);
        expect(run.minutes).toBeGreaterThanOrEqual(0);
        expect(Number(run.costUsd)).toBeGreaterThanOrEqual(0);
        expect(run.costUsd).toMatch(/^\d+\.\d{4}$/);
        expect(run.model.length).toBeGreaterThan(0);
        const unfinished = run.status === "queued" || run.status === "running";
        if (unfinished) {
          expect(run.finishedAt).toBeNull();
        } else {
          expect(run.finishedAt).not.toBeNull();
          expect(run.finishedAt!.getTime()).toBeGreaterThanOrEqual(run.startedAt.getTime());
        }
        if (run.prNumber !== null) expect(run.prNumber).toBeGreaterThan(0);
      }
    }
  });
});

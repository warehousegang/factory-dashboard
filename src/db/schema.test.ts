import { getTableColumns, getTableName } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { runs } from "./schema";

describe("runs table", () => {
  it("is named runs", () => {
    expect(getTableName(runs)).toBe("runs");
  });

  it("has exactly the columns listed in FAC-1 (plus id)", () => {
    const names = Object.values(getTableColumns(runs)).map((c) => c.name).sort();
    expect(names).toEqual(
      [
        "id",
        "ticket",
        "pr_number",
        "status",
        "turns",
        "minutes",
        "cost_usd",
        "model",
        "started_at",
        "finished_at",
        "merged",
        "merged_at",
        "review_conclusion",
        "autofix_rounds",
        "lines_changed",
      ].sort(),
    );
  });

  it("allows finished_at and pr_number to be null, requires the rest", () => {
    const cols = getTableColumns(runs);
    expect(cols.finishedAt.notNull).toBe(false);
    expect(cols.prNumber.notNull).toBe(false);
    for (const c of [cols.ticket, cols.status, cols.turns, cols.minutes, cols.costUsd, cols.model, cols.startedAt]) {
      expect(c.notNull).toBe(true);
    }
  });
});

describe("FAC-10. PR outcome columns", () => {
  it("are nullable, typed, and autofix_rounds defaults to 0", () => {
    const c = getTableColumns(runs);
    for (const col of [c.merged, c.mergedAt, c.reviewConclusion, c.autofixRounds, c.linesChanged]) {
      expect(col.notNull, col.name).toBe(false);
    }
    expect([c.merged.columnType, c.mergedAt.columnType, c.reviewConclusion.columnType]).toEqual(["PgBoolean", "PgTimestamp", "PgText"]);
    expect([c.autofixRounds.columnType, c.linesChanged.columnType]).toEqual(["PgInteger", "PgInteger"]);
    expect(c.autofixRounds.default).toBe(0);
  });
});

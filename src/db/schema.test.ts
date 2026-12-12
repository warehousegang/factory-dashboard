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

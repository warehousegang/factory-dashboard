import { describe, expect, it } from "vitest";
import {
  changelogFilterHref,
  changelogFilterOptions,
  filterChangelog,
  parseChangelogFilters,
} from "./changelog-filter";
import { type Changelog, type ChangelogCard, summaryLine } from "./queries/changelog";

function card(over: Partial<ChangelogCard>): ChangelogCard {
  return {
    ticket: "FAC-1",
    prNumber: 1,
    title: "t",
    prUrl: "https://example.com/pull/1",
    status: "success",
    model: "opus",
    minutes: 5,
    cost: "1.00",
    outcome: "merged" as ChangelogCard["outcome"],
    ...over,
  };
}

function sample(): Changelog {
  return {
    runCount: 4,
    totalCostUsd: 7,
    nights: [
      {
        night: "2026-03-02",
        cards: [
          card({ prNumber: 4, status: "success", model: "opus", cost: "1.00" }),
          card({ prNumber: 3, status: "failed", model: "sonnet", cost: "2.00" }),
        ],
      },
      {
        night: "2026-03-01",
        cards: [
          card({ prNumber: 2, status: "success", model: "sonnet", cost: "1.50" }),
          card({ prNumber: 1, status: "failed", model: "opus", cost: "2.50" }),
        ],
      },
    ],
  };
}

const none = { status: null, model: null, night: null };

describe("parseChangelogFilters", () => {
  it("reads string values and defaults missing ones to null", () => {
    expect(parseChangelogFilters({ status: "failed", model: "opus" })).toEqual({
      status: "failed",
      model: "opus",
      night: null,
    });
  });
  it("uses the first element of an array", () => {
    expect(parseChangelogFilters({ status: ["a", "b"] }).status).toBe("a");
  });
  it("turns empty and whitespace-only values into null", () => {
    expect(parseChangelogFilters({ status: "", model: "   ", night: [] })).toEqual(none);
    expect(parseChangelogFilters({ status: ["  ", "b"] }).status).toBeNull();
  });
});

describe("filterChangelog", () => {
  it("returns everything with no filters", () => {
    expect(filterChangelog(sample(), none)).toEqual(sample());
  });
  it("keeps cards matching every non-null filter and drops empty nights", () => {
    const r = filterChangelog(sample(), { status: "success", model: "sonnet", night: null });
    expect(r.nights).toHaveLength(1);
    expect(r.nights[0].night).toBe("2026-03-01");
    expect(r.nights[0].cards.map((c) => c.prNumber)).toEqual([2]);
    const byNight = filterChangelog(sample(), { ...none, night: "2026-03-02" });
    expect(byNight.nights.map((n) => n.night)).toEqual(["2026-03-02"]);
  });
  it("recomputes runCount and totalCostUsd so summaryLine describes the view", () => {
    const r = filterChangelog(sample(), { ...none, status: "failed" });
    expect(r.runCount).toBe(2);
    expect(r.totalCostUsd).toBeCloseTo(4.5);
    expect(summaryLine(r)).toBe("2 runs across 2 nights, $4.50 total.");
  });
  it("does not modify its input", () => {
    const input = sample();
    const frozen = structuredClone(input);
    filterChangelog(input, { status: "failed", model: "opus", night: "2026-03-01" });
    expect(input).toEqual(frozen);
  });
  it("returns an empty view for a filter that matches nothing", () => {
    const r = filterChangelog(sample(), { ...none, status: "nope" });
    expect(r).toEqual({ nights: [], runCount: 0, totalCostUsd: 0 });
  });
  it("matches nothing for a night that is not YYYY-MM-DD", () => {
    for (const night of ["2026-3-1", "yesterday", "2026-03-01x", "20260301"]) {
      expect(filterChangelog(sample(), { ...none, night }).runCount).toBe(0);
    }
  });
});

describe("changelogFilterOptions", () => {
  it("returns sorted distinct statuses, models and nights", () => {
    expect(changelogFilterOptions(sample())).toEqual({
      statuses: ["failed", "success"],
      models: ["opus", "sonnet"],
      nights: ["2026-03-01", "2026-03-02"],
    });
  });
  it("returns empty lists for an empty changelog", () => {
    expect(changelogFilterOptions({ nights: [], runCount: 0, totalCostUsd: 0 })).toEqual({
      statuses: [],
      models: [],
      nights: [],
    });
  });
});

describe("changelogFilterHref", () => {
  it("returns /changelog with no filters", () => {
    expect(changelogFilterHref(none)).toBe("/changelog");
  });
  it("includes only the set keys, URL-encoded", () => {
    expect(changelogFilterHref({ status: "a b", model: null, night: "2026-03-01" })).toBe(
      "/changelog?status=a%20b&night=2026-03-01",
    );
    expect(changelogFilterHref({ status: "x&y", model: "m", night: null })).toBe("/changelog?status=x%26y&model=m");
  });
});

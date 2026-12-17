import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createDb } from "@/db/client";
import { runs } from "@/db/schema";
import { generateFakeRuns } from "../fake-runs";
import { REPO_URL } from "./latest-run";
import { buildChangelog, changelogHeadline, getChangelog, nightKey, summaryLine } from "./changelog";

const { db, close } = createDb(process.env.DATABASE_URL!);
beforeEach(async () => {
  await db.delete(runs);
});
afterAll(async () => {
  await close();
});

const base = generateFakeRuns(1, 1)[0];
const mk = (ticket: string, iso: string, prNumber: number | null, costUsd = "1.5000") => ({
  ...base,
  id: 1,
  ticket,
  startedAt: new Date(iso),
  prNumber,
  costUsd,
  status: "succeeded",
  model: "m",
  minutes: 7,
  finishedAt: null,
});

describe("nightKey", () => {
  it("groups 6pm–6am America/Detroit into one night", () => {
    // Dec: EST (UTC-5). 7pm Dec 2 local = 00:00Z Dec 3; 1am Dec 3 local = 06:00Z.
    expect(nightKey(new Date("2026-12-03T00:00:00Z"))).toBe("2026-12-02");
    expect(nightKey(new Date("2026-12-03T06:00:00Z"))).toBe("2026-12-02");
    expect(nightKey(new Date("2026-12-03T10:59:00Z"))).toBe("2026-12-02"); // 5:59am
    expect(nightKey(new Date("2026-12-03T23:00:00Z"))).toBe("2026-12-03"); // 6pm Dec 3
  });
});

describe("nightKey across daylight-saving changes", () => {
  it("6:15 p.m. EDT on spring-forward day -> that evening's night", () => {
    expect(nightKey(new Date("2027-03-14T22:15:00Z"))).toBe("2027-03-14");
  });
  it("5:45 a.m. EDT the morning after spring-forward -> previous evening's night", () => {
    expect(nightKey(new Date("2027-03-15T09:45:00Z"))).toBe("2027-03-14");
  });
  it("5:30 a.m. EST on fall-back morning -> night of Oct 31", () => {
    expect(nightKey(new Date("2026-11-01T10:30:00Z"))).toBe("2026-10-31");
  });
  it("6:30 p.m. EDT in July -> same-day night", () => {
    expect(nightKey(new Date("2026-07-01T22:30:00Z"))).toBe("2026-07-01");
  });
  it("5:30 a.m. EST in December -> previous evening's night", () => {
    expect(nightKey(new Date("2026-12-12T10:30:00Z"))).toBe("2026-12-11");
  });
});

describe("buildChangelog", () => {
  const rows = [
    mk("FAC-1", "2026-12-03T06:00:00Z", 10),
    mk("FAC-2", "2026-12-03T01:00:00Z", 11, "2.0000"),
    mk("FAC-3", "2026-12-04T06:00:00Z", 12),
    mk("FAC-4", "2026-12-04T07:00:00Z", null),
  ];

  it("skips runs without a PR, orders newest first, groups by night", () => {
    const c = buildChangelog(rows, new Map([[12, "Add thing"]]));
    expect(c.nights.map((n) => n.night)).toEqual(["2026-12-03", "2026-12-02"]);
    expect(c.nights[1].cards.map((x) => x.ticket)).toEqual(["FAC-1", "FAC-2"]);
    expect(c.runCount).toBe(3);
    expect(c.totalCostUsd).toBeCloseTo(5, 5);
    expect(c.nights[0].cards[0]).toMatchObject({
      title: "Add thing",
      prUrl: REPO_URL + "/pull/12",
      minutes: 7,
      model: "m",
      status: "succeeded",
      cost: "1.50",
    });
  });

  it("falls back to 'PR #<n>' when the title is unknown", () => {
    expect(buildChangelog(rows, new Map()).nights[0].cards[0].title).toBe("PR #12");
  });
});

describe("buildChangelog outcome", () => {
  const withMerged = (ticket: string, iso: string, pr: number, merged: boolean | null) => ({
    ...mk(ticket, iso, pr),
    merged,
  });
  const rows = [
    withMerged("FAC-1", "2026-12-03T06:00:00Z", 10, true),
    withMerged("FAC-2", "2026-12-03T05:00:00Z", 11, false),
    withMerged("FAC-3", "2026-12-03T04:00:00Z", 12, null),
  ];

  it("fills outcome from merged: true / false / null", () => {
    const c = buildChangelog(rows, new Map());
    expect(c.nights[0].cards.map((x) => x.outcome)).toEqual(["merged", "not merged", "unknown"]);
  });

  it("a null merged still gives a card, and a false merged still counts its cost", () => {
    const c = buildChangelog(rows, new Map());
    expect(c.nights[0].cards).toHaveLength(3);
    expect(c.runCount).toBe(3);
    expect(c.totalCostUsd).toBeCloseTo(4.5, 5);
  });
});

describe("summaryLine", () => {
  it("formats runs, nights and total", () => {
    expect(summaryLine({ nights: [], runCount: 3, totalCostUsd: 5 }, 2)).toBe("3 runs across 2 nights, $5.00 total.");
    expect(summaryLine({ nights: [], runCount: 1, totalCostUsd: 1.5 }, 1)).toBe("1 run across 1 night, $1.50 total.");
  });
});

describe("changelogHeadline", () => {
  it("acceptance 4: with no runs, the page text is the empty-state message", async () => {
    const empty = await getChangelog(db, async () => new Map());
    expect(changelogHeadline(empty)).toEqual({
      kind: "empty",
      text: "Nothing built yet. The swarm runs nightly at about 1 a.m. Eastern.",
    });
  });

  it("with runs, the page text is the summary line", () => {
    const c = { nights: [{ night: "2026-12-03", cards: [] }], runCount: 2, totalCostUsd: 3 };
    expect(changelogHeadline(c)).toEqual({ kind: "summary", text: "2 runs across 1 night, $3.00 total." });
  });
});

describe("getChangelog", () => {
  it("is empty with no runs", async () => {
    expect((await getChangelog(db, async () => new Map())).runCount).toBe(0);
  });

  it("still renders cards as 'PR #<n>' when the GitHub fetch fails", async () => {
    await db.insert(runs).values([{ ...base, ticket: "FAC-9", prNumber: 77, startedAt: new Date("2026-12-03T06:00:00Z") }]);
    const c = await getChangelog(db, async () => {
      throw new Error("github down");
    });
    expect(c.nights[0].cards[0].title).toBe("PR #77");
  });
});

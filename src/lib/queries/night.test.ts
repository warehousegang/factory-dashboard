import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { createDb } from "@/db/client";
import { runs } from "@/db/schema";
import { getNight, nightHeadline, parseNightDate } from "./night";

const { db, close } = createDb(process.env.DATABASE_URL!);

beforeEach(async () => {
  await db.delete(runs);
});
afterAll(async () => {
  await close();
});

let n = 0;
async function add(iso: string, o: { pr?: number | null; merged?: boolean | null; cost?: string } = {}) {
  n += 1;
  await db.insert(runs).values({
    ticket: `FAC-${n}`,
    prNumber: o.pr === undefined ? null : o.pr,
    status: "succeeded",
    turns: 1,
    minutes: 1,
    costUsd: o.cost ?? "1.0000",
    model: "m",
    startedAt: new Date(iso),
    finishedAt: null,
    merged: o.merged === undefined ? null : o.merged,
  });
}

describe("parseNightDate", () => {
  it("accepts a real calendar date", () => {
    expect(parseNightDate("2026-12-13")).toBe("2026-12-13");
    expect(parseNightDate("2028-02-29")).toBe("2028-02-29");
  });
  it("rejects impossible and malformed dates", () => {
    expect(parseNightDate("2026-02-30")).toBeNull();
    expect(parseNightDate("abc")).toBeNull();
    expect(parseNightDate("2026-1-5")).toBeNull();
    expect(parseNightDate("2026-13-01")).toBeNull();
    expect(parseNightDate("")).toBeNull();
  });
});

describe("nightHeadline", () => {
  const base = { date: "2026-12-13", agents: 6, prsMerged: 5, costUsd: 3.2, runs: [] };
  it("formats the headline", () => {
    expect(nightHeadline(base)).toBe("Night of Dec 13: 6 agents, 5 PRs merged, $3.20");
  });
  it("uses singular agent and PR for 1", () => {
    expect(nightHeadline({ ...base, agents: 1, prsMerged: 1 })).toBe("Night of Dec 13: 1 agent, 1 PR merged, $3.20");
    expect(nightHeadline({ ...base, agents: 1 })).toContain("1 agent,");
    expect(nightHeadline({ ...base, agents: 1 })).not.toContain("1 agents");
  });
  it("says merge results unknown when prsMerged is null", () => {
    expect(nightHeadline({ ...base, prsMerged: null })).toBe("Night of Dec 13: 6 agents, merge results unknown, $3.20");
  });
  it("handles 0 PRs and always two decimals", () => {
    expect(nightHeadline({ ...base, prsMerged: 0, costUsd: 3 })).toBe("Night of Dec 13: 6 agents, 0 PRs merged, $3.00");
  });
});

describe("getNight", () => {
  it("returns null when no run falls in that night", async () => {
    expect(await getNight(db, "2026-12-13")).toBeNull();
    await add("2026-12-20T23:00:00Z");
    expect(await getNight(db, "2026-12-13")).toBeNull();
  });

  it("puts 02:00 on the 14th in the night of the 13th, and 07:00 on the 14th in no night", async () => {
    await add("2026-12-14T07:00:00Z"); // 02:00 EST Dec 14
    await add("2026-12-14T12:00:00Z"); // 07:00 EST Dec 14: daytime
    const night = await getNight(db, "2026-12-13");
    expect(night?.agents).toBe(1);
    expect(night?.runs[0].startedAt.toISOString()).toBe("2026-12-14T07:00:00.000Z");
    expect(await getNight(db, "2026-12-14")).toBeNull();
  });

  it("aggregates agents, distinct merged PRs and cost", async () => {
    await add("2026-12-13T23:00:00Z", { pr: 7, merged: true, cost: "1.5000" });
    await add("2026-12-14T01:00:00Z", { pr: 7, merged: true, cost: "2.0000" });
    await add("2026-12-14T02:00:00Z", { pr: 8, merged: false, cost: "0.5000" });
    await add("2026-12-14T03:00:00Z", { pr: null, cost: "1.0000" });
    const night = await getNight(db, "2026-12-13");
    expect(night).toMatchObject({ date: "2026-12-13", agents: 4, prsMerged: 1, costUsd: 5 });
    expect(night?.runs).toHaveLength(4);
  });

  it("gives prsMerged null when every PR run has merged null", async () => {
    await add("2026-12-13T23:00:00Z", { pr: 7, merged: null });
    await add("2026-12-14T01:00:00Z", { pr: 8, merged: null });
    expect((await getNight(db, "2026-12-13"))?.prsMerged).toBeNull();
  });

  it("handles spring-forward (night of 2026-03-07)", async () => {
    await add("2026-03-08T09:59:00Z"); // 5:59 a.m. EDT Mar 8 -> night of Mar 7
    await add("2026-03-08T10:59:00Z"); // 6:59 a.m. EDT: daytime
    await add("2026-03-08T21:59:00Z"); // 5:59 p.m. EDT: daytime
    expect((await getNight(db, "2026-03-07"))?.agents).toBe(1);
    expect(await getNight(db, "2026-03-08")).toBeNull();
  });

  it("handles fall-back (night of 2026-11-01)", async () => {
    await add("2026-11-01T22:59:00Z"); // 5:59 p.m. EST: daytime
    await add("2026-11-01T23:00:00Z"); // 6:00 p.m. EST -> night of Nov 1
    await add("2026-11-02T10:59:00Z"); // 5:59 a.m. EST Nov 2 -> night of Nov 1
    await add("2026-11-02T11:00:00Z"); // 6:00 a.m. EST: daytime
    expect((await getNight(db, "2026-11-01"))?.agents).toBe(2);
  });
});

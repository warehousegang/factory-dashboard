import { describe, expect, it } from "vitest";
import { buildChangelog, nightKey, summaryLine } from "./changelog";
import { fetchPrTitle } from "../github-public";

const row = (id: number, iso: string, prNumber: number | null, costUsd = "1.5000") => ({
  id, ticket: `FAC-${id}`, prNumber, status: "succeeded", model: "m", minutes: 10, costUsd, startedAt: new Date(iso),
});

describe("nightKey", () => {
  it("puts 1 a.m. Detroit on the previous evening's night", () => {
    expect(nightKey(new Date("2026-12-02T06:00:00Z"))).toBe("2026-12-01"); // 1 a.m. EST
    expect(nightKey(new Date("2026-12-01T23:30:00Z"))).toBe("2026-12-01"); // 6:30 p.m. EST
  });
});

describe("buildChangelog", () => {
  const rows = [
    row(1, "2026-12-01T06:00:00Z", 11),
    row(2, "2026-12-02T06:00:00Z", 12, "2.0000"),
    row(3, "2026-12-02T07:00:00Z", 13),
    row(4, "2026-12-02T08:00:00Z", null),
  ];

  it("falls back to PR #n when GitHub fails, and still groups newest first", async () => {
    const c = await buildChangelog(rows, async () => { throw new Error("rate limited"); });
    expect(c.nights.map((n) => n.cards.map((x) => x.prTitle))).toEqual([["PR #13", "PR #12"], ["PR #11"]]);
    expect(summaryLine(c)).toBe("3 runs across 2 nights, $5.00 total.");
  });

  it("uses fetched titles", async () => {
    const c = await buildChangelog(rows, async (n) => `Title ${n}`);
    expect(c.nights[0].cards[0].prTitle).toBe("Title 13");
  });
});

describe("fetchPrTitle", () => {
  it("returns null on network error, non-OK, and bad body", async () => {
    expect(await fetchPrTitle(1, (async () => { throw new Error("x"); }) as typeof fetch)).toBeNull();
    expect(await fetchPrTitle(1, (async () => new Response("{}", { status: 403 })) as typeof fetch)).toBeNull();
    expect(await fetchPrTitle(1, (async () => new Response("{}")) as typeof fetch)).toBeNull();
  });
  it("returns the title", async () => {
    expect(await fetchPrTitle(1, (async () => new Response('{"title":"Hi"}')) as typeof fetch)).toBe("Hi");
  });
});

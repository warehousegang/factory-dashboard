import { describe, expect, it } from "vitest";
import { OG_ALT, buildNumbersLine, loadOgStats } from "./og-card";

describe("buildNumbersLine", () => {
  it("formats runs, PRs and cost", () => {
    expect(buildNumbersLine({ runs: 42, prs: 30, totalCost: "123.45" })).toBe("42 runs · 30 PRs · $123.45");
  });
  it("is omitted when stats are unavailable", () => {
    expect(buildNumbersLine(null)).toBeNull();
  });
  it("uses singular forms for one", () => {
    expect(buildNumbersLine({ runs: 1, prs: 1, totalCost: "0.50" })).toBe("1 run · 1 PR · $0.50");
  });
});

describe("loadOgStats", () => {
  it("returns null when the read fails", async () => {
    expect(
      await loadOgStats(async () => {
        throw new Error("db down");
      }),
    ).toBeNull();
  });
  it("returns the stats when the read works", async () => {
    const s = { runs: 1, prs: 1, totalCost: "1.00" };
    expect(await loadOgStats(async () => s)).toEqual(s);
  });
});

describe("OG_ALT", () => {
  it("matches the ticket text", () => {
    expect(OG_ALT).toBe("agent swarm: a website built every night by an AI agent swarm");
  });
});

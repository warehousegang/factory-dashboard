import { describe, expect, it } from "vitest";
import { isRecentlyFinished, stageAt, tokenLabel, tokenX, trailPositions } from "./pipeline-animation";

describe("stageAt", () => {
  it("maps loop position to stages", () => {
    expect(stageAt(0)).toBe("pick");
    expect(stageAt(0.24)).toBe("pick");
    expect(stageAt(0.25)).toBe("build");
    expect(stageAt(0.49)).toBe("build");
    expect(stageAt(0.5)).toBe("review");
    expect(stageAt(0.74)).toBe("review");
    expect(stageAt(0.75)).toBe("merge");
    expect(stageAt(1)).toBe("merge");
  });
  it("clamps out-of-range values", () => {
    expect(stageAt(-3)).toBe("pick");
    expect(stageAt(7)).toBe("merge");
    expect(stageAt(Number.NaN)).toBe("pick");
  });
});

describe("tokenLabel", () => {
  it("is ticket until the build stage ends, then PR", () => {
    expect(tokenLabel(0)).toBe("ticket");
    expect(tokenLabel(0.49)).toBe("ticket");
    expect(tokenLabel(0.5)).toBe("PR");
    expect(tokenLabel(1)).toBe("PR");
    expect(tokenLabel(-1)).toBe("ticket");
    expect(tokenLabel(2)).toBe("PR");
  });
});

describe("tokenX and trailPositions", () => {
  it("runs from the PICK chip centre to the MERGE chip centre", () => {
    expect(tokenX(0)).toBe(12.5);
    expect(tokenX(1)).toBe(87.5);
    expect(tokenX(9)).toBe(87.5);
  });
  it("lags behind the token and never goes before the start", () => {
    expect(trailPositions(1, 3)).toHaveLength(3);
    expect(trailPositions(1, 3)[0]).toBeLessThan(87.5);
    expect(trailPositions(0, 3).every((x) => x === 12.5)).toBe(true);
  });
});

describe("isRecentlyFinished", () => {
  const now = new Date("2026-12-13T12:00:00Z");
  it("is true within 24 hours", () => {
    expect(isRecentlyFinished(new Date("2026-12-12T12:00:01Z"), now)).toBe(true);
  });
  it("is false at 24 hours, older, or missing", () => {
    expect(isRecentlyFinished(new Date("2026-12-12T12:00:00Z"), now)).toBe(false);
    expect(isRecentlyFinished(null, now)).toBe(false);
  });
});

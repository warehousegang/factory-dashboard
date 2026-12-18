import { describe, expect, it } from "vitest";
import { bannerAlpha, bannerFor, bannerScale } from "./fx";

describe("score banner", () => {
  it("shouts the score name, gold for birdie or better, white for par, grey for worse", () => {
    expect(bannerFor(1, 3)).toEqual({ text: "HOLE IN ONE!", color: "#ffd43b" });
    expect(bannerFor(2, 4)).toEqual({ text: "EAGLE!", color: "#ffd43b" });
    expect(bannerFor(2, 3)).toEqual({ text: "BIRDIE!", color: "#ffd43b" });
    expect(bannerFor(3, 3)).toEqual({ text: "PAR", color: "#ffffff" });
    expect(bannerFor(4, 3)).toEqual({ text: "BOGEY", color: "#ced4da" });
  });
  it("scales in from 0.6 with an overshoot, then holds at 1", () => {
    expect(bannerScale(0)).toBeCloseTo(0.6);
    const peak = Math.max(...Array.from({ length: 30 }, (_, i) => bannerScale(i * 10)));
    expect(peak).toBeGreaterThan(1);
    expect(bannerScale(300)).toBeCloseTo(1);
    expect(bannerScale(5000)).toBeCloseTo(1);
  });
  it("holds, then fades out; with reduced motion it just appears and disappears", () => {
    expect(bannerAlpha(-1, false)).toBe(0);
    expect(bannerAlpha(500, false)).toBe(1);
    expect(bannerAlpha(1400, false)).toBe(1);
    expect(bannerAlpha(100000, false)).toBe(0);
    const fading = bannerAlpha(1700, false);
    expect(fading).toBeGreaterThan(0);
    expect(fading).toBeLessThan(1);
    expect(bannerAlpha(500, true)).toBe(1);
    expect(bannerAlpha(1700, true)).toBe(0);
  });
});

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Hole } from "@/lib/golf/types";
import { dismissCard, holeFinished, nextPillLabel, titleCardAlpha } from "./game";
import { Scorecard } from "./scorecard";

const hole = (n: number, par: number): Hole => ({
  number: n,
  name: `Name${n}`,
  par,
  width: 360,
  height: 600,
  tee: { x: 100, y: 540 },
  cup: { x: 180, y: 60 },
  walls: [],
  solution: [],
  builtBy: "FAC-1",
  builtOn: "2026-12-17",
});

describe("titleCardAlpha", () => {
  it("is 0 before the hole starts", () => {
    expect(titleCardAlpha(-1)).toBe(0);
    expect(titleCardAlpha(-500)).toBe(0);
  });
  it("fades in to 1 by 200 ms", () => {
    expect(titleCardAlpha(0)).toBe(0);
    expect(titleCardAlpha(100)).toBeCloseTo(0.5);
    expect(titleCardAlpha(200)).toBe(1);
  });
  it("holds at 1", () => {
    expect(titleCardAlpha(800)).toBe(1);
  });
  it("fades out and is 0 at 1400 ms and after", () => {
    expect(titleCardAlpha(1250)).toBeCloseTo(0.5);
    expect(titleCardAlpha(1400)).toBe(0);
    expect(titleCardAlpha(5000)).toBe(0);
  });
});

describe("Scorecard", () => {
  const course = [hole(1, 2), hole(2, 3), hole(3, 3)];
  const html = renderToStaticMarkup(createElement(Scorecard, { course, scores: [2, null, 4], onPlayAgain: () => {} }));
  it("has a row per hole", () => {
    for (const h of course) expect(html).toContain(`Name${h.number}`);
    expect(html.match(/<tr/g)?.length).toBe(1 + 3 + 1); // header, holes, total
  });
  it("shows a dash for a skipped hole", () => {
    expect(html).toContain("—");
  });
  it("shows the right total and Play again", () => {
    expect(html).toMatch(/Total[\s\S]*?<td[^>]*>6<\/td>/);
    expect(html).toContain("Play again");
  });
});

describe("flow helpers", () => {
  it("picks the pill label", () => {
    expect(nextPillLabel(false)).toBe("Next hole →");
    expect(nextPillLabel(true)).toBe("See scorecard");
  });
  it("ticks only finished holes", () => {
    expect(holeFinished([2, null, 4], 0)).toBe(true);
    expect(holeFinished([2, null, 4], 1)).toBe(false);
  });
  it("tap or key dismisses the title card", () => {
    expect(dismissCard()).toBeNull();
  });
});

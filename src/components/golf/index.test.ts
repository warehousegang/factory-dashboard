import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { COURSE } from "@/lib/golf/course";
import { GolfGame, pullToShot } from "./index";

vi.stubGlobal("React", React);

describe("GolfGame", () => {
  it("renders a focusable canvas and the first status line", () => {
    const html = renderToStaticMarkup(React.createElement(GolfGame, { course: COURSE }));
    expect(html).toContain("<canvas");
    expect(html).toContain('tabindex="0"');
    expect(html).toContain("aria-label=");
    expect(html).toContain("Hole 1 · Par 2 · Stroke 0");
    expect(html).toContain('aria-live="polite"');
  });
});

describe("pullToShot", () => {
  const start = { x: 180, y: 300 };
  it("treats a tap or a tiny pull as no shot, so a stray touch never costs a stroke", () => {
    expect(pullToShot(start, start)).toBeNull();
    expect(pullToShot(start, { x: 183, y: 304 })).toBeNull();
  });
  it("shoots the opposite way from the pull, with power growing with distance", () => {
    const down = pullToShot(start, { x: 180, y: 360 });
    expect(down?.angle).toBeCloseTo(-90);
    expect(down?.power).toBeCloseTo(0.5);
  });
  it("caps power at 1 for a long pull", () => {
    expect(pullToShot(start, { x: 180, y: 900 })?.power).toBe(1);
  });
});

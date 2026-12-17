import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { COURSE } from "@/lib/golf/course";
import { GolfGame } from "./index";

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

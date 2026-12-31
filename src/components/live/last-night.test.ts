import * as React from "react";
import { createElement } from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LastNightPanel } from "./last-night";

// vitest compiles JSX with the classic runtime, which needs React in scope.
(globalThis as { React?: unknown }).React = React;

const css = readFileSync(new URL("./live.module.css", import.meta.url), "utf8");

describe("LastNightPanel long content (375 px)", () => {
  const ticket = `FAC-LONG-${"x".repeat(160)}`;
  const html = renderToStaticMarkup(
    createElement(LastNightPanel, {
      data: {
        rows: [{ ticket, status: "success", prUrl: "https://example.com/pull/1", minutes: 12, costUsd: "1.23" }],
        totalMinutes: 12,
        totalCostUsd: "1.23",
      },
    }),
  );

  it("keeps the full long title and totals", () => {
    expect(html).toContain(ticket);
    expect(html).toContain('data-testid="total-minutes">12<');
  });

  it("puts the table in a focusable scroll wrapper", () => {
    expect(html).toMatch(/<div class="[^"]*scroll[^"]*" tabindex="0" role="region"[^>]*><table/);
  });

  it("wrapper scrolls on x, cells wrap, and focus outlines have a fallback", () => {
    expect(css).toMatch(/\.scroll\s*\{[^}]*max-width:\s*100%[^}]*overflow-x:\s*auto/);
    expect(css).toMatch(/\.table td,\s*\.table th\s*\{[^}]*overflow-wrap:\s*anywhere/);
    expect(css).toContain("var(--accent, #4f86f7)");
  });
});

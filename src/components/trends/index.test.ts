import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { Night } from "@/lib/queries/trends";
import { TrendsView } from "./index";

// The test runner compiles JSX with the classic runtime, which needs React in scope.
vi.stubGlobal("React", React);

const night = (n: string, over: Partial<Night> = {}): Night => ({
  night: n,
  runs: 2,
  prs: 2,
  cost: 1,
  successRate: 50,
  merged: 0,
  costPerMerged: null,
  ...over,
});

// The markup of one chart's <figure>, found by its test id.
function chart(html: string, id: string): string {
  const start = html.indexOf(`data-testid="trend-chart-${id}"`);
  expect(start).toBeGreaterThan(-1);
  const end = html.indexOf("</figure>", start);
  return html.slice(start, end);
}

describe("TrendsView merged charts", () => {
  it("renders without throwing when every night has no merged PR", () => {
    const html = renderToStaticMarkup(TrendsView({ nights: [night("2026-12-10"), night("2026-12-11")] }));
    const c = chart(html, "cost-per-merged");
    expect(c).not.toContain("<rect");
    expect(c.match(/<td>n\/a<\/td>/g)).toHaveLength(2);
  });

  it("draws a bar only for nights with merged PRs, and shows n/a for the rest", () => {
    const nights = [night("2026-12-10"), night("2026-12-11", { merged: 2, cost: 3, costPerMerged: 1.5 })];
    const html = renderToStaticMarkup(TrendsView({ nights }));
    const c = chart(html, "cost-per-merged");
    expect(c.match(/<rect/g)).toHaveLength(1);
    expect(c).toContain("<td>n/a</td>");
    expect(c).toContain("<td>$1.50</td>");
    const m = chart(html, "merged");
    expect(m).toContain("<td>2</td>");
  });
});

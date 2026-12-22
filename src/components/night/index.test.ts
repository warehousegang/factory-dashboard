import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { NightView } from "./index";

const { createElement } = React;
// Vitest compiles the component's JSX with the classic runtime, which needs a global React.
(globalThis as { React?: typeof React }).React = React;

describe("NightView empty night", () => {
  it("renders the empty message and no runs list when there are no runs", () => {
    const html = renderToStaticMarkup(
      createElement(NightView, {
        night: { date: "2026-03-10", agents: 0, prsMerged: 0, costUsd: 0, runs: [] },
      }),
    );
    expect(html).toContain('data-testid="night-empty"');
    expect(html).toContain("No runs this night.");
    expect(html).not.toContain('data-testid="night-runs"');
  });
});

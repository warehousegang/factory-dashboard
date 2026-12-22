import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Run } from "@/db/schema";
import { RunDetailView } from "./index";

// vitest compiles JSX with the classic runtime, which needs React in scope.
(globalThis as { React?: unknown }).React = React;

function render(over: Partial<Run>): string {
  const run = {
    id: 1,
    ticket: "FAC-1",
    status: "merged",
    model: "m",
    turns: 1,
    minutes: 1,
    costUsd: "1.00",
    startedAt: new Date("2026-12-02T03:30:00Z"),
    finishedAt: new Date("2026-12-02T04:30:00Z"),
    prNumber: null,
    ...over,
  } as unknown as Run;
  return renderToStaticMarkup(createElement(RunDetailView, { run, others: [], prTitle: null }));
}

function field(html: string, key: string): string {
  const m = html.match(new RegExp(`data-testid="run-${key}">([^<]*)<`));
  if (!m) throw new Error(`missing run-${key}`);
  return m[1];
}

describe("RunDetailView 375px and focus styles", () => {
  it("wraps long tickets and ships a scoped focus ring", () => {
    const html = render({ ticket: "FAC-" + "9".repeat(300) });
    expect(html).toContain("overflow-wrap:anywhere");
    expect(html).toContain(":focus-visible{outline:3px solid");
  });

  it("null outcome fields still render unknown", () => {
    const html = render({ merged: null, reviewConclusion: null, autofixRounds: null, linesChanged: null });
    expect(field(html, "outcome")).toBe("unknown");
    expect(field(html, "review")).toBe("unknown");
  });
});

describe("RunDetailView outcome fields", () => {
  it("shows real values", () => {
    const html = render({
      merged: true,
      mergedAt: new Date("2026-12-02T03:30:00Z"),
      reviewConclusion: "approved",
      autofixRounds: 2,
      linesChanged: 120,
    });
    expect(field(html, "outcome")).toBe("merged");
    expect(field(html, "merged-at")).toBe("2026-12-01 22:30");
    expect(field(html, "review")).toBe("approved");
    expect(field(html, "autofix")).toBe("2");
    expect(field(html, "lines")).toBe("120");
  });

  it("keeps real zeros", () => {
    const html = render({ autofixRounds: 0, linesChanged: 0 });
    expect(field(html, "autofix")).toBe("0");
    expect(field(html, "lines")).toBe("0");
  });

  it("reviewConclusion null shows unknown", () => {
    expect(field(render({ reviewConclusion: null }), "review")).toBe("unknown");
    expect(field(render({ reviewConclusion: "" }), "review")).toBe("unknown");
  });

  it("linesChanged null shows unknown, not 0", () => {
    expect(field(render({ linesChanged: null }), "lines")).toBe("unknown");
  });

  it("autofixRounds null or undefined shows unknown, not 0", () => {
    expect(field(render({ autofixRounds: null }), "autofix")).toBe("unknown");
    expect(field(render({ autofixRounds: undefined }), "autofix")).toBe("unknown");
  });

  it("merged false never shows a date, even with a mergedAt", () => {
    const html = render({ merged: false, mergedAt: new Date("2026-12-02T03:30:00Z") });
    expect(field(html, "outcome")).toBe("not merged");
    expect(field(html, "merged-at")).toBe("unknown");
  });

  it("merged null or missing mergedAt shows unknown", () => {
    expect(field(render({ merged: null, mergedAt: null }), "merged-at")).toBe("unknown");
    expect(field(render({ merged: true, mergedAt: null }), "merged-at")).toBe("unknown");
    expect(field(render({ merged: null, mergedAt: null }), "outcome")).toBe("unknown");
  });
});

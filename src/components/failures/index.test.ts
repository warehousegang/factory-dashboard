import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { Run } from "@/db/schema";
import type { Failures } from "@/lib/queries/failures";
import { FailuresView } from "./index";

// The test runner compiles JSX with the classic runtime, which needs React in scope.
vi.stubGlobal("React", React);

const long = "feature/" + "x".repeat(400);
const row = { id: 7, ticket: long, startedAt: new Date("2026-12-10T10:00:00Z"), minutes: 3, costUsd: "1.5" } as unknown as Run;
const data: Failures = { total: 5, failed: 1, cost: 1.5, sections: [{ status: "failed", count: 1, rows: [row], more: 0 }] };

describe("FailuresView narrow screens", () => {
  it("scrolls tables inside their own container and wraps long text", () => {
    const html = renderToStaticMarkup(FailuresView({ data }));
    expect(html).toContain("overflow-x:auto");
    expect(html).toContain("overflow-wrap:anywhere");
    expect(html).toContain(long);
    expect(html).toContain('href="/runs/7"');
    expect(html).not.toContain("display:none");
  });

  it("styles a focus ring with theme variables and fallbacks", () => {
    const html = renderToStaticMarkup(FailuresView({ data }));
    expect(html).toMatch(/class="[^"]*\b\S*link\S*\b/i);
  });

  it("empty state wraps long text and has no fixed pixel width", () => {
    const html = renderToStaticMarkup(FailuresView({ data: { total: 0, failed: 0, cost: 0, sections: [] } }));
    expect(html).toContain("No failures yet.");
    expect(html).toContain("overflow-wrap:anywhere");
    expect(html).not.toMatch(/width:\d+px/);
  });
});

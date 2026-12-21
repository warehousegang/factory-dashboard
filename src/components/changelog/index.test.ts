import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { Changelog } from "@/lib/queries/changelog";
import { ChangelogView } from "./index";

vi.stubGlobal("React", React);

const long = "x".repeat(300);
const changelog: Changelog = {
  runCount: 1,
  totalCostUsd: 1.5,
  nights: [
    {
      night: "2026-12-05",
      cards: [
        {
          ticket: "FAC-1",
          prNumber: 7,
          title: long,
          prUrl: "https://example.com/pull/7",
          status: "passed",
          model: "m",
          minutes: 3,
          cost: "1.50",
          outcome: "merged",
        },
      ],
    },
  ],
};
const html = (c: Changelog) => renderToStaticMarkup(ChangelogView({ changelog: c }) as React.ReactElement);

describe("ChangelogView mobile styles", () => {
  it("wraps long words and lets cards shrink", () => {
    const out = html(changelog);
    expect(out).toContain("overflow-wrap:anywhere");
    expect(out).toContain("min-width:0");
    expect(out).toContain(long);
  });

  it("adds a :focus-visible outline using the accent colour", () => {
    expect(html(changelog)).toMatch(/:focus-visible\{[^}]*var\(--accent, #4f86f7\)/);
  });

  it("keeps ticket, PR link, outcome and cost", () => {
    const out = html(changelog);
    for (const s of ["FAC-1", 'href="https://example.com/pull/7"', "merged", "$1.50"]) expect(out).toContain(s);
  });

  it("wraps the empty state too", () => {
    const out = html({ nights: [], runCount: 0, totalCostUsd: 0 });
    expect(out).toContain("overflow-wrap:anywhere");
    expect(out).toContain('data-testid="changelog-empty"');
  });
});

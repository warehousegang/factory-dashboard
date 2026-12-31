import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { Records } from "@/lib/queries/records";
import { RecordsView } from "./index";

vi.stubGlobal("React", React);

const empty: Records = {
  cheapestMerged: null,
  priciest: null,
  fastest: null,
  mostTurns: null,
  firstTryRate: { rate: null, merged: 0, firstTry: 0 },
  linesShipped: 0,
};
const render = (r: Records) => renderToStaticMarkup(React.createElement(RecordsView, { records: r }));
const ids = ["cheapest", "priciest", "fastest", "turns", "first-try", "lines"];

describe("RecordsView", () => {
  it("shows No data yet and no links for empty records", () => {
    const html = render(empty);
    for (const id of ids) expect(html).toContain(`data-testid="record-${id}"`);
    expect(html).not.toContain("href=");
    expect(html).not.toContain("NaN");
    expect(html.match(/No data yet/g)!.length).toBe(5);
  });

  it("shows No data yet instead of NaN% when rate is null", () => {
    const html = render({ ...empty, firstTryRate: { rate: null, merged: 0, firstTry: 0 } });
    expect(html).not.toContain("NaN%");
    expect(html).toContain("No data yet");
  });

  it("formats values and links runs", () => {
    const html = render({
      cheapestMerged: { runId: 3, ticket: "FAC-1", value: 0.5 },
      priciest: { runId: 4, ticket: "FAC-2", value: 12 },
      fastest: { runId: 5, ticket: "FAC-3", value: 7 },
      mostTurns: { runId: 6, ticket: "FAC-4", value: 90 },
      firstTryRate: { rate: 0.75, merged: 4, firstTry: 3 },
      linesShipped: 1234,
    });
    expect(html).toContain("$0.50");
    expect(html).toContain("$12.00");
    expect(html).toContain("7 min");
    expect(html).toContain("90 turns");
    expect(html).toContain("75% · 3 of 4 merged PRs");
    expect(html).toContain("1234");
    for (const id of [3, 4, 5, 6]) expect(html).toContain(`href="/runs/${id}"`);
  });
});

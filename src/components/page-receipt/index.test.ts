import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { PageReceipt as Receipt } from "@/lib/page-receipts";
import { PageReceipt } from "./index";

vi.stubGlobal("React", React);

const receipt = (over: Partial<Receipt> = {}): Receipt => ({
  ticket: "FAC-12",
  prNumber: 34,
  mergedAt: new Date("2026-12-05T23:30:00Z"),
  costUsd: "1.2500",
  ...over,
});

describe("PageReceipt", () => {
  it("renders the sentence and a PR link", () => {
    const html = renderToStaticMarkup(PageReceipt({ receipt: receipt() }) as React.ReactElement);
    expect(html).toContain("This page was last built by FAC-12 on 2026-12-05 for $1.25");
    expect(html).toContain('href="https://github.com/warehousegang/factory-dashboard/pull/34"');
    expect(html).toContain(">PR #34</a>");
  });

  it("renders nothing when receipt is null", () => {
    expect(PageReceipt({ receipt: null })).toBeNull();
  });

  it("shows $0.00 for a zero cost", () => {
    const html = renderToStaticMarkup(PageReceipt({ receipt: receipt({ costUsd: "0.0000" }) }) as React.ReactElement);
    expect(html).toContain("for $0.00");
  });
});

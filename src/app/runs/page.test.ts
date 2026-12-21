import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const getPageReceiptForRoute = vi.fn();
vi.mock("@/db/client", () => ({ createDb: () => ({ db: {}, close: async () => {} }) }));
vi.mock("@/lib/queries/page-receipt", () => ({
  getPageReceiptForRoute: (...a: unknown[]) => getPageReceiptForRoute(...a),
}));
vi.mock("@/lib/queries/runs", () => ({
  getRunsPage: async () => ({ rows: [] }),
  getStatusCounts: async () => [],
  parsePage: () => 1,
}));

import RunsPage from "./page";

// The test runner compiles JSX with the classic runtime, which needs React in scope.
vi.stubGlobal("React", React);

describe("RunsPage receipt failure", () => {
  it("still renders its content with no receipt when the lookup throws", async () => {
    getPageReceiptForRoute.mockRejectedValue(new Error("GitHub rate limited"));
    const html = renderToStaticMarkup(await RunsPage({ searchParams: Promise.resolve({ status: "nonexistent" }) }));
    expect(getPageReceiptForRoute).toHaveBeenCalledWith(expect.anything(), "/runs");
    expect(html).toContain("<h1>Runs</h1>");
    expect(html).not.toContain('data-testid="page-receipt"');
  });
});

import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const getPageReceiptForRoute = vi.fn();
vi.mock("@/db/client", () => ({ createDb: () => ({ db: {}, close: async () => {} }) }));
vi.mock("@/lib/queries/page-receipt", () => ({
  getPageReceiptForRoute: (...a: unknown[]) => getPageReceiptForRoute(...a),
}));
vi.mock("@/lib/queries/live", () => ({
  getLastNight: async () => ({ rows: [], totalMinutes: 42, totalCostUsd: "7.77" }),
}));

import LivePage from "./page";

// The test runner compiles JSX with the classic runtime, which needs React in scope.
vi.stubGlobal("React", React);

describe("LivePage receipt failure", () => {
  it("keeps the real data and shows no receipt when the lookup throws", async () => {
    getPageReceiptForRoute.mockRejectedValue(new Error("GitHub unreachable"));
    const html = renderToStaticMarkup(await LivePage());
    expect(getPageReceiptForRoute).toHaveBeenCalledWith(expect.anything(), "/live");
    expect(html).toContain("<h1>Live</h1>");
    expect(html).toContain("What happens at night");
    expect(html).not.toContain('data-testid="page-receipt"');
  });
});

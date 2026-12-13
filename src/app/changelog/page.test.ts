import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const getChangelog = vi.fn();
vi.mock("@/db/client", () => ({ createDb: () => ({ db: {}, close: () => {} }) }));
vi.mock("@/lib/queries/changelog", async (orig) => ({
  ...(await orig<typeof import("@/lib/queries/changelog")>()),
  getChangelog: (...a: unknown[]) => getChangelog(...a),
}));

import ChangelogPage from "./page";

// The test runner compiles JSX with the classic runtime, which needs React in scope.
vi.stubGlobal("React", React);

const EMPTY = "Nothing built yet. The swarm runs nightly at about 1 a.m. Eastern.";

describe("ChangelogPage", () => {
  beforeEach(() => {
    getChangelog.mockReset();
  });

  it("rejects when the database read fails, never showing the empty state", async () => {
    getChangelog.mockRejectedValue(new Error("db down"));
    let html = "";
    await expect(
      ChangelogPage().then((el) => {
        html = renderToStaticMarkup(el);
      }),
    ).rejects.toThrow("db down");
    expect(html).not.toContain("Nothing built yet");
  });

  it("shows the empty state when the database returns zero runs", async () => {
    getChangelog.mockResolvedValue({ nights: [], runCount: 0, totalCostUsd: 0 });
    expect(renderToStaticMarkup(await ChangelogPage())).toContain(EMPTY);
  });
});

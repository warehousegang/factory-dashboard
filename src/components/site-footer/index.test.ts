import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.stubGlobal("React", React);
vi.mock("@/db/client", () => ({
  createDb: () => {
    throw new Error("database unavailable");
  },
}));

import { SiteFooter } from "./index";

const css = readFileSync(new URL("./site-footer.module.css", import.meta.url), "utf8");

describe("SiteFooter narrow screens", () => {
  it("wraps long unbroken text", () => {
    expect(css).toMatch(/overflow-wrap:\s*anywhere/);
  });

  it("styles a focus ring on the PR link with theme variable and fallback", () => {
    expect(css).toMatch(/a:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--accent-2,\s*#7ef0c8\)/);
  });

  it("renders the fallback receipt without a PR link when the database is unavailable", async () => {
    const html = renderToStaticMarkup(await SiteFooter());
    expect(html).toContain('data-testid="footer-receipt"');
    expect(html).toContain("First run coming soon.");
    expect(html).not.toContain("<a ");
  });
});

import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { ChangelogFilters } from "@/lib/changelog-filter";
import { ChangelogFilterBar } from "./index";

vi.stubGlobal("React", React);

type Options = { statuses: string[]; models: string[]; nights: string[] };
const options: Options = { statuses: ["failed", "passed"], models: ["opus", "sonnet"], nights: ["2026-12-05"] };
const none: ChangelogFilters = { status: null, model: null, night: null };
const html = (o: Options, f: ChangelogFilters) =>
  renderToStaticMarkup(ChangelogFilterBar({ options: o, filters: f }) as React.ReactElement);
const links = (out: string) =>
  [...out.matchAll(/<a ([^>]*)>([^<]*)<\/a>/g)].map((m) => ({
    attrs: m[1],
    text: m[2],
    href: (/href="([^"]*)"/.exec(m[1])?.[1] ?? "").replaceAll("&amp;", "&"),
    current: m[1].includes('aria-current="true"'),
  }));

describe("ChangelogFilterBar", () => {
  it("renders a labelled nav with three groups of real links", () => {
    const out = html(options, none);
    expect(out).toContain('<nav aria-label="Changelog filters"');
    for (const g of ["Status", "Model", "Night"]) expect(out).toContain(g);
    const l = links(out);
    expect(l.map((x) => x.text)).toEqual([
      "All", "failed", "passed", "All", "opus", "sonnet", "All", "2026-12-05",
    ]);
    expect(l.every((x) => x.href.startsWith("/changelog"))).toBe(true);
  });

  it("marks All current when the key is null", () => {
    const l = links(html(options, { ...none, model: "opus" }));
    expect(l.filter((x) => x.current).map((x) => x.text)).toEqual(["All", "opus", "All"]);
  });

  it("All sets only its own key to null", () => {
    const l = links(html(options, { status: "failed", model: "opus", night: "2026-12-05" }));
    expect(l.filter((x) => x.text === "All").map((x) => x.href)).toEqual([
      "/changelog?model=opus&night=2026-12-05",
      "/changelog?status=failed&night=2026-12-05",
      "/changelog?status=failed&model=opus",
    ]);
  });

  it("renders only All links for empty options", () => {
    const l = links(html({ statuses: [], models: [], nights: [] }, none));
    expect(l.map((x) => x.text)).toEqual(["All", "All", "All"]);
  });

  it("keeps other active filters on option links (failure case)", () => {
    const l = links(html(options, { ...none, status: "failed" }));
    expect(l.find((x) => x.text === "opus")?.href).toBe("/changelog?status=failed&model=opus");
  });

  it("URL-encodes option values (failure case)", () => {
    const out = html({ ...options, models: ["a b&c"] }, none);
    const l = links(out);
    expect(l.find((x) => x.text === "a b&amp;c")?.href).toBe("/changelog?model=a%20b%26c");
    expect(out).not.toContain("model=a b&c");
  });

  it("marks nothing current for an unknown active value (failure case)", () => {
    const l = links(html(options, { ...none, night: "2020-01-01" }));
    const nightLinks = l.slice(6);
    expect(nightLinks.map((x) => x.text)).toEqual(["All", "2026-12-05"]);
    expect(nightLinks.some((x) => x.current)).toBe(false);
  });
});

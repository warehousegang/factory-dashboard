import { describe, expect, it, vi } from "vitest";
import { buildPageReceipts, fetchPrFiles, getPageReceipts, routeForFile, type ReceiptRun } from "./page-receipts";

const run = (o: Partial<ReceiptRun> & { ticket: string }): ReceiptRun => ({
  prNumber: 1,
  merged: true,
  mergedAt: new Date("2026-01-01T00:00:00Z"),
  costUsd: "1.5000",
  ...o,
});

const ok = (body: unknown) => ({ ok: true, json: async () => body }) as Response;

describe("routeForFile", () => {
  it("maps page files to routes", () => {
    expect(routeForFile("src/app/trends/page.tsx")).toBe("/trends");
    expect(routeForFile("src/app/page.tsx")).toBe("/");
    expect(routeForFile("src/app/runs/[id]/page.tsx")).toBe("/runs/[id]");
    expect(routeForFile("src/app/nights/[date]/opengraph-image.tsx")).toBe("/nights/[date]");
  });
  it("returns null for non-page files", () => {
    expect(routeForFile("src/lib/runs.ts")).toBeNull();
    expect(routeForFile("src/app/layout.tsx")).toBeNull();
    expect(routeForFile("src/app/globals.css")).toBeNull();
    expect(routeForFile("src/app/api/ingest/route.ts")).toBeNull();
  });
});

describe("fetchPrFiles", () => {
  it("calls the public API without Authorization and returns filenames", async () => {
    const fetchFn = vi.fn().mockResolvedValue(ok([{ filename: "a.ts" }, { filename: "b.ts" }]));
    expect(await fetchPrFiles(7, fetchFn)).toEqual(["a.ts", "b.ts"]);
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toMatch(/^https:\/\/api\.github\.com\/repos\/[^/]+\/[^/]+\/pulls\/7\/files/);
    expect(JSON.stringify(init.headers).toLowerCase()).not.toContain("authorization");
    expect(init.next).toEqual({ revalidate: 3600 });
  });
  it("returns null on non-ok, bad JSON, non-array and thrown errors", async () => {
    expect(await fetchPrFiles(1, vi.fn().mockResolvedValue({ ok: false, status: 403 }))).toBeNull();
    expect(await fetchPrFiles(1, vi.fn().mockResolvedValue({ ok: false, status: 404 }))).toBeNull();
    const badJson = {
      ok: true,
      json: async () => {
        throw new SyntaxError("x");
      },
    } as unknown as Response;
    expect(await fetchPrFiles(1, vi.fn().mockResolvedValue(badJson))).toBeNull();
    expect(await fetchPrFiles(1, vi.fn().mockResolvedValue(ok({ message: "nope" })))).toBeNull();
    expect(await fetchPrFiles(1, vi.fn().mockRejectedValue(new Error("net")))).toBeNull();
  });
});

describe("buildPageReceipts", () => {
  it("newest mergedAt wins each route", () => {
    const runs = [
      run({ ticket: "FAC-1", prNumber: 1, mergedAt: new Date("2026-01-01T00:00:00Z") }),
      run({ ticket: "FAC-2", prNumber: 2, mergedAt: new Date("2026-02-01T00:00:00Z"), costUsd: "2.0000" }),
    ];
    const files = new Map([
      [1, ["src/app/page.tsx", "src/app/trends/page.tsx"]],
      [2, ["src/app/page.tsx"]],
    ]);
    expect(buildPageReceipts(runs, files)).toEqual({
      "/": { ticket: "FAC-2", prNumber: 2, mergedAt: new Date("2026-02-01T00:00:00Z"), costUsd: "2.0000" },
      "/trends": { ticket: "FAC-1", prNumber: 1, mergedAt: new Date("2026-01-01T00:00:00Z"), costUsd: "1.5000" },
    });
  });
  it("ignores runs with unknown merge outcome or no PR", () => {
    const runs = [
      run({ ticket: "A", merged: null }),
      run({ ticket: "B", merged: false }),
      run({ ticket: "C", prNumber: null }),
      run({ ticket: "D", merged: undefined }),
    ];
    const files = new Map([[1, ["src/app/page.tsx"]]]);
    expect(buildPageReceipts(runs, files)).toEqual({});
  });
  it("gives no receipt for PRs touching no page, and omits routes with no merged PR", () => {
    const runs = [run({ ticket: "A", prNumber: 1 }), run({ ticket: "B", prNumber: 2 })];
    const files = new Map([[1, ["src/lib/x.ts", "src/app/layout.tsx"]]]);
    expect(buildPageReceipts(runs, files)).toEqual({});
  });
});

describe("getPageReceipts", () => {
  it("fetches files only for merged PRs, newest first", async () => {
    const runs = [
      run({ ticket: "OLD", prNumber: 1, mergedAt: new Date("2026-01-01") }),
      run({ ticket: "NEW", prNumber: 2, mergedAt: new Date("2026-03-01") }),
      run({ ticket: "OPEN", prNumber: 3, merged: false }),
      run({ ticket: "UNK", prNumber: 4, merged: null }),
    ];
    const order: number[] = [];
    const fetchFiles = vi.fn(async (n: number) => {
      order.push(n);
      return ["src/app/trends/page.tsx"];
    });
    const out = await getPageReceipts(runs, fetchFiles);
    expect(order).toEqual([2, 1]);
    expect(out["/trends"].ticket).toBe("NEW");
  });
  it("leaves a PR out when its fetch fails or throws, without throwing", async () => {
    const runs = [
      run({ ticket: "A", prNumber: 1, mergedAt: new Date("2026-03-01") }),
      run({ ticket: "B", prNumber: 2, mergedAt: new Date("2026-02-01") }),
      run({ ticket: "C", prNumber: 3, mergedAt: new Date("2026-01-01") }),
    ];
    const fetchFiles = async (n: number) => {
      if (n === 1) return null;
      if (n === 2) throw new Error("boom");
      return ["src/app/page.tsx"];
    };
    const out = await getPageReceipts(runs, fetchFiles);
    expect(Object.keys(out)).toEqual(["/"]);
    expect(out["/"].ticket).toBe("C");
  });
});

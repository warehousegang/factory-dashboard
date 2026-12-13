import { describe, expect, it, vi } from "vitest";
import { fetchPrTitles } from "./github-public";

const ok = (title: string) => new Response(JSON.stringify({ title }), { status: 200 });

describe("fetchPrTitles", () => {
  it("returns titles keyed by PR number from the public API with 1h revalidate", async () => {
    const f = vi.fn(async (url: string | URL | Request) => ok("title for " + String(url).split("/").pop()));
    const out = await fetchPrTitles([1, 2, 2], f as unknown as typeof fetch);
    expect(out.get(1)).toBe("title for 1");
    expect(out.get(2)).toBe("title for 2");
    expect(f).toHaveBeenCalledTimes(2);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit & { next?: { revalidate: number } }];
    expect(url).toBe("https://api.github.com/repos/warehousegang/factory-dashboard/pulls/1");
    expect(init.next?.revalidate).toBe(3600);
    expect(JSON.stringify(init.headers ?? {})).not.toMatch(/authorization/i);
  });

  it("omits PRs on non-OK responses (rate limit)", async () => {
    const f = vi.fn(async () => new Response("{}", { status: 403 }));
    expect((await fetchPrTitles([5], f as unknown as typeof fetch)).size).toBe(0);
  });

  it("omits PRs when fetch throws or the body is malformed", async () => {
    const boom = vi.fn(async () => {
      throw new Error("network");
    });
    expect((await fetchPrTitles([5], boom as unknown as typeof fetch)).size).toBe(0);
    const bad = vi.fn(async () => new Response("not json", { status: 200 }));
    expect((await fetchPrTitles([5], bad as unknown as typeof fetch)).size).toBe(0);
  });
});

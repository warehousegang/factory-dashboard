import { beforeEach, describe, expect, it, vi } from "vitest";

const getHomeStats = vi.fn();
vi.mock("@/db/client", () => ({ createDb: () => ({ db: {}, close: () => {} }) }));
vi.mock("@/lib/queries/home", () => ({ getHomeStats: (...a: unknown[]) => getHomeStats(...a) }));

import { GET } from "./route";

describe("GET /badge.svg", () => {
  beforeEach(() => {
    getHomeStats.mockReset();
  });

  it("returns the live badge with the 1 hour cache when the database read works", async () => {
    getHomeStats.mockResolvedValue({ runs: 42, totalCost: "12.34" });
    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("image/svg+xml");
    expect(res.headers.get("Cache-Control")).toBe("public, s-maxage=3600, stale-while-revalidate=86400");
    const body = await res.text();
    expect(body).toContain("agent swarm");
    expect(body).toContain("42 runs · $12.34");
    expect(body).toContain("#4f86f7");
  });

  it("returns a grey offline badge with status 200 and a 5 minute cache when the database read fails", async () => {
    getHomeStats.mockRejectedValue(new Error("db down"));
    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("image/svg+xml");
    expect(res.headers.get("Cache-Control")).toBe("public, s-maxage=300");
    const body = await res.text();
    expect(body).toContain("offline");
    expect(body).toContain("#6b7280");
  });
});

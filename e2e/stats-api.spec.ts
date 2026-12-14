import { expect, test } from "@playwright/test";

test("GET /api/stats returns 200 JSON with the CORS header", async ({ request }) => {
  const res = await request.get("/api/stats");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("application/json");
  expect(res.headers()["access-control-allow-origin"]).toBe("https://thomashoward.dev");
  expect(res.headers()["cache-control"]).toBe("public, s-maxage=300, stale-while-revalidate=600");
  const body = await res.json();
  expect(typeof body.runs).toBe("number");
  expect(typeof body.prs).toBe("number");
  expect(typeof body.totalCostUsd).toBe("number");
  expect(body.lastNight.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(typeof body.generatedAt).toBe("string");
});

test("OPTIONS /api/stats returns 204 with CORS headers", async ({ request }) => {
  const res = await request.fetch("/api/stats", { method: "OPTIONS" });
  expect(res.status()).toBe(204);
  expect(res.headers()["access-control-allow-origin"]).toBe("https://thomashoward.dev");
  expect(res.headers()["access-control-allow-methods"]).toBe("GET");
});

test("other methods return 405", async ({ request }) => {
  expect((await request.post("/api/stats")).status()).toBe(405);
});

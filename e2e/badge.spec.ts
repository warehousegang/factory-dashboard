import { expect, test } from "@playwright/test";

test("GET /badge.svg returns an SVG showing runs", async ({ request }) => {
  const res = await request.get("/badge.svg");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("image/svg+xml");
  expect(res.headers()["cache-control"]).toBe("public, s-maxage=3600, stale-while-revalidate=86400");
  const body = await res.text();
  expect(body).toContain("<svg");
  expect(body).toContain("runs");
});

import { expect, test } from "@playwright/test";

test("/opengraph-image returns a PNG", async ({ request }) => {
  const res = await request.get("/opengraph-image");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("image/png");
});

test("/twitter-image returns a PNG", async ({ request }) => {
  const res = await request.get("/twitter-image");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("image/png");
});

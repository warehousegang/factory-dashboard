import { expect, test } from "@playwright/test";

test("GET /faq returns 200 with exactly one h1 and the four sections", async ({ page }) => {
  const res = await page.goto("/faq");
  expect(res?.status()).toBe(200);
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.getByRole("heading", { name: "FAQ", level: 1 })).toBeVisible();
  for (const name of [
    "What is an agent here?",
    "What can an agent touch?",
    "How does a PR get merged?",
    "What does a night cost?",
  ]) {
    await expect(page.getByRole("heading", { name, level: 2 })).toBeVisible();
  }
});

test("merge section names the gates", async ({ page }) => {
  await page.goto("/faq");
  const text = (await page.locator("main").innerText()).toLowerCase();
  for (const term of ["ci", "ai review", "protected path", "400", "human merge"]) {
    expect(text).toContain(term);
  }
});

test("page has no placeholder text", async ({ page }) => {
  await page.goto("/faq");
  const text = (await page.locator("main").innerText()).toLowerCase();
  expect(text).not.toContain("todo");
  expect(text).not.toContain("lorem");
});

test("cost section links to /trends and /live, and every internal link returns 200", async ({ page, request }) => {
  await page.goto("/faq");
  const cost = page.locator("section", { has: page.getByRole("heading", { name: "What does a night cost?" }) });
  await expect(cost.locator('a[href="/trends"]')).toHaveCount(1);
  await expect(cost.locator('a[href="/live"]')).toHaveCount(1);
  const hrefs = await page.locator('main a[href^="/"]').evaluateAll((as) => as.map((a) => a.getAttribute("href")!));
  expect(hrefs).toEqual(expect.arrayContaining(["/trends", "/live", "/how-it-works"]));
  for (const href of new Set(hrefs)) {
    expect((await request.get(href)).status(), href).toBe(200);
  }
});

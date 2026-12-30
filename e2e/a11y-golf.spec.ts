import { expect, test, type Page } from "@playwright/test";

test.use({ viewport: { width: 375, height: 812 } });

const fits = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

const focusStyle = (page: Page) =>
  page.evaluate(() => {
    const s = getComputedStyle(document.activeElement as Element);
    return { width: parseFloat(s.outlineWidth), kind: s.outlineStyle, shadow: s.boxShadow };
  });

const hasIndicator = (s: { width: number; kind: string; shadow: string }) =>
  (s.kind !== "none" && s.width > 0) || s.shadow !== "none";

test("golf page chrome and hole signs fit 375px without horizontal page scroll", async ({ page }) => {
  await page.goto("/golf");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  // main must not hide overflow: that would mask a real overflow instead of fixing it.
  expect(await page.locator("main").evaluate((m) => getComputedStyle(m).overflowX)).not.toBe("hidden");
  expect(await fits(page)).toBe(true);
});

test("a very long unbroken built-by string does not widen the page", async ({ page }) => {
  await page.goto("/golf");
  await page.locator("ol a").first().evaluate((a) => {
    a.textContent = "FAC-" + "x".repeat(300);
  });
  expect(await fits(page)).toBe(true);
});

test("hole sign cards keep their text and links", async ({ page }) => {
  await page.goto("/golf");
  const first = page.locator("ol > li").first();
  await expect(first.getByRole("heading", { level: 2 })).toContainText(/Hole 1 · .+ · Par \d+/);
  await expect(first).toContainText("Built by FAC-");
  await expect(first.locator("a[href]").first()).toBeVisible();
});

test("every hole sign link shows a visible focus indicator", async ({ page }) => {
  await page.goto("/golf");
  const links = page.locator("ol a[href]");
  const n = await links.count();
  expect(n).toBeGreaterThan(0);
  for (let i = 0; i < n; i++) {
    await links.nth(i).focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab"); // keyboard focus, so :focus-visible matches
    expect(hasIndicator(await focusStyle(page))).toBe(true);
  }
});

test("tabbing through every link and button never lands on an element without a focus indicator", async ({ page }) => {
  await page.goto("/golf");
  const count = await page.locator("a[href], button").count();
  expect(count).toBeGreaterThan(0);
  for (let i = 0; i < count; i++) {
    await page.keyboard.press("Tab");
    expect(hasIndicator(await focusStyle(page))).toBe(true);
  }
});

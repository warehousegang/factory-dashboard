import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 375, height: 812 } });

test("trends fits 375px without horizontal page scroll", async ({ page }) => {
  await page.goto("/trends");
  await expect(page.getByTestId("trends-summary")).toBeVisible();
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
});

test("trends fits 375px with every table version open", async ({ page }) => {
  await page.goto("/trends");
  for (const d of await page.locator("details").all()) await d.locator("summary").click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});

test("every focusable element on trends shows a visible focus indicator", async ({ page }) => {
  await page.goto("/trends");
  const count = await page.locator("a[href], button, summary").count();
  expect(count).toBeGreaterThan(0);
  for (let i = 0; i < count; i++) {
    await page.keyboard.press("Tab");
    const style = await page.evaluate(() => {
      const s = getComputedStyle(document.activeElement as Element);
      return { width: parseFloat(s.outlineWidth), kind: s.outlineStyle, shadow: s.boxShadow };
    });
    expect((style.kind !== "none" && style.width > 0) || style.shadow !== "none").toBe(true);
  }
});

test("every chart has an accessible name", async ({ page }) => {
  await page.goto("/trends");
  const charts = page.locator("svg[role='img']");
  expect(await charts.count()).toBe(6);
  for (const c of await charts.all()) expect(((await c.getAttribute("aria-label")) ?? "").length).toBeGreaterThan(5);
});

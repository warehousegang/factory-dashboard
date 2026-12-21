import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 375, height: 812 } });

const fits = (page: import("@playwright/test").Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

test("changelog fits 375px without horizontal page scroll", async ({ page }) => {
  await page.goto("/changelog");
  await expect(page.getByTestId("changelog-summary")).toBeVisible();
  expect(await fits(page)).toBe(true);
});

test("a PR title that is one very long word does not widen the page", async ({ page }) => {
  await page.goto("/changelog");
  await page.getByTestId("changelog-card").first().getByRole("link").evaluate((a) => {
    a.textContent = "x".repeat(300);
  });
  expect(await fits(page)).toBe(true);
});

test("the empty state fits 375px", async ({ page }) => {
  await page.goto("/changelog");
  await page.getByTestId("changelog-summary").evaluate((p) => {
    p.setAttribute("data-testid", "changelog-empty");
    p.textContent = "Nothing built yet. " + "x".repeat(300);
  });
  expect(await fits(page)).toBe(true);
});

test("every focusable element on changelog shows a visible focus indicator", async ({ page }) => {
  await page.goto("/changelog");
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

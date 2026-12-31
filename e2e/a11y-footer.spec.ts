import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 375, height: 812 } });

const fits = () => document.documentElement.scrollWidth <= document.documentElement.clientWidth;

test("footer fits 375px and the receipt lies inside the viewport", async ({ page }) => {
  await page.goto("/");
  expect(await page.evaluate(fits)).toBe(true);
  const box = await page.locator("[data-testid='footer-receipt']").boundingBox();
  expect(box).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(375);
});

test("a 400-character unbroken receipt does not widen the page", async ({ page }) => {
  await page.goto("/");
  await page.locator("[data-testid='footer-receipt']").evaluate((el) => {
    el.textContent = "x".repeat(400);
  });
  expect(await page.evaluate(fits)).toBe(true);
});

test("the footer PR link, when present, shows a focus indicator", async ({ page }) => {
  await page.goto("/");
  const link = page.locator("[data-testid='footer-receipt'] a");
  test.skip((await link.count()) === 0, "no PR link in the footer receipt");
  // Tab from the page start until the PR link is focused, as a keyboard user would.
  for (let i = 0; i < 100; i++) {
    await page.keyboard.press("Tab");
    if (await link.evaluate((el) => el === document.activeElement)) break;
  }
  const style = await page.evaluate(() => {
    const s = getComputedStyle(document.activeElement as Element);
    return { width: parseFloat(s.outlineWidth), kind: s.outlineStyle, shadow: s.boxShadow };
  });
  expect((style.kind !== "none" && style.width > 0) || style.shadow !== "none").toBe(true);
});

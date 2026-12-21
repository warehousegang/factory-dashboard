import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 375, height: 812 } });

const fits = () => document.documentElement.scrollWidth <= document.documentElement.clientWidth;

test("failures fits 375px without horizontal page scroll", async ({ page }) => {
  await page.goto("/failures");
  await expect(page.getByRole("heading", { name: "Failures", level: 1 })).toBeVisible();
  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
});

test("a very long unbroken string in a failure row does not widen the page", async ({ page }) => {
  await page.goto("/failures");
  await page.locator("[data-testid='failure-row'] td").first().evaluate((el) => {
    el.textContent = "feature/" + "x".repeat(400);
  });
  expect(await page.evaluate(fits)).toBe(true);
});

test("every focusable element on failures shows a visible focus indicator", async ({ page }) => {
  await page.goto("/failures");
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

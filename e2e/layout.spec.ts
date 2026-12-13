import { expect, test } from "@playwright/test";

test("header links are present on every page", async ({ page }) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(page.getByRole("banner").getByRole("link", { name: "Factory" })).toHaveAttribute("href", "/");
  for (const [name, href] of [["Runs", "/runs"], ["Changelog", "/changelog"], ["Live", "/live"], ["How it works", "/how-it-works"]]) {
    await expect(nav.getByRole("link", { name })).toHaveAttribute("href", href);
  }
  await expect(nav.getByRole("link", { name: "GitHub" })).toHaveAttribute("href", /github\.com\/.+\/factory-dashboard/);
});

test("footer shows the latest run receipt", async ({ page }) => {
  await page.goto("/");
  const footer = page.getByTestId("footer-receipt");
  await expect(footer).toHaveText(/^Built by an AI agent swarm\. Latest run: FAC-\d+ · (queued|running|succeeded|failed) · \$\d+\.\d{2} · \d{4}-\d{2}-\d{2}/);
  await expect(footer.getByRole("link", { name: "PR" })).toHaveAttribute("href", /\/pull\/\d+$/);
});

test("header does not overflow at 375px", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto("/");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await expect(page.getByRole("link", { name: "How it works" })).toBeVisible();
});

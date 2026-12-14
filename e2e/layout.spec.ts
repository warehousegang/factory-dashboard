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

test("header nav has Trends and Failures in order, with aria-current on the current page", async ({ page }) => {
  await page.goto("/trends");
  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(nav.getByRole("link")).toHaveText(["Runs", "Trends", "Failures", "Changelog", "Live", "How it works", "GitHub"]);
  await expect(nav.getByRole("link", { name: "Trends" })).toHaveAttribute("href", "/trends");
  await expect(nav.getByRole("link", { name: "Failures" })).toHaveAttribute("href", "/failures");
  await expect(nav.getByRole("link", { name: "Trends" })).toHaveAttribute("aria-current", "page");
  await expect(nav.getByRole("link", { name: "Failures" })).not.toHaveAttribute("aria-current", "page");
  await expect(nav.getByRole("link", { name: "Runs" })).not.toHaveAttribute("aria-current", "page");
});

test("theme: body is navy and header has a gradient line", async ({ page }) => {
  await page.goto("/");
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).toBe("rgb(7, 11, 22)");
  const line = await page.getByRole("banner").evaluate((el) => {
    const s = getComputedStyle(el, "::after");
    return { image: s.backgroundImage, height: s.height };
  });
  expect(line.image).toContain("linear-gradient");
  expect(line.height).toBe("1px");
});

test("theme: next/font fonts are used, not the system fallbacks", async ({ page }) => {
  await page.goto("/");
  const fonts = await page.evaluate(() => ({
    body: getComputedStyle(document.body).fontFamily,
    nav: getComputedStyle(document.querySelector("nav")!).fontFamily,
  }));
  expect(fonts.body).toMatch(/Space[_ ]Grotesk/);
  expect(fonts.nav).toMatch(/JetBrains[_ ]Mono/);
});

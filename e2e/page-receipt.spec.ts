import { expect, test } from "@playwright/test";

// Playwright has no GitHub access, so a receipt may or may not appear.
// The page must load either way; when a receipt shows, it must link to a PR.
for (const [route, heading] of [
  ["/trends", "Trends"],
  ["/failures", "Failures"],
] as const) {
  test(`${route} loads with its heading and a receipt that links to a PR, if shown`, async ({ page }) => {
    const response = await page.goto(route);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();

    const receipt = page.getByText("last built by");
    if ((await receipt.count()) > 0) {
      await expect(receipt.first().locator("a[href*='/pull/']")).toHaveCount(1);
    } else {
      await expect(page.getByTestId("page-receipt")).toHaveCount(0);
    }
  });
}

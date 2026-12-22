import { expect, test } from "@playwright/test";

// Playwright has no GitHub access, so a receipt may or may not appear.
// The page must load either way; when a receipt shows, it names the ticket and links to the PR.
for (const route of ["/golf", "/"] as const) {
  test(`${route} returns 200 and shows a receipt with ticket and PR link, or none`, async ({ page }) => {
    const response = await page.goto(route);
    expect(response?.status()).toBe(200);

    const receipt = page.getByTestId("page-receipt");
    if ((await receipt.count()) > 0) {
      await expect(receipt).toHaveCount(1);
      await expect(receipt).toContainText(/[A-Z]+-\d+/);
      await expect(receipt.locator("a[href*='/pull/']")).toHaveCount(1);
      await expect(receipt).toContainText("last built by");
    } else {
      // No merged run touched the page (or the lookup failed): nothing is rendered, not even empty text.
      await expect(page.getByText("last built by")).toHaveCount(0);
    }
  });
}

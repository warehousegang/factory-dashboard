import { expect, test } from "@playwright/test";

// Playwright has no GitHub access, so a receipt may or may not appear.
// The pages must load with full content either way; when a receipt shows, it must link to a PR.
const PAGES = [
  { route: "/how-it-works", heading: "How it works" },
  { route: "/faq", heading: "FAQ" },
] as const;

for (const { route, heading } of PAGES) {
  test(`${route} loads with its content and a receipt that links to a PR, if shown`, async ({ page }) => {
    const response = await page.goto(route);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();

    if (route === "/how-it-works") {
      await expect(page.getByTestId("pipeline-diagram")).toBeVisible();
    } else {
      for (const q of [
        "What is an agent here?",
        "What can an agent touch?",
        "How does a PR get merged?",
        "What does a night cost?",
      ]) {
        await expect(page.getByRole("heading", { level: 2, name: q })).toBeVisible();
      }
      await expect(page).toHaveTitle("FAQ · Factory Dashboard");
    }

    const receipt = page.getByText("last built by");
    if ((await receipt.count()) > 0) {
      await expect(receipt.first().locator("a[href*='/pull/']")).toHaveCount(1);
    } else {
      await expect(page.getByTestId("page-receipt")).toHaveCount(0);
    }
  });
}

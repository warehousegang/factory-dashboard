import { expect, test } from "@playwright/test";

// global-setup.ts seeds Postgres. GitHub may be unreachable in CI: cards then show "PR #<n>".
test("changelog shows grouped run cards with a summary", async ({ page }) => {
  await page.goto("/changelog");
  await expect(page.getByRole("heading", { name: "Changelog" })).toBeVisible();
  await expect(page.getByTestId("changelog-summary")).toHaveText(/^\d+ runs? across \d+ nights?, \$\d+\.\d{2} total\.$/);
  expect(await page.getByTestId("changelog-night").count()).toBeGreaterThan(0);
  const card = page.getByTestId("changelog-card").first();
  await expect(card).toContainText(/FAC-\d+/);
  await expect(card.getByRole("link")).toHaveAttribute("href", /\/pull\/\d+$/);
  await expect(card).toContainText(/\$\d+\.\d{2}/);
  await expect(card.getByTestId("changelog-outcome")).toHaveText(/^(merged|not merged|unknown)$/);
});

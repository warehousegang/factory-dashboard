import { expect, test } from "@playwright/test";

test("changelog shows summary and cards grouped by night", async ({ page }) => {
  await page.goto("/changelog");
  await expect(page.getByRole("heading", { name: "Changelog" })).toBeVisible();
  await expect(page.getByTestId("changelog-summary")).toHaveText(/^\d+ runs across \d+ nights, \$\d+\.\d{2} total\.$/);
  expect(await page.getByTestId("changelog-night").count()).toBeGreaterThan(0);
  const first = page.getByTestId("changelog-card").first();
  await expect(first).toContainText(/FAC-\d+/);
  await expect(first.getByRole("link")).toHaveAttribute("href", /github\.com\/warehousegang\/factory-dashboard\/pull\/\d+/);
});

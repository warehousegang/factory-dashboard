import { expect, test } from "@playwright/test";

test("live page shows countdown, explainer and last night's runs", async ({ page }) => {
  await page.goto("/live");
  await expect(page.getByTestId("countdown")).toHaveText(/^\d+ h \d+ min$/);
  await expect(page.getByText("At about 1 a.m. Eastern, up to 6 Claude agents")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Last night" })).toBeVisible();
  expect(await page.getByTestId("last-night-run").count()).toBeGreaterThan(0);
  await expect(page.getByTestId("last-night-totals")).toBeVisible();
});

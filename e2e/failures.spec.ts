import { expect, test } from "@playwright/test";

test("failures page shows the failed section with at least one row", async ({ page }) => {
  const res = await page.goto("/failures");
  expect(res?.status()).toBe(200);
  await expect(page.getByRole("heading", { name: "Failures", level: 1 })).toBeVisible();
  await expect(page.getByTestId("failures-summary")).toHaveText(/^\d+ of \d+ runs failed \(\d+\.\d%\), costing \$\d+\.\d{2}\.$/);
  const failed = page.getByTestId("failures-failed");
  await expect(failed.getByText("The agent stopped with an error before finishing.")).toBeVisible();
  expect(await failed.getByTestId("failure-row").count()).toBeGreaterThan(0);
  await expect(failed.getByRole("link").first()).toHaveAttribute("href", /^\/runs\/\d+$/);
});

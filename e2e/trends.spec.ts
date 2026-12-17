import { expect, test } from "@playwright/test";

test("trends page shows the summary line and six charts", async ({ page }) => {
  const res = await page.goto("/trends");
  expect(res?.status()).toBe(200);
  await expect(page.getByRole("heading", { name: "Trends", level: 1 })).toBeVisible();
  await expect(page.getByTestId("trends-summary")).toHaveText(/^\d+ nights · \d+ runs · \d+ PRs · \$\d+\.\d{2}$/);
  for (const id of ["runs", "prs", "cost", "success", "merged", "cost-per-merged"]) {
    const chart = page.getByTestId(`trend-chart-${id}`);
    await expect(chart.locator("svg")).toBeVisible();
    expect(await chart.locator("table tbody tr").count()).toBeGreaterThan(0);
  }
  await expect(page.locator("svg[role='img']")).toHaveCount(6);
});

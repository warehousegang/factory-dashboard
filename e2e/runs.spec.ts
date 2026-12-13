import { expect, test } from "@playwright/test";
import { generateFakeRuns } from "../src/lib/fake-runs";

// global-setup.ts seeds generateFakeRuns(25, 1).
test("runs page lists the newest run first with GitHub PR links", async ({ page }) => {
  const seeded = generateFakeRuns(25, 1);
  const newest = seeded.reduce((a, b) => (b.startedAt > a.startedAt ? b : a));

  await page.goto("/runs");
  const rows = page.getByTestId("run-row");
  await expect(rows).toHaveCount(25);
  await expect(rows.first().getByTestId("run-ticket")).toHaveText(newest.ticket);

  const link = rows.locator("a").first();
  await expect(link).toHaveAttribute("href", /^https:\/\/github\.com\/warehousegang\/factory-dashboard\/pull\/\d+$/);
});

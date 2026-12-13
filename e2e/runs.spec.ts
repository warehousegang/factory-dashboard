import { expect, test } from "@playwright/test";
import { createDb } from "../src/db/client";
import { desc } from "drizzle-orm";
import { runs } from "../src/db/schema";

test("first row is the newest run and PR links to the repo", async ({ page }) => {
  const { db, close } = createDb(process.env.DATABASE_URL ?? "");
  const [newest] = await db.select().from(runs).orderBy(desc(runs.startedAt)).limit(1);
  await close();

  await page.goto("/runs");
  const first = page.getByTestId("run-row").first();
  await expect(first.getByRole("cell").first()).toHaveText(newest.ticket);
  await expect(first.getByRole("cell").nth(2)).toHaveText(newest.status);
  if (newest.prNumber) {
    await expect(first.getByRole("link")).toHaveAttribute("href", `https://github.com/warehousegang/factory-dashboard/pull/${newest.prNumber}`);
  }
  const hrefs = await page.getByTestId("run-row").getByRole("link").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
  expect(hrefs.length).toBeGreaterThan(0);
  for (const h of hrefs) expect(h).toMatch(/^https:\/\/github\.com\/warehousegang\/factory-dashboard\/pull\/\d+$/);
});

test("huge page numbers show the last page, not a 500", async ({ page }) => {
  const res = await page.goto("/runs?page=1e20");
  expect(res?.status()).toBe(200);
  await expect(page.getByTestId("runs-table")).toBeVisible();
});

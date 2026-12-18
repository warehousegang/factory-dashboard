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
    await expect(first.getByRole("cell").nth(1).getByRole("link")).toHaveAttribute("href", `https://github.com/warehousegang/factory-dashboard/pull/${newest.prNumber}`);
  }
  const hrefs = await page.getByTestId("run-row").locator("td:nth-child(2)").getByRole("link").evaluateAll((as) => as.map((a) => a.getAttribute("href")));
  expect(hrefs.length).toBeGreaterThan(0);
  for (const h of hrefs) expect(h).toMatch(/^https:\/\/github\.com\/warehousegang\/factory-dashboard\/pull\/\d+$/);
});

test("clicking the failed chip shows only failed runs", async ({ page }) => {
  await page.goto("/runs");
  await page.getByTestId("status-filter").getByRole("link", { name: /^failed/ }).click();
  await expect(page).toHaveURL(/status=failed/);
  const rows = page.getByTestId("run-row");
  expect(await rows.count()).toBeGreaterThan(0);
  for (const cell of await rows.locator("td:nth-child(3)").all()) await expect(cell).toHaveText("failed");
});

test("ticket cell links to the run detail page", async ({ page }) => {
  await page.goto("/runs");
  const link = page.getByTestId("run-row").first().getByRole("cell").first().getByRole("link");
  await expect(link).toHaveAttribute("href", /^\/runs\/\d+$/);
});

test("huge page numbers show the last page, not a 500", async ({ page }) => {
  const res = await page.goto("/runs?page=1e20");
  expect(res?.status()).toBe(200);
  await expect(page.getByTestId("runs-table")).toBeVisible();
});

test("Outcome header follows Status and every row shows one of the three labels", async ({ page }) => {
  await page.goto("/runs");
  const headers = page.getByTestId("runs-table").locator("thead th");
  await expect(headers.nth(2)).toHaveText("Status");
  await expect(headers.nth(3)).toHaveText("Outcome");
  const cells = page.getByTestId("run-outcome");
  expect(await cells.count()).toBe(await page.getByTestId("run-row").count());
  for (const cell of await cells.all()) await expect(cell).toHaveText(/^(merged|not merged|unknown)$/);
});

test("runs with merged null render unknown, including rows without a PR number", async ({ page }) => {
  const { db, close } = createDb(process.env.DATABASE_URL ?? "");
  const all = await db.select().from(runs).orderBy(desc(runs.startedAt)).limit(25);
  await close();
  // The seed never sets merged, so every seeded row must read unknown.
  expect(all.every((r) => r.merged === null)).toBe(true);
  expect(all.some((r) => r.prNumber === null)).toBe(true);
  await page.goto("/runs");
  for (const row of await page.getByTestId("run-row").all()) await expect(row.getByTestId("run-outcome")).toHaveText("unknown");
});

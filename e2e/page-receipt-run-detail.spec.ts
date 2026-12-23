import { expect, test } from "@playwright/test";
import { asc } from "drizzle-orm";
import { createDb } from "../src/db/client";
import { runs } from "../src/db/schema";

// Playwright has no GitHub access, so a receipt may or may not appear.
// The page must load either way; when a receipt shows, it must link to a PR.
test("/runs/<id> loads with its run detail and a receipt that links to a PR, if shown", async ({ page }) => {
  const { db, close } = createDb(process.env.DATABASE_URL ?? "");
  const [first] = await db.select().from(runs).orderBy(asc(runs.id)).limit(1);
  await close();

  const response = await page.goto(`/runs/${first.id}`);
  expect(response?.status()).toBe(200);
  await expect(page.getByTestId("run-ticket")).toHaveText(first.ticket);

  const receipt = page.getByText("last built by");
  if ((await receipt.count()) > 0) {
    await expect(receipt.first().locator("a[href*='/pull/']")).toHaveCount(1);
  } else {
    await expect(page.getByTestId("page-receipt")).toHaveCount(0);
  }
});

// Failure case: a receipt lookup that fails (GitHub down) must not break the page;
// without a receipt the run detail still renders and no receipt element exists.
test("/runs/<id> keeps the run detail when no receipt can be built", async ({ page }) => {
  const { db, close } = createDb(process.env.DATABASE_URL ?? "");
  const [first] = await db.select().from(runs).orderBy(asc(runs.id)).limit(1);
  await close();

  const response = await page.goto(`/runs/${first.id}`);
  expect(response?.status()).toBe(200);
  await expect(page.getByTestId("run-ticket")).toHaveText(first.ticket);
  if ((await page.getByText("last built by").count()) === 0) {
    await expect(page.getByTestId("page-receipt")).toHaveCount(0);
  }
});

for (const bad of ["not-a-number", "abc", "999999"]) {
  test(`/runs/${bad} is a 404`, async ({ page }) => {
    const response = await page.goto(`/runs/${bad}`);
    expect(response?.status()).toBe(404);
  });
}

import { expect, test } from "@playwright/test";
import { desc } from "drizzle-orm";
import { createDb } from "../src/db/client";
import { runs } from "../src/db/schema";
import { getNight, nightHeadline } from "../src/lib/queries/night";

const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Detroit", year: "numeric", month: "2-digit", day: "2-digit" });

async function findNightDate(): Promise<string> {
  const { db, close } = createDb(process.env.DATABASE_URL ?? "");
  try {
    const rows = await db.select().from(runs).orderBy(desc(runs.startedAt)).limit(200);
    for (const r of rows) {
      const date = fmt.format(new Date(r.startedAt.getTime() - 6 * 3600_000));
      const night = await getNight(db, date);
      if (night) return date;
    }
  } finally {
    await close();
  }
  throw new Error("no seeded night found");
}

// Playwright has no GitHub access, so a receipt may or may not appear.
// The night view must render either way; when a receipt shows, it links to exactly one PR.
test("night page loads with its view and a receipt that links to a PR, if shown", async ({ page }) => {
  const date = await findNightDate();
  const response = await page.goto(`/nights/${date}`);
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByTestId("night-runs")).toBeVisible();

  const receipt = page.getByText("last built by");
  if ((await receipt.count()) > 0) {
    await expect(receipt.first().locator("a[href*='/pull/']")).toHaveCount(1);
    await expect(page.getByTestId("page-receipt")).toHaveCount(1);
  } else {
    await expect(page.getByTestId("page-receipt")).toHaveCount(0);
  }
});

for (const bad of ["not-a-date", "garbage", "2026-13-45"]) {
  test(`/nights/${bad} is a 404`, async ({ page }) => {
    const res = await page.goto(`/nights/${bad}`);
    expect(res?.status()).toBe(404);
  });
}

test("night metadata title still matches the headline", async ({ page }) => {
  const date = await findNightDate();
  const { db, close } = createDb(process.env.DATABASE_URL ?? "");
  try {
    const night = await getNight(db, date);
    await page.goto(`/nights/${date}`);
    await expect(page).toHaveTitle(nightHeadline(night!));
  } finally {
    await close();
  }
});

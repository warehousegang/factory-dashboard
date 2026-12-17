import { expect, test } from "@playwright/test";
import { desc } from "drizzle-orm";
import { createDb } from "../src/db/client";
import { runs } from "../src/db/schema";
import { getNight, nightHeadline, type NightSummary } from "../src/lib/queries/night";

const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Detroit", year: "numeric", month: "2-digit", day: "2-digit" });

async function findNight(): Promise<NightSummary> {
  const { db, close } = createDb(process.env.DATABASE_URL ?? "");
  try {
    const rows = await db.select().from(runs).orderBy(desc(runs.startedAt)).limit(200);
    for (const r of rows) {
      // A run's night starts on the Detroit date of (start - 6h).
      const date = fmt.format(new Date(r.startedAt.getTime() - 6 * 3600_000));
      const night = await getNight(db, date);
      if (night) return night;
    }
  } finally {
    await close();
  }
  throw new Error("no seeded night found");
}

test("night page shows headline, counts, runs and nav links", async ({ page }) => {
  const night = await findNight();
  await page.goto(`/nights/${night.date}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(nightHeadline(night));
  await expect(page.getByTestId("night-run-count")).toContainText(String(night.runs.length));
  await expect(page.getByTestId("night-cost")).toContainText(`$${night.costUsd.toFixed(2)}`);
  const links = page.getByTestId("night-runs").getByRole("link");
  await expect(links).toHaveCount(night.runs.length);
  await expect(links.first()).toHaveAttribute("href", `/runs/${night.runs[0].id}`);
  await expect(page.getByRole("main").getByRole("link", { name: "Changelog" })).toHaveAttribute("href", "/changelog");
  await expect(page.getByRole("main").getByRole("link", { name: "Trends" })).toHaveAttribute("href", "/trends");
});

test("metadata title and description match the headline", async ({ page }) => {
  const night = await findNight();
  await page.goto(`/nights/${night.date}`);
  const headline = nightHeadline(night);
  await expect(page).toHaveTitle(headline);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", headline);
});

test("night opengraph-image returns a PNG", async ({ request }) => {
  const night = await findNight();
  const res = await request.get(`/nights/${night.date}/opengraph-image`);
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("image/png");
});

for (const bad of ["not-a-date", "2026-02-30", "1999-01-01"]) {
  test(`/nights/${bad} is a 404`, async ({ page }) => {
    const res = await page.goto(`/nights/${bad}`);
    expect(res?.status()).toBe(404);
  });
}

for (const bad of ["not-a-date", "2026-02-30", "1999-01-01"]) {
  test(`opengraph-image for ${bad} is a 404`, async ({ request }) => {
    const res = await request.get(`/nights/${bad}/opengraph-image`);
    expect(res.status()).toBe(404);
  });
}

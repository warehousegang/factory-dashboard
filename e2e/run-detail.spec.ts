import { expect, test } from "@playwright/test";
import { asc } from "drizzle-orm";
import { createDb } from "../src/db/client";
import { runs } from "../src/db/schema";

test("first seeded run's page shows its ticket and cost", async ({ page }) => {
  const { db, close } = createDb(process.env.DATABASE_URL ?? "");
  const [first] = await db.select().from(runs).orderBy(asc(runs.id)).limit(1);
  await close();

  await page.goto(`/runs/${first.id}`);
  await expect(page.getByTestId("run-ticket")).toHaveText(first.ticket);
  await expect(page.getByTestId("run-cost")).toHaveText(`$${Number(first.costUsd).toFixed(2)}`);
  await expect(page.getByRole("link", { name: "← All runs" })).toHaveAttribute("href", "/runs");
});

test("run page shows outcome, merged at, review, autofix rounds and lines", async ({ page }) => {
  const { db, close } = createDb(process.env.DATABASE_URL ?? "");
  const [first] = await db.select().from(runs).orderBy(asc(runs.id)).limit(1);
  await close();

  await page.goto(`/runs/${first.id}`);
  await expect(page.getByTestId("run-outcome")).toHaveText(/^(merged|not merged|unknown)$/);
  await expect(page.getByTestId("run-merged-at")).toHaveText(/^(unknown|\d{4}-\d{2}-\d{2} \d{2}:\d{2})$/);
  await expect(page.getByTestId("run-review")).toHaveText(first.reviewConclusion || "unknown");
  await expect(page.getByTestId("run-autofix")).toHaveText(first.autofixRounds == null ? "unknown" : String(first.autofixRounds));
  await expect(page.getByTestId("run-lines")).toHaveText(first.linesChanged == null ? "unknown" : String(first.linesChanged));
});

for (const bad of ["abc", "-1", "1e20", "9999999999"]) {
  test(`bad id ${bad} is a 404`, async ({ page }) => {
    const res = await page.goto(`/runs/${bad}`);
    expect(res?.status()).toBe(404);
  });
}

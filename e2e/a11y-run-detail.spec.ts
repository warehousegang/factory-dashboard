import { expect, test, type Page } from "@playwright/test";
import { asc, eq } from "drizzle-orm";
import { createDb } from "../src/db/client";
import { runs } from "../src/db/schema";

test.use({ viewport: { width: 375, height: 812 } });

const fits = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

async function firstRunId(): Promise<number> {
  const { db, close } = createDb(process.env.DATABASE_URL ?? "");
  const [first] = await db.select().from(runs).orderBy(asc(runs.id)).limit(1);
  await close();
  return first.id;
}

test("run detail fits 375px without horizontal page scroll", async ({ page }) => {
  await page.goto(`/runs/${await firstRunId()}`);
  await expect(page.getByTestId("run-detail")).toBeVisible();
  expect(await fits(page)).toBe(true);
});

test("every link and button on run detail shows a visible focus indicator", async ({ page }) => {
  await page.goto(`/runs/${await firstRunId()}`);
  const count = await page.locator("a[href], button").count();
  expect(count).toBeGreaterThan(0);
  for (let i = 0; i < count; i++) {
    await page.keyboard.press("Tab");
    const style = await page.evaluate(() => {
      const s = getComputedStyle(document.activeElement as Element);
      return { width: parseFloat(s.outlineWidth), kind: s.outlineStyle, shadow: s.boxShadow };
    });
    expect((style.kind !== "none" && style.width > 0) || style.shadow !== "none").toBe(true);
  }
});

test("every chart or svg on run detail has an accessible name", async ({ page }) => {
  await page.goto(`/runs/${await firstRunId()}`);
  for (const c of await page.locator("main svg").all()) {
    const named = (await c.getAttribute("aria-label")) || (await c.getAttribute("aria-labelledby"));
    expect((named ?? "").length).toBeGreaterThan(0);
  }
});

test("a very long unbroken ticket or PR title does not widen the page", async ({ page }) => {
  await page.goto(`/runs/${await firstRunId()}`);
  await page.getByTestId("run-ticket").evaluate((el) => {
    el.textContent = "FAC-" + "9".repeat(300);
  });
  await page.getByTestId("run-pr").evaluate((el) => {
    el.innerHTML = '<a href="https://example.com">' + "x".repeat(300) + "</a>";
  });
  expect(await fits(page)).toBe(true);
});

test("a run with null outcome fields shows unknown and fits 375px", async ({ page }) => {
  const { db, close } = createDb(process.env.DATABASE_URL ?? "");
  const ticket = "FAC-NULL-" + "z".repeat(200);
  const [row] = await db
    .insert(runs)
    .values({
      ticket,
      status: "merged",
      turns: 1,
      minutes: 1,
      costUsd: "1.00",
      model: "m",
      startedAt: new Date("2020-01-01T00:00:00Z"),
      merged: null,
      mergedAt: null,
      reviewConclusion: null,
      autofixRounds: null,
      linesChanged: null,
    })
    .returning();
  try {
    await page.goto(`/runs/${row.id}`);
    await expect(page.getByTestId("run-outcome")).toHaveText("unknown");
    await expect(page.getByTestId("run-review")).toHaveText("unknown");
    expect(await fits(page)).toBe(true);
  } finally {
    await db.delete(runs).where(eq(runs.id, row.id));
    await close();
  }
});

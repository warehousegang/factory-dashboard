import { expect, test } from "@playwright/test";
import { eq } from "drizzle-orm";
import { createDb } from "../src/db/client";
import { runs } from "../src/db/schema";

test.use({ viewport: { width: 375, height: 812 } });

const fits = () => document.documentElement.scrollWidth <= document.documentElement.clientWidth;

test("live fits 375px without horizontal page scroll (empty state)", async ({ page }) => {
  await page.goto("/live");
  await expect(page.getByTestId("countdown")).toHaveText(/Next run in \d+ h \d+ min/);
  await expect(page.getByTestId("last-night")).toContainText("No runs yet.");
  expect(await page.evaluate(fits)).toBe(true);
});

test("a long ticket title in last night scrolls inside its wrapper, not the page", async ({ page }) => {
  const ticket = "FAC-LONG-" + "x".repeat(160);
  const { db, close } = createDb(process.env.DATABASE_URL ?? "");
  await db.insert(runs).values({
    ticket, status: "success", prNumber: 1, turns: 3, minutes: 12, costUsd: "1.2345",
    model: "claude", startedAt: new Date(Date.now() - 60_000),
  });
  try {
    await page.goto("/live");
    await expect(page.getByTestId("last-night")).toContainText("FAC-LONG-");
    await expect(page.getByTestId("total-minutes")).toHaveText("12");
    expect(await page.evaluate(fits)).toBe(true);
  } finally {
    await db.delete(runs).where(eq(runs.ticket, ticket));
    await close();
  }
});

test("every focusable element on live shows a visible focus indicator", async ({ page }) => {
  await page.goto("/live");
  const count = await page.locator("a[href], button, summary").count();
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

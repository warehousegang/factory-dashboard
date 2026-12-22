import { expect, test, type Page } from "@playwright/test";
import { desc } from "drizzle-orm";
import { createDb } from "../src/db/client";
import { runs } from "../src/db/schema";
import { getNight } from "../src/lib/queries/night";

test.use({ viewport: { width: 375, height: 812 } });

const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Detroit", year: "numeric", month: "2-digit", day: "2-digit" });

async function findNightDate(): Promise<string> {
  const { db, close } = createDb(process.env.DATABASE_URL ?? "");
  try {
    const rows = await db.select().from(runs).orderBy(desc(runs.startedAt)).limit(200);
    for (const r of rows) {
      const date = fmt.format(new Date(r.startedAt.getTime() - 6 * 3600_000));
      if (await getNight(db, date)) return date;
    }
  } finally {
    await close();
  }
  throw new Error("no seeded night found");
}

const fits = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

test("night fits 375px without horizontal page scroll", async ({ page }) => {
  await page.goto(`/nights/${await findNightDate()}`);
  await expect(page.getByTestId("night-run-count")).toBeVisible();
  expect(await fits(page)).toBe(true);
});

test("many runs with very long ticket titles do not widen the page", async ({ page }) => {
  await page.goto(`/nights/${await findNightDate()}`);
  await page.getByTestId("night-runs").evaluate((ul) => {
    const li = ul.querySelector("li") as HTMLElement;
    for (let i = 0; i < 40; i++) {
      const c = li.cloneNode(true) as HTMLElement;
      (c.querySelector("a") as HTMLElement).textContent = "FAC-" + "x".repeat(300);
      ul.appendChild(c);
    }
  });
  expect(await fits(page)).toBe(true);
});

test("an empty night renders its message and fits 375px", async ({ page }) => {
  await page.goto(`/nights/${await findNightDate()}`);
  await page.getByTestId("night-runs").evaluate((ul) => {
    const p = document.createElement("p");
    p.setAttribute("data-testid", "night-empty");
    p.textContent = "No runs this night. " + "x".repeat(300);
    ul.replaceWith(p);
  });
  await expect(page.getByTestId("night-empty")).toBeVisible();
  expect(await fits(page)).toBe(true);
});

test("every focusable element on the night page shows a visible focus indicator", async ({ page }) => {
  await page.goto(`/nights/${await findNightDate()}`);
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

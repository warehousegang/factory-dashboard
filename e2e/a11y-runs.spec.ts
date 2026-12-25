import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 375, height: 700 } });

const noHScroll = () => document.documentElement.scrollWidth <= window.innerWidth;

test("/runs has no horizontal page scroll at 375px", async ({ page }) => {
  await page.goto("/runs");
  expect(await page.evaluate(noHScroll)).toBe(true);
});

for (const url of ["/runs?status=failed", "/runs?page=1e20", "/runs?status=nope"]) {
  test(`${url} has no horizontal page scroll at 375px`, async ({ page }) => {
    await page.goto(url);
    expect(await page.evaluate(noHScroll)).toBe(true);
  });
}

test("runs table sits in a keyboard-scrollable region", async ({ page }) => {
  await page.goto("/runs");
  const region = page.getByRole("region").filter({ has: page.getByTestId("runs-table") });
  await expect(region).toHaveCount(1);
  await expect(region).toHaveAttribute("aria-label", /.+/);
  await expect(region).toHaveAttribute("tabindex", "0");
  expect(await region.evaluate((el) => getComputedStyle(el).overflowX)).toBe("auto");
  expect(await region.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
});

test("tab order reaches every chip, ticket link and pagination link in DOM order", async ({ page }) => {
  await page.goto("/runs");
  const scope = '[data-testid="status-filter"], [data-testid="run-row"], nav[aria-label="Pagination"]';
  const expected = await page.evaluate(() => {
    const sel = '[data-testid="status-filter"] a, [data-testid="run-row"] td:first-child a, nav[aria-label="Pagination"] a';
    return Array.from(document.querySelectorAll<HTMLAnchorElement>(sel)).map((a) => a.getAttribute("href"));
  });
  expect(expected.length).toBeGreaterThan(3);
  const seen: (string | null)[] = [];
  for (let i = 0; i < 300 && seen.length < expected.length; i++) {
    await page.keyboard.press("Tab");
    const info = await page.evaluate((s) => {
      const el = document.activeElement;
      const inScope = !!el?.closest(s);
      const isTicket = !!el?.closest("td") && !el?.closest("td")?.previousElementSibling;
      const isRow = !!el?.closest('[data-testid="run-row"]');
      return { href: el?.getAttribute("href") ?? null, inScope, skip: isRow && !isTicket };
    }, scope);
    if (info.href && info.inScope && !info.skip) seen.push(info.href);
  }
  expect(seen).toEqual(expected);
});

test("focused chip and links show an outline of at least 2px", async ({ page }) => {
  await page.goto("/runs");
  const targets = [
    page.getByTestId("status-filter").getByRole("link").first(),
    page.getByTestId("run-row").first().getByRole("link").first(),
    page.getByRole("navigation", { name: "Pagination" }).getByRole("link").first(),
  ];
  for (const t of targets) {
    await page.keyboard.press("Tab"); // ensure keyboard modality for :focus-visible
    await t.focus();
    const o = await t.evaluate((el) => {
      const s = getComputedStyle(el);
      return { style: s.outlineStyle, width: parseFloat(s.outlineWidth) };
    });
    expect(o.style).not.toBe("none");
    expect(o.width).toBeGreaterThanOrEqual(2);
  }
});

test("status chips keep aria-current and wrap onto several lines", async ({ page }) => {
  await page.goto("/runs?status=failed");
  const nav = page.getByTestId("status-filter");
  await expect(nav.locator('[aria-current="true"]')).toHaveCount(1);
  await expect(nav.locator('[aria-current="true"]')).toHaveText(/^failed/);
  const lines = await nav
    .getByRole("link")
    .evaluateAll((as) => new Set(as.map((a) => Math.round(a.getBoundingClientRect().top))).size);
  expect(lines).toBeGreaterThan(1);
  expect(await nav.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
});

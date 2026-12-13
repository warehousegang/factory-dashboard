import { expect, test } from "@playwright/test";

test("home page shows the hero and four live counters", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "This site is built every night by an AI agent swarm." })).toBeVisible();
  await expect(page.getByRole("link", { name: "See every run" })).toHaveAttribute("href", "/runs");
  await expect(page.getByRole("main").getByRole("link", { name: "How the swarm works" })).toHaveAttribute("href", "/how-it-works");
  await expect(page.getByRole("main").getByRole("link", { name: "Source", exact: true })).toHaveAttribute("href", "https://github.com/warehousegang/factory-dashboard");
  await expect(page.getByTestId("counter-runs")).toHaveText(/^\d+$/);
  await expect(page.getByTestId("counter-prs")).toHaveText(/^\d+$/);
  await expect(page.getByTestId("counter-cost")).toHaveText(/^\$\d+\.\d{2}$/);
  await expect(page.getByTestId("counter-avg")).toHaveText(/^(\$\d+\.\d{2}|—)$/);
  await expect(page.getByTestId("last-night")).toContainText(/\d{4}-\d{2}-\d{2}/);
});

test("home hero shows the four pipeline stages and a decorative wordmark", async ({ page }) => {
  await page.goto("/");
  for (const label of ["PICK", "BUILD", "REVIEW", "MERGE"]) {
    await expect(page.getByTestId("pipeline-panel").getByText(label, { exact: true })).toBeVisible();
  }
  await expect(page.getByTestId("wordmark")).toHaveAttribute("aria-hidden", "true");
  await expect(page.getByRole("main").getByRole("link", { name: "thomashoward.dev" })).toHaveAttribute("href", "https://thomashoward.dev");
});

test("with reduced motion the token rests on MERGE and all stages are lit", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.getByTestId("pipeline-token")).toHaveAttribute("data-stage", "merge");
  for (const s of ["pick", "build", "review", "merge"]) {
    await expect(page.getByTestId(`stage-${s}`)).toHaveAttribute("data-active", "true");
  }
});

for (const width of [1440, 1024]) {
  test(`at ${width}px the wordmark and run panel do not overlap`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const word = await page.getByTestId("wordmark").boundingBox();
    const panel = await page.getByTestId("pipeline-panel").boundingBox();
    expect(word).not.toBeNull();
    expect(panel).not.toBeNull();
    const w = word!;
    const p = panel!;
    const intersects = w.x < p.x + p.width && p.x < w.x + w.width && w.y < p.y + p.height && p.y < w.y + w.height;
    expect(intersects).toBe(false);
  });
}

for (const scheme of ["light", "dark"] as const) {
  test(`h1 has readable contrast on the hero panel in ${scheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto("/");
    const ratio = await page.evaluate(() => {
      const parse = (c: string) => (c.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
      const lum = ([r, g, b]: number[]) => {
        const f = (v: number) => {
          const s = v / 255;
          return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
        };
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
      };
      const h1 = document.querySelector("h1")!;
      const hero = h1.closest("section")!;
      const fg = lum(parse(getComputedStyle(h1).color));
      const bg = lum(parse(getComputedStyle(hero).backgroundColor));
      return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
    });
    expect(ratio).toBeGreaterThanOrEqual(4.5);
  });
}

test("home page does not scroll horizontally on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

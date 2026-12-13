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

test("home page does not scroll horizontally on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

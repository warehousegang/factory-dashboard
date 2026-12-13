import { expect, test } from "@playwright/test";

// global-setup.ts seeds Postgres.
test("home page shows the hero, links and four live counters", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "This site is built every night by an AI agent swarm." })).toBeVisible();
  await expect(page.getByRole("link", { name: "See every run" })).toHaveAttribute("href", "/runs");
  await expect(page.getByRole("link", { name: "How it works" })).toHaveAttribute("href", "/how-it-works");
  await expect(page.getByRole("link", { name: "Source" })).toHaveAttribute("href", "https://github.com/warehousegang/factory-dashboard");
  await expect(page.getByTestId("counter-runs")).toContainText("25");
  await expect(page.getByTestId("counter-prs")).toContainText(/\d+/);
  await expect(page.getByTestId("counter-cost")).toContainText(/\$\d[\d,]*\.\d{2}/);
  await expect(page.getByTestId("counter-avg-cost")).toContainText(/\$\d[\d,]*\.\d{2}|—/);
  await expect(page.getByTestId("last-night")).toContainText(/Last night \(\d{4}-\d{2}-\d{2}\)/);
});

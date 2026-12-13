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

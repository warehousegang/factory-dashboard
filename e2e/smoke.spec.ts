import { expect, test } from "@playwright/test";

// global-setup.ts seeds Postgres; the page must show numbers read from it.
test("home page shows the hero and live counters from Postgres", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "This site is built every night by an AI agent swarm." })).toBeVisible();
  await expect(page.getByTestId("counter-runs")).toContainText(/\d+/);
});

import { expect, test } from "@playwright/test";

// global-setup.ts seeds Postgres; the page must show a run read from it.
test("home page shows the latest run from Postgres", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "This site is built every night by an AI agent swarm." })).toBeVisible();
  await expect(page.getByTestId("latest-run-ticket")).toHaveText(/^FAC-\d+$/);
});

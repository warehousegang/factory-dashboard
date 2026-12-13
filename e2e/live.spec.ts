import { expect, test } from "@playwright/test";

test("live page shows the countdown, last night panel and explainer", async ({ page }) => {
  await page.goto("/live");
  await expect(page.getByRole("heading", { name: "Live" })).toBeVisible();
  await expect(page.getByTestId("countdown")).toHaveText(/Next run in \d+ h \d+ min/);
  await expect(page.getByRole("heading", { name: "Last night" })).toBeVisible();
  await expect(page.getByText("At about 1 a.m. Eastern, up to 6 Claude agents each take a ticket")).toBeVisible();
});

test("countdown rolls over to the next night instead of sticking at 0 h 0 min", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-13T06:22:30Z") });
  await page.goto("/live");
  await expect(page.getByTestId("countdown")).toContainText("0 h 0 min");
  await page.clock.fastForward(60_000);
  await expect(page.getByTestId("countdown")).toContainText("23 h 59 min");
});

test("last night says 'No runs yet.' when the window has no runs", async ({ page }) => {
  // Seed data is fixed in early December 2026, so the nightly window is empty today.
  await page.goto("/live");
  await expect(page.getByTestId("last-night")).toContainText("No runs yet.");
});

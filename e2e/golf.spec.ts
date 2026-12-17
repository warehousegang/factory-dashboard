import { expect, test } from "@playwright/test";

test("GET /golf shows the heading, a canvas and a Hole 1 card", async ({ page }) => {
  const res = await page.goto("/golf");
  expect(res?.status()).toBe(200);
  await expect(page.getByRole("heading", { name: "The Agent Golf Course", level: 1 })).toBeVisible();
  await expect(page.locator("canvas")).toBeVisible();
  await expect(page.getByRole("heading", { name: /^Hole 1 ·/ })).toBeVisible();
});

test("Space on the focused canvas takes a stroke", async ({ page }) => {
  await page.goto("/golf");
  await expect(page.getByText("Hole 1 · Par 2 · Stroke 0")).toBeVisible();
  await page.locator("canvas").focus();
  await page.keyboard.press("Space");
  await expect(page.getByText("Hole 1 · Par 2 · Stroke 1")).toBeVisible();
});

test("home page links to /golf", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: /Play the course my agents are building/ })).toHaveAttribute("href", "/golf");
});

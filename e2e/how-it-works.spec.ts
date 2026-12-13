import { expect, test } from "@playwright/test";

test("how-it-works shows the pipeline diagram with alt text", async ({ page }) => {
  await page.goto("/how-it-works");
  const diagram = page.getByTestId("pipeline-diagram");
  await expect(diagram).toBeVisible();
  const alt = await diagram.getAttribute("alt");
  expect((alt ?? "").trim().length).toBeGreaterThan(20);
  // the image must actually load, not just be present in the DOM
  const loaded = await diagram.evaluate((el) => (el as HTMLImageElement).complete && (el as HTMLImageElement).naturalWidth > 0);
  expect(loaded).toBe(true);
});

test("how-it-works has three paragraphs and the repo link", async ({ page }) => {
  await page.goto("/how-it-works");
  await expect(page.getByRole("heading", { level: 1, name: "How it works" })).toBeVisible();
  await expect(page.getByTestId("how-it-works-text").locator("p")).toHaveCount(3);
  await expect(page.getByRole("main").getByRole("link", { name: /warehousegang\/factory-dashboard/ })).toHaveAttribute(
    "href",
    "https://github.com/warehousegang/factory-dashboard",
  );
});

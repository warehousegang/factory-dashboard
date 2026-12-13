import { expect, test } from "@playwright/test";

test("how-it-works page shows the diagram with alt text and the repo link", async ({ page }) => {
  await page.goto("/how-it-works");
  await expect(page.getByRole("heading", { level: 1, name: "How it works" })).toBeVisible();

  const diagram = page.getByTestId("pipeline-diagram");
  await expect(diagram).toBeVisible();
  const alt = await diagram.getAttribute("alt");
  expect(alt?.trim().length ?? 0).toBeGreaterThan(0);
  // The image must actually load, not just be present in the DOM.
  const loaded = await diagram.evaluate(
    (img) => (img as HTMLImageElement).complete && (img as HTMLImageElement).naturalWidth > 0,
  );
  expect(loaded).toBe(true);

  await expect(page.getByRole("link", { name: /factory-dashboard/ }).first()).toHaveAttribute(
    "href",
    "https://github.com/warehousegang/factory-dashboard",
  );
});

import { expect, test } from "@playwright/test";

const RUN_BLOCKS = ["cheapest", "priciest", "fastest", "turns"];

test("records page shows six blocks with run links", async ({ page }) => {
  const res = await page.goto("/records");
  expect(res?.status()).toBe(200);
  await expect(page.getByRole("heading", { name: "Records", level: 1 })).toBeVisible();
  for (const id of [...RUN_BLOCKS, "first-try", "lines"]) {
    await expect(page.getByTestId(`record-${id}`)).toBeVisible();
  }
  // The e2e seed (src/lib/fake-runs.ts) fills cost, minutes and turns, but never merged or lines_changed,
  // so the merged-only records must show the empty state here; their formatting is unit-tested.
  await expect(page.getByTestId("record-priciest")).toContainText(/\$\d+\.\d{2}/);
  await expect(page.getByTestId("record-fastest")).toContainText(/\d+ min/);
  await expect(page.getByTestId("record-turns")).toContainText(/\d+ turns/);
  await expect(page.getByTestId("record-cheapest")).toContainText("No data yet");
  await expect(page.getByTestId("record-first-try")).toContainText(/No data yet|\d+(\.\d+)?% · \d+ of \d+ merged PRs/);
  await expect(page.getByTestId("record-lines")).toContainText(/No data yet|\d/);
  await expect(page.locator("main")).not.toContainText("NaN");
});

test("every record link points to an existing run page", async ({ page, request }) => {
  await page.goto("/records");
  const hrefs = await page.locator("main a[href^='/runs/']").evaluateAll((els) => els.map((e) => e.getAttribute("href")));
  expect(hrefs.length).toBeGreaterThan(0);
  for (const href of hrefs) {
    expect(href).toMatch(/^\/runs\/\d+$/);
    const res = await request.get(href!);
    expect(res.status()).toBe(200);
  }
});

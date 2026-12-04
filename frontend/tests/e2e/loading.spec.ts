import { expect, test } from "@playwright/test";

// Throttle API/fixture responses so the intermediate loading UI is observable.
async function slowNetwork(page: import("@playwright/test").Page) {
  await page.route("**/fixtures/**", async (route) => {
    await new Promise((r) => setTimeout(r, 900));
    await route.continue();
  });
}

test("facility shows a progress bar while reference data loads", async ({
  page,
}) => {
  await slowNetwork(page);
  await page.goto("/wizard/facility");
  await expect(
    page.getByText("Loading building types and demo ZIPs…"),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Office", exact: true })).toBeVisible({
    timeout: 15000,
  });
});

test("baseline and results show calculation progress", async ({ page }) => {
  await page.route("**/fixtures/baseline-*.json", async (route) => {
    await new Promise((r) => setTimeout(r, 900));
    await route.continue();
  });
  await page.route("**/fixtures/optimize-*.json", async (route) => {
    await new Promise((r) => setTimeout(r, 900));
    await route.continue();
  });

  await page.goto("/wizard/facility");
  await page.getByRole("button", { name: "San Francisco, CA" }).click();
  await page.getByLabel("Floor area (sqft)").fill("50000");
  await page.getByRole("button", { name: "Next", exact: true }).click();

  await expect(page.getByText(/Building the baseline for ZIP 94105/)).toBeVisible();

  await expect(page.getByText("Monthly load profile")).toBeVisible({
    timeout: 15000,
  });
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page).toHaveURL(/\/wizard\/scenario/);
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page).toHaveURL(/\/wizard\/results/);

  await expect(page.getByText("Calculating: Asset sizing")).toBeVisible();
  await expect(
    page.getByRole("progressbar", { name: "Asset sizing and hourly dispatch" }),
  ).toBeVisible();
});

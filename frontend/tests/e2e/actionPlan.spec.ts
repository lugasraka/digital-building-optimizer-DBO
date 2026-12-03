import { expect, test, type Page } from "@playwright/test";

async function completeWizard(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "San Francisco, CA" }).click();
  await page.getByLabel("Floor area (sqft)").fill("50000");
  await page.getByRole("button", { name: "Next", exact: true }).click();

  await expect(page).toHaveURL(/\/wizard\/baseline/);
  await expect(page.getByText("Monthly load profile")).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();

  await expect(page).toHaveURL(/\/wizard\/scenario/);
  await page.getByRole("button", { name: "Next", exact: true }).click();

  await expect(page).toHaveURL(/\/wizard\/results/);
  await expect(page.getByText("Recommended asset package")).toBeVisible();
  await expect(page.getByText("Climate resilience")).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();

  await expect(page).toHaveURL(/\/wizard\/summary/);
  await expect(page.getByText("Executive summary")).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page).toHaveURL(/\/wizard\/action/);
  await expect(page.getByText("Decision gates")).toBeVisible();
}

test("action plan saves a project and reopens it from Projects", async ({
  page,
}) => {
  await completeWizard(page);

  await page.getByLabel("Project name").fill("SF Office Screening");
  await page.getByRole("button", { name: "Save project" }).click();
  await expect(page.getByText("Project saved in this browser.")).toBeVisible();

  await page.getByRole("button", { name: "View projects" }).click();
  await expect(page).toHaveURL(/\/projects/);
  await expect(page.getByText("SF Office Screening")).toBeVisible();

  await page.getByRole("button", { name: "Open action plan" }).click();
  await expect(page).toHaveURL(/\/wizard\/action/);
  await expect(page.getByLabel("Project name")).toHaveValue("SF Office Screening");
});

test("share link re-runs the analysis from inputs", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await completeWizard(page);

  await page.getByRole("button", { name: "Copy share link" }).click();
  await expect(page.getByText(/Share link copied/)).toBeVisible();
  const url = await page.evaluate(() => navigator.clipboard.readText());
  expect(url).toContain("/wizard/results?d=");

  const shared = await context.newPage();
  await shared.goto(url);
  await expect(shared).toHaveURL(/\/wizard\/results/);
  await expect(shared.getByText("Recommended asset package")).toBeVisible();
  await expect(shared.getByText("Climate resilience")).toBeVisible();
});

test("mobile layout exposes the compact step indicator without overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByText("Step 1 of 6")).toBeVisible();

  await page.getByRole("button", { name: "San Francisco, CA" }).click();
  await page.getByLabel("Floor area (sqft)").fill("50000");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByText("Monthly load profile")).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1,
  );
  expect(overflow).toBe(false);
});

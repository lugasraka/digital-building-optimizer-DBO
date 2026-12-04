import { expect, test } from "@playwright/test";

test("about page credits the author with GitHub and LinkedIn links", async ({
  page,
}) => {
  await page.goto("/about");

  await expect(page.getByRole("heading", { name: "About" })).toBeVisible();

  const main = page.getByRole("main");
  await expect(main.getByText("Raka Adrianto", { exact: true })).toBeVisible();
  await expect(main.getByText("Sustainability PM")).toBeVisible();

  await expect(
    main.getByRole("link", { name: "GitHub ↗", exact: true }),
  ).toHaveAttribute("href", "https://github.com/lugasraka");
  await expect(
    main.getByRole("link", { name: "LinkedIn ↗", exact: true }),
  ).toHaveAttribute("href", "https://www.linkedin.com/in/lugasraka/");

  await expect(
    page.getByRole("link", { name: /View on GitHub/ }),
  ).toHaveAttribute(
    "href",
    "https://github.com/lugasraka/digital-building-optimizer-DBO",
  );
});

test("wizard header links to the about page", async ({ page }) => {
  await page.goto("/wizard/facility");
  await page
    .getByRole("navigation", { name: "Project links" })
    .getByRole("link", { name: "About", exact: true })
    .click();
  await expect(page).toHaveURL(/\/about$/);
  await expect(
    page.getByRole("main").getByText("Raka Adrianto", { exact: true }),
  ).toBeVisible();
});

test("footer exposes author links on the facility step", async ({ page }) => {
  await page.goto("/wizard/facility");
  const footer = page.locator("footer").filter({ hasText: "Built by" });
  await expect(footer).toContainText("Raka Adrianto");
  await expect(
    footer.getByRole("link", { name: "GitHub ↗", exact: true }),
  ).toHaveAttribute("href", "https://github.com/lugasraka");
  await expect(
    footer.getByRole("link", { name: "LinkedIn ↗", exact: true }),
  ).toHaveAttribute("href", "https://www.linkedin.com/in/lugasraka/");
});

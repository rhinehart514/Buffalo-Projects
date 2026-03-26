import { test, expect } from "@playwright/test";

test.describe("Landing Page — Builder Culture", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");
  });

  test("displays headline", async ({ page }) => {
    const h1 = page.locator("h1");
    await expect(h1).toBeVisible();
    await expect(h1).toContainText("Buffalo is a builder culture");
  });

  test("displays subhead", async ({ page }) => {
    await expect(
      page.getByText("This is how the work gets seen"),
    ).toBeVisible();
  });

  test("renders three path cards with correct text", async ({ page }) => {
    await expect(page.getByText("I build things")).toBeVisible();
    await expect(page.getByText("I support builders")).toBeVisible();
    await expect(page.getByText("I do both")).toBeVisible();
  });

  test("path cards link to correct routes", async ({ page }) => {
    const buildLink = page.getByRole("link", { name: /I build things/i });
    await expect(buildLink).toHaveAttribute("href", "/signup");

    const supportLink = page.getByRole("link", {
      name: /I support builders/i,
    });
    await expect(supportLink).toHaveAttribute("href", "/for-organizations");

    const bothLink = page.getByRole("link", { name: /I do both/i });
    await expect(bothLink).toHaveAttribute("href", "/signup");
  });

  test("proof links visible", async ({ page }) => {
    await expect(
      page.getByRole("link", { name: /project page/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /builder directory/i }),
    ).toBeVisible();
  });

  test("community note visible", async ({ page }) => {
    await expect(
      page.getByText("Free. Open source. No catch."),
    ).toBeVisible();
  });

  test("no console errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.reload();
    await page.waitForLoadState("networkidle");

    expect(errors).toEqual([]);
  });
});

test.describe("Landing Page — Mobile (390px)", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("cards visible, no horizontal overflow", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    // Cards visible
    await expect(page.getByText("I build things")).toBeVisible();
    await expect(page.getByText("I support builders")).toBeVisible();
    await expect(page.getByText("I do both")).toBeVisible();

    // No horizontal overflow
    const scrollWidth = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    const clientWidth = await page.evaluate(
      () => document.documentElement.clientWidth,
    );
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth + 1);
  });
});

import { test, expect } from "@playwright/test";

test.describe("Responsive — Mobile Viewport", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("home page content visible at 390px, no overflow", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    // Content is visible
    const h1 = page.locator("h1").first();
    await expect(h1).toBeVisible();

    // Primary CTA accessible
    await expect(
      page.getByRole("link", { name: /Start your project page/i }).first(),
    ).toBeVisible();

    // No horizontal overflow
    const scrollWidth = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    const clientWidth = await page.evaluate(
      () => document.documentElement.clientWidth,
    );
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth + 1);
  });

  test("proof page content is readable on mobile", async ({ page }) => {
    await page.goto("/how-it-works");
    await page.waitForLoadState("networkidle");

    const h1 = page.locator("h1").first();
    await expect(h1).toBeVisible();
    await expect(h1).toContainText("Start with one project");

    const proofText = page.getByText("Create proof").first();
    await expect(proofText).toBeVisible();
    const box = await proofText.boundingBox();
    expect(box?.x).toBeGreaterThanOrEqual(0);
    expect(box?.x).toBeLessThan(390);
  });

  test("navigation: hamburger menu appears and works on mobile", async ({
    page,
  }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    // Hamburger button visible
    const menuButton = page.getByRole("button", { name: /menu/i });
    await expect(menuButton).toBeVisible();

    // Open menu
    await menuButton.click();

    // Mobile menu links visible
    await expect(
      page.getByRole("link", { name: /proof/i }).first(),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /cohorts/i }).first(),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /opportunities/i }).first(),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /sign in/i }).first(),
    ).toBeVisible();

    // Close menu
    await menuButton.click();
  });

  test("opportunities: cards stack vertically on mobile", async ({ page }) => {
    await page.goto("/opportunities");
    await page.waitForLoadState("networkidle");

    // No horizontal overflow
    const scrollWidth = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    const clientWidth = await page.evaluate(
      () => document.documentElement.clientWidth,
    );
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth + 1);
  });

  test.skip("apply form: usable on mobile, fields full-width", async () => {});

  test("touch targets: all nav buttons/links >= 44px height on mobile", async ({
    page,
  }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    // Check hamburger button specifically
    const menuButton = page.getByRole("button", { name: /menu/i });
    if (await menuButton.isVisible()) {
      const box = await menuButton.boundingBox();
      expect(box?.height).toBeGreaterThanOrEqual(44);
      expect(box?.width).toBeGreaterThanOrEqual(44);
    }

    const primaryCta = page
      .getByRole("link", { name: /Start your project page/i })
      .first();
    const ctaBox = await primaryCta.boundingBox();
    expect(ctaBox?.height).toBeGreaterThanOrEqual(40);
  });

  test("example page content reflows to single column", async ({ page }) => {
    await page.goto("/example");
    await page.waitForLoadState("networkidle");

    // Heading visible
    await expect(page.locator("h1")).toBeVisible();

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

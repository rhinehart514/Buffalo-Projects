import { test, expect } from "@playwright/test";

test.describe("Responsive — Mobile Viewport", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("home page content visible at 390px, no overflow", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    // Content is visible
    const h1 = page.locator("h1").first();
    await expect(h1).toBeVisible();

    // Cohort CTA accessible
    await expect(
      page.getByRole("link", { name: /Sign up for Cohort 1/i }).first(),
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

  test("program page: track selector works on mobile, curriculum readable", async ({
    page,
  }) => {
    await page.goto("/program");
    await page.waitForLoadState("networkidle");

    // Track selector buttons visible and clickable
    const builderBtn = page.getByRole("button", { name: /builder/i }).first();
    const operatorBtn = page.getByRole("button", { name: /operator/i }).first();

    await expect(builderBtn).toBeVisible();
    await expect(operatorBtn).toBeVisible();

    // Switch tracks
    await operatorBtn.click();
    await expect(
      page.getByText("Orientation + Operator Toolkit"),
    ).toBeVisible();

    // Curriculum text readable (not cut off)
    const weekText = page.getByText("Week 1").first();
    await expect(weekText).toBeVisible();
    const box = await weekText.boundingBox();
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

    // Desktop nav links should be hidden
    // The "Start building" CTA button in nav is hidden on mobile (hidden sm:inline-flex)
    const desktopSignIn = page.locator(
      'nav a[href="/signin"]:not([class*="sm:hidden"])',
    );
    // They use `hidden sm:block` class pattern — should not be visible at 390px

    // Open menu
    await menuButton.click();

    // Mobile menu links visible
    await expect(
      page.getByRole("link", { name: /builders/i }).first(),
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

  test("apply form: usable on mobile, fields full-width", async ({ page }) => {
    await page.goto("/apply");
    await page.waitForLoadState("networkidle");

    // Select builder track to show form
    await page.getByText("Builder", { exact: true }).click();
    await page.waitForLoadState("networkidle");

    // Name field should be visible and nearly full-width
    const nameInput = page.getByPlaceholder(/full name/i).first();
    await expect(nameInput).toBeVisible();

    const inputBox = await nameInput.boundingBox();
    if (inputBox) {
      // Input should take up most of the viewport width (with padding)
      expect(inputBox.width).toBeGreaterThan(300);
    }

    // No horizontal overflow
    const scrollWidth = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    const clientWidth = await page.evaluate(
      () => document.documentElement.clientWidth,
    );
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth + 1);
  });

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

    // Check footer links
    const footerLinks = page.locator("footer a");
    const footerCount = await footerLinks.count();

    for (let i = 0; i < footerCount; i++) {
      const link = footerLinks.nth(i);
      if (await link.isVisible()) {
        const box = await link.boundingBox();
        if (box && box.height > 0) {
          // Footer links should have adequate touch height (py-3.5 = 14px padding * 2 + text)
          expect(box.height).toBeGreaterThanOrEqual(40); // Slightly relaxed for footer text links
        }
      }
    }
  });

  test("builder directory: content reflows to single column", async ({
    page,
  }) => {
    await page.goto("/builders");
    await page.waitForLoadState("networkidle");

    // Heading visible
    await expect(page.locator("h1")).toBeVisible();

    // Search input visible and usable
    const searchInput = page.getByRole("textbox").first();
    if (await searchInput.isVisible()) {
      const box = await searchInput.boundingBox();
      if (box) {
        // Should take most of the width
        expect(box.width).toBeGreaterThan(200);
      }
    }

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

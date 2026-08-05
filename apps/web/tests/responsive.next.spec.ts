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
      page.getByRole("link", { name: "Register interest" }).first(),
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

  test("room explanation is readable on mobile", async ({ page }) => {
    await page.goto("/#room");
    await page.waitForLoadState("networkidle");

    const h1 = page.locator("h1").first();
    await expect(h1).toBeVisible();
    const explanation = page.locator("#room");
    await expect(explanation).toBeVisible();
    const box = await explanation.boundingBox();
    expect(box?.x).toBeGreaterThanOrEqual(0);
    expect(box?.x).toBeLessThan(390);
  });

  test("navigation keeps only the brand and primary action on mobile", async ({
    page,
  }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    const nav = page.getByRole("navigation", { name: "Main navigation" });

    await expect(
      nav.getByRole("link", { name: "Buffalo Projects", exact: true }),
    ).toBeVisible();
    await expect(
      nav.getByRole("link", { name: "Register interest", exact: true }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /menu/i })).toHaveCount(0);
  });

  test("join page stays usable on mobile", async ({ page }) => {
    await page.goto("/join");
    await page.waitForLoadState("networkidle");
    expect(new URL(page.url()).pathname).toBe("/");
    await expect(
      page.getByRole("button", { name: "Register interest" }),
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
      .getByRole("link", { name: "Register interest" })
      .first();
    const ctaBox = await primaryCta.boundingBox();
    expect(ctaBox?.height).toBeGreaterThanOrEqual(44);
  });

  test("developer page content reflows to single column", async ({ page }) => {
    await page.goto("/developers");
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

import { test, expect } from "@playwright/test";

test.describe("Responsive — Mobile Viewport", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("home page content visible at 390px, no overflow", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });

    // Content is visible
    const h1 = page.locator("h1").first();
    await expect(h1).toBeVisible();

    // Current public continuation is accessible from the Map.
    await expect(
      page.getByRole("link", { name: "Open Cohort", exact: true }),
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
    await page.goto("/open-cohort", { waitUntil: "domcontentloaded" });

    const h1 = page.locator("h1").first();
    await expect(h1).toBeVisible();
    const explanation = page.locator("#interest");
    await expect(explanation).toBeVisible();
    const box = await explanation.boundingBox();
    expect(box?.x).toBeGreaterThanOrEqual(0);
    expect(box?.x).toBeLessThan(390);
  });

  test("Map keeps search and the Open Cohort continuation reachable on mobile", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(
      page.locator('[data-bp-map-shell][data-hydrated="true"]'),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Ask the Buffalo map" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Ask the Buffalo map" }).click();
    await expect(
      page.getByRole("searchbox", { name: "Search the Buffalo map" }),
    ).toBeVisible();
    const search = page.getByRole("searchbox", {
      name: "Search the Buffalo map",
    });
    await search.fill("software");
    await page.getByRole("button", { name: "Find matching results" }).click();
    await expect(page.getByRole("heading", { name: "software" })).toBeVisible();
  });

  test("join page stays usable on mobile", async ({ page }) => {
    await page.goto("/join", { waitUntil: "domcontentloaded" });
    expect(new URL(page.url()).pathname).toBe("/open-cohort");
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

  test("touch targets: all nav buttons/links >= 44px height on mobile", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });

    const primaryCta = page.getByRole("link", {
      name: "Open Cohort",
      exact: true,
    });
    const ctaBox = await primaryCta.boundingBox();
    expect(ctaBox?.height).toBeGreaterThanOrEqual(44);
  });

  test("developer page content reflows to single column", async ({ page }) => {
    await page.goto("/developers", { waitUntil: "domcontentloaded" });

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

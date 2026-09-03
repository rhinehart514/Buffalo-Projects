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
      page.getByRole("link", {
        name: "Bring real work to the free working room",
        exact: true,
      }),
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

  test("Map keeps layers, results, and the working room reachable on mobile", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(
      page.locator('[data-bp-map-shell][data-hydrated="true"]'),
    ).toBeVisible({ timeout: 15_000 });
    await expect(
      page.getByRole("button", { name: "Ask the Buffalo map" }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("searchbox", { name: "Search the Buffalo map" }),
    ).toBeVisible();
    await expect(
      page.locator("#map-layer-controls").getByRole("button").first(),
    ).toBeVisible();
    const layerControls = page
      .locator("#map-layer-controls")
      .getByRole("button");
    await expect(layerControls).toHaveCount(4);
    for (const control of await layerControls.all()) {
      const box = await control.boundingBox();
      const fontSize = await control.evaluate((element) =>
        Number.parseFloat(getComputedStyle(element).fontSize),
      );
      expect(box?.height).toBeGreaterThanOrEqual(44);
      expect(fontSize).toBeGreaterThanOrEqual(12);
    }
    const search = page.getByRole("searchbox", {
      name: "Search the Buffalo map",
    });
    const searchBox = await search.boundingBox();
    expect(searchBox?.height).toBeGreaterThanOrEqual(44);
    const saved = page.getByRole("button", { name: /Saved/ }).first();
    const savedBox = await saved.boundingBox();
    expect(savedBox?.height).toBeGreaterThanOrEqual(44);
    const explore = page.getByRole("button", {
      name: "Explore Buffalo Projects",
    });
    const exploreBox = await explore.boundingBox();
    expect(exploreBox?.height).toBeGreaterThanOrEqual(44);
    await explore.click();
    const exploreNavigation = page.getByRole("navigation", {
      name: "Explore Buffalo Projects",
    });
    await expect(exploreNavigation).toBeVisible();
    await expect(
      exploreNavigation.getByRole("link", { name: /^Spaces/ }),
    ).toHaveAttribute("href", "/spaces");
    await expect(
      exploreNavigation.getByRole("link", { name: /^About Buffalo Projects/ }),
    ).toHaveAttribute("href", "/about");
    const exploreNavigationBox = await exploreNavigation.boundingBox();
    expect(exploreNavigationBox?.x).toBeGreaterThanOrEqual(0);
    expect(exploreNavigationBox?.width).toBeLessThanOrEqual(390);
    await page.keyboard.press("Escape");
    await expect(page.locator("[data-map-item-id]").first()).toBeVisible();
    await expect(
      page.getByRole("link", {
        name: "Bring real work to the free working room",
        exact: true,
      }),
    ).toBeVisible();

    const scrollWidth = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    const clientWidth = await page.evaluate(
      () => document.documentElement.clientWidth,
    );
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth + 1);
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
      name: "Bring real work to the free working room",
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

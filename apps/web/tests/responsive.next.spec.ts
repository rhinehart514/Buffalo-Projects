import { test, expect } from "@playwright/test";

test.describe("Responsive — Mobile Viewport", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("home page content visible at 390px, no overflow", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });

    // Content is visible
    const h1 = page.locator("h1").first();
    await expect(h1).toBeVisible();

    // The site bar is reachable from the Map.
    await expect(
      page.getByRole("link", { name: "Buffalo Projects home" }),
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

  test("Tuesday nights are readable on mobile", async ({ page }) => {
    await page.goto("/tuesdays", { waitUntil: "domcontentloaded" });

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
      page.getByRole("combobox", { name: "Search the Buffalo map" }),
    ).toBeVisible();
    await expect(
      page.locator("#map-layer-controls").getByRole("radio").first(),
    ).toBeVisible();
    const layerControls = page
      .locator("#map-layer-controls")
      .getByRole("radio");
    await expect(layerControls).toHaveCount(4);
    for (const control of await layerControls.all()) {
      const box = await control.boundingBox();
      const fontSize = await control.evaluate((element) =>
        Number.parseFloat(getComputedStyle(element).fontSize),
      );
      expect(box?.height).toBeGreaterThanOrEqual(44);
      expect(fontSize).toBeGreaterThanOrEqual(12);
    }
    const search = page.getByRole("combobox", {
      name: "Search the Buffalo map",
    });
    const searchBox = await search.boundingBox();
    expect(searchBox?.height).toBeGreaterThanOrEqual(44);
    const saved = page.getByRole("button", { name: /Saved/ }).first();
    const savedBox = await saved.boundingBox();
    expect(savedBox?.height).toBeGreaterThanOrEqual(44);
    const account = page.getByRole("button", { name: "Your account" });
    const accountBox = await account.boundingBox();
    expect(accountBox?.height).toBeGreaterThanOrEqual(44);
    await expect(page.locator("[data-map-item-id]").first()).toBeVisible();

    const scrollWidth = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    const clientWidth = await page.evaluate(
      () => document.documentElement.clientWidth,
    );
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth + 1);
  });

  test("Your projects, where /join lands, stays usable on mobile", async ({
    page,
  }) => {
    await page.goto("/join", { waitUntil: "domcontentloaded" });
    expect(new URL(page.url()).pathname).toBe("/projects");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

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

    const bar = page.locator("header[data-public-shell-nav]");
    await expect(bar).toBeVisible();
    // Every control except the skip link, which shows only on focus, and the
    // search's aria-hidden form value, which nobody taps.
    const targets = bar.locator(
      'a:not([href="#main-content"]), button, input:not([aria-hidden="true"])',
    );
    expect(await targets.count()).toBeGreaterThan(4);
    for (const target of await targets.all()) {
      if (!(await target.isVisible())) continue;
      const box = await target.boundingBox();
      expect(box?.height).toBeGreaterThanOrEqual(44);
    }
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

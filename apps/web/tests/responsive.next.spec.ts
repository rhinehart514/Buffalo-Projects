import { test, expect } from "@playwright/test";

import { openMap } from "./support/openMap";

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

  test("Map keeps search, layers and results reachable on mobile", async ({
    page,
  }) => {
    await openMap(page);
    await expect(
      page.getByRole("searchbox", { name: "Search the map of Buffalo" }),
    ).toBeVisible();
    await expect(
      page.locator("#map-layer-controls").getByRole("radio").first(),
    ).toBeVisible();
    const layerControls = page
      .locator("#map-layer-controls")
      .getByRole("radio");
    await expect(layerControls).toHaveCount(3);
    for (const control of await layerControls.all()) {
      const box = await control.boundingBox();
      const fontSize = await control.evaluate((element) =>
        Number.parseFloat(getComputedStyle(element).fontSize),
      );
      expect(box?.height).toBeGreaterThanOrEqual(44);
      expect(fontSize).toBeGreaterThanOrEqual(12);
    }
    const search = page.getByRole("searchbox", {
      name: "Search the map of Buffalo",
    });
    const searchBox = await search.boundingBox();
    expect(searchBox?.height).toBeGreaterThanOrEqual(44);
    await expect(page.locator("[data-map-item-id]").first()).toBeVisible();

    const scrollWidth = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    const clientWidth = await page.evaluate(
      () => document.documentElement.clientWidth,
    );
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth + 1);
  });

  test("Projects stays usable on mobile", async ({ page }) => {
    await page.goto("/projects", { waitUntil: "domcontentloaded" });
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

  test("every control in the phone's bar and box is at least 44px tall", async ({
    page,
  }) => {
    await page.goto("/jobs", { waitUntil: "domcontentloaded" });

    const targets = page.locator(
      "[data-public-bar] button, [data-ask-bar] :is(button, input)",
    );
    await expect(targets).toHaveCount(3);
    for (const target of await targets.all()) {
      const box = await target.boundingBox();
      expect(
        box?.height,
        (await target.textContent()) ?? "",
      ).toBeGreaterThanOrEqual(44);
    }
  });

  for (const path of ["/funding", "/organizations"]) {
    test(`${path} keeps every tile inside the phone's width`, async ({
      page,
    }) => {
      await page.goto(path, { waitUntil: "domcontentloaded" });
      const rows = page.locator('[data-look="tiles"] tbody tr:visible');
      await expect(rows.first()).toBeVisible();
      const widest = await rows.evaluateAll((all) =>
        Math.max(...all.map((row) => row.getBoundingClientRect().right)),
      );
      const width = page.viewportSize()?.width ?? 0;
      expect(widest).toBeLessThanOrEqual(width);
    });
  }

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

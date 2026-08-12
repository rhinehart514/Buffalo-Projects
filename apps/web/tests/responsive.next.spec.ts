import { test, expect } from "@playwright/test";

test.describe("Responsive — Mobile Viewport", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });

  test("design library is visible at 390px with no overflow", async ({
    page,
  }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    // Content is visible
    const h1 = page.locator("h1").first();
    await expect(h1).toBeVisible();

    await expect(page).toHaveURL(/\/design$/);
    await expect(
      page
        .getByRole("navigation", { name: "Design library sections" })
        .getByRole("link", { name: "Color", exact: true }),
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

  test("component sections are reachable on mobile", async ({ page }) => {
    await page.goto("/design#inputs");
    await page.waitForLoadState("networkidle");

    const h1 = page.locator("h1").first();
    await expect(h1).toBeVisible();
    const inputs = page.locator("#inputs");
    await expect(inputs).toBeVisible();
    await expect(page.getByText("One control line (h-9)")).toBeVisible();
    const box = await inputs.boundingBox();
    expect(box?.x).toBeGreaterThanOrEqual(0);
    expect(box?.x).toBeLessThan(390);
  });

  test("the library replaces the inherited public navigation", async ({
    page,
  }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    await expect(
      page.getByRole("navigation", { name: "Main navigation" }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("navigation", { name: "Design library sections" }),
    ).toBeVisible();
  });

  test("join page stays usable on mobile", async ({ page }) => {
    await page.goto("/join");
    await page.waitForLoadState("networkidle");
    await expect(page).toHaveURL(/\/design$/);
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "One system. Real components.",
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

  test("touch targets: library navigation stays at least 44px on mobile", async ({
    page,
  }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    const undersized = await page
      .getByRole("navigation", { name: "Design library sections" })
      .locator("a[href]:visible")
      .evaluateAll((elements) =>
        elements
          .filter(
            (element) =>
              !(element.getRootNode() instanceof ShadowRoot) ||
              (element.getRootNode() as ShadowRoot).host.tagName !==
                "NEXTJS-PORTAL",
          )
          .map((element) => {
            const rect = element.getBoundingClientRect();
            return {
              name:
                element.getAttribute("aria-label") ||
                element.textContent?.trim().replace(/\s+/g, " ").slice(0, 80) ||
                element.tagName.toLowerCase(),
              width: Math.round(rect.width),
              height: Math.round(rect.height),
            };
          })
          .filter(({ width, height }) => width < 44 || height < 44),
      );

    expect(undersized).toEqual([]);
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

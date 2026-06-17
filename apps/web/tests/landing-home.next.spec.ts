import { test, expect } from "@playwright/test";

test.describe("Landing Page", () => {
  test.setTimeout(60_000);

  test.beforeEach(async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded", timeout: 45_000 });
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Start with what you shipped",
      }),
    ).toBeVisible({ timeout: 15_000 });
    // let the pixel-reveal overlay finish so below-fold clicks aren't blocked
    await page.waitForTimeout(1800);
  });

  test("renders the hero: headline, composer, and account paths", async ({
    page,
  }) => {
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Start with what you shipped",
      }),
    ).toBeVisible();
    await expect(
      page.getByText(
        /Turn any link, file, screenshot, or note into a project record/i,
      ),
    ).toBeVisible();
    await expect(
      page.getByPlaceholder(/paste a link or describe the project/i),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Create project" }),
    ).toBeVisible();
    // an account path in the nav and a /join path in the main content
    await expect(page.locator('header a[href*="/join"]:visible')).toBeVisible();
    await expect(page.locator('main a[href*="/join"]').first()).toBeVisible();
  });

  test("shows the scroll-based feature story", async ({ page }) => {
    await expect(
      page.getByRole("heading", {
        name: "One link that explains everything you've built.",
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "It writes itself from your tools." }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Built to be read by AI, too." }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Show what you shipped." }),
    ).toBeVisible();
  });

  test("closing CTA routes into the project-first join flow", async ({
    page,
  }) => {
    await page.getByRole("link", { name: "Start with one project" }).click();

    await expect(page).toHaveURL(/\/join/, { timeout: 15_000 });
  });

  test("desktop landing has no horizontal overflow", async ({ page }) => {
    const dimensions = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));

    expect(dimensions.scrollWidth).toBeLessThanOrEqual(
      dimensions.clientWidth + 1,
    );
  });

  test("no console errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Start with what you shipped",
      }),
    ).toBeVisible();

    expect(errors).toEqual([]);
  });
});

test.describe("Landing Page — Mobile (390px)", () => {
  test.setTimeout(60_000);
  test.use({ viewport: { width: 390, height: 844 } });

  test("composer visible, no viewport overflow", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded", timeout: 45_000 });

    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Start with what you shipped",
      }),
    ).toBeVisible({ timeout: 15_000 });
    await expect(
      page.getByPlaceholder(/paste a link or describe the project/i),
    ).toBeVisible();
    await page.waitForTimeout(750);

    const dimensions = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(dimensions.scrollWidth).toBeLessThanOrEqual(
      dimensions.clientWidth + 1,
    );
  });
});

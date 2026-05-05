import { test, expect } from "@playwright/test";

test.describe("Landing Page", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");
  });

  test("displays hero headline", async ({ page }) => {
    const h1 = page.locator("h1");
    await expect(h1).toBeVisible();
    await expect(h1).toContainText("Your work is the resume");
    await expect(h1).toContainText("Everything else is theater");
  });

  test("displays subline with value proposition", async ({ page }) => {
    await expect(
      page.getByText("Link repos, live URLs, and milestones"),
    ).toBeVisible();
  });

  test("primary CTA navigates to signup", async ({ page }) => {
    const cta = page
      .getByRole("link", {
        name: /Start your project page/i,
      })
      .first();
    await expect(cta).toBeVisible();
    await expect(cta).toHaveAttribute("href", "/join");
  });

  test("product mockup is visible", async ({ page }) => {
    await expect(
      page.getByText("buffaloprojects.com/b/jacob-rhinehart"),
    ).toBeVisible();
  });

  test("three value props visible on scroll", async ({ page }) => {
    await page.evaluate(() =>
      window.scrollTo(0, document.body.scrollHeight / 2),
    );
    await page.waitForTimeout(500);

    await expect(page.getByText("Artifacts, not adjectives")).toBeVisible();
    await expect(page.getByText("Your work gets witnessed")).toBeVisible();
    await expect(page.getByText("Be found for what you build")).toBeVisible();
  });

  test("closing CTA and tagline visible", async ({ page }) => {
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(500);

    await expect(page.getByText("Free. Open-source. Always.")).toBeVisible();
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

  test("hero visible, no horizontal overflow", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    await expect(page.locator("h1")).toBeVisible();
    await expect(
      page.getByRole("link", { name: /Start your project page/i }).first(),
    ).toBeVisible();

    const scrollWidth = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    const clientWidth = await page.evaluate(
      () => document.documentElement.clientWidth,
    );
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth + 1);
  });
});

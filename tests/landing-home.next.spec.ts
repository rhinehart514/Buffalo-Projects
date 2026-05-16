import { test, expect } from "@playwright/test";

test.describe("Landing Page", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");
  });

  test("displays hero headline", async ({ page }) => {
    const h1 = page.locator("h1");
    await expect(h1).toBeVisible();
    await expect(h1).toContainText("Get seen for what you build");
  });

  test("displays subline with value proposition", async ({ page }) => {
    await expect(
      page.getByText("Buffalo Projects turns your projects"),
    ).toBeVisible();
  });

  test("primary CTA navigates to signup", async ({ page }) => {
    const cta = page
      .getByRole("link", {
        name: /Create your page/i,
      })
      .first();
    await expect(cta).toBeVisible();
    await expect(cta).toHaveAttribute(
      "href",
      "/signup?intent=project-page&redirect=%2Fapp%2Fprojects%2Fnew",
    );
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

    await expect(page.getByText("Create a page people open")).toBeVisible();
    await expect(page.getByText("Show proof behind the work")).toBeVisible();
    await expect(
      page.getByText("Turn visibility into opportunity"),
    ).toBeVisible();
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
      page.getByRole("link", { name: /Create your page/i }).first(),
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

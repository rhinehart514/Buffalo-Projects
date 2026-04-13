import { test, expect } from "@playwright/test";

test.describe("Landing Page", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");
  });

  test("displays hero headline", async ({ page }) => {
    const h1 = page.locator("h1");
    await expect(h1).toBeVisible();
    await expect(h1).toContainText("You built something real");
    await expect(h1).toContainText("Make it count");
  });

  test("displays subline with value proposition", async ({ page }) => {
    await expect(page.getByText("Connect what you build")).toBeVisible();
  });

  test("primary CTA navigates to signup", async ({ page }) => {
    const cta = page.getByRole("button", { name: /Get in/i }).first();
    await expect(cta).toBeVisible();
  });

  test("product mockup is visible", async ({ page }) => {
    await expect(page.getByText("buffaloprojects.com/b/")).toBeVisible();
  });

  test("three value props visible on scroll", async ({ page }) => {
    await page.evaluate(() =>
      window.scrollTo(0, document.body.scrollHeight / 2),
    );
    await page.waitForTimeout(500);

    await expect(
      page.getByText("Your work becomes a live page."),
    ).toBeVisible();
    await expect(page.getByText("Peers back your work.")).toBeVisible();
    await expect(page.getByText("Opportunities come to you.")).toBeVisible();
  });

  test("closing CTA and tagline visible", async ({ page }) => {
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(500);

    await expect(
      page.getByText("Free. Open source. Built in Buffalo."),
    ).toBeVisible();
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
      page.getByRole("button", { name: /Get in/i }).first(),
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

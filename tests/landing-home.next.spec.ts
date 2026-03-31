import { test, expect } from "@playwright/test";

test.describe("Landing Page — Manifesto", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");
  });

  test("displays hero headline with builder culture message", async ({
    page,
  }) => {
    const h1 = page.locator("h1");
    await expect(h1).toBeVisible();
    await expect(h1).toContainText("Buffalo has builders");
  });

  test("displays Buffalo Projects eyebrow", async ({ page }) => {
    await expect(page.getByText("Buffalo Projects")).toBeVisible();
  });

  test("displays Cohort 1 CTA", async ({ page }) => {
    const signupLink = page.getByRole("link", {
      name: /Sign up for Cohort 1/i,
    });
    await expect(signupLink.first()).toBeVisible();
    await expect(signupLink.first()).toHaveAttribute("href", "/signup");
  });

  test("displays Get involved link", async ({ page }) => {
    const involvedLink = page.getByRole("link", {
      name: /Get involved/i,
    });
    await expect(involvedLink.first()).toBeVisible();
  });

  test("belief lines exist in DOM", async ({ page }) => {
    const beliefs = page.locator("[data-belief]");
    await expect(beliefs).toHaveCount(5);
    await expect(beliefs.first()).toContainText("credential");
  });

  test("Cohort 1 section visible on scroll", async ({ page }) => {
    // Scroll past hero and beliefs
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(500);

    await expect(page.getByText("Cohort 1").first()).toBeVisible();
    await expect(
      page.getByText(
        /looking for people who believe/i,
      ),
    ).toBeVisible();
  });

  test("cohort stats display correct values", async ({ page }) => {
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(500);

    await expect(page.getByText("5").first()).toBeVisible();
    await expect(page.getByText("~20")).toBeVisible();
    await expect(page.getByText("$0")).toBeVisible();
  });

  test("three role links present with correct routes", async ({ page }) => {
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(500);

    // Builders -> signup
    const buildersLink = page.getByRole("link", { name: /Builders/i }).first();
    await expect(buildersLink).toBeVisible();
    await expect(buildersLink).toHaveAttribute("href", "/signup");

    // Mentors -> mentor
    const mentorsLink = page.getByRole("link", { name: /Mentors/i }).first();
    await expect(mentorsLink).toBeVisible();
    await expect(mentorsLink).toHaveAttribute("href", "/mentor");

    // Organizations -> for-organizations
    const orgsLink = page
      .getByRole("link", { name: /Organizations/i })
      .first();
    await expect(orgsLink).toBeVisible();
    await expect(orgsLink).toHaveAttribute("href", "/for-organizations");
  });

  test("footer displays community message", async ({ page }) => {
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(300);

    await expect(
      page.getByText(/Rooted in Buffalo/i),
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

    // Hero visible
    await expect(page.locator("h1")).toBeVisible();
    await expect(
      page.getByRole("link", { name: /Sign up for Cohort 1/i }).first(),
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

  test("roles section accessible on mobile scroll", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(500);

    await expect(
      page.getByText(/role for everyone/i),
    ).toBeVisible();
  });
});

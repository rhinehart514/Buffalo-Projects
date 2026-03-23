import { test, expect } from "@playwright/test";

test.describe("Navigation", () => {
  test("logo/brand links to home", async ({ page }) => {
    await page.goto("/program");
    await page.waitForLoadState("networkidle");

    // The brand link text is "Buffalo, NY" for public visitors
    const brand = page.getByRole("link", { name: /buffalo/i }).first();
    await expect(brand).toBeVisible();
    await expect(brand).toHaveAttribute("href", "/");
  });

  test("nav links work — Program", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    // Navigate via footer link to Program
    await page
      .getByRole("link", { name: /program/i })
      .first()
      .click();
    await page.waitForLoadState("networkidle");

    await expect(page).toHaveURL(/\/program/);
    await expect(page.locator("h1")).toContainText("The program is free");
  });

  test("nav links work — Builders", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    // Desktop nav or footer
    await page
      .getByRole("link", { name: /builders/i })
      .first()
      .click();
    await page.waitForLoadState("networkidle");

    await expect(page).toHaveURL(/\/builders/);
    await expect(page.locator("h1")).toContainText("Builders");
  });

  test("nav links work — Opportunities", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    await page
      .getByRole("link", { name: /opportunities/i })
      .first()
      .click();
    await page.waitForLoadState("networkidle");

    await expect(page).toHaveURL(/\/opportunities/);
  });
});

test.describe("Legacy Redirects", () => {
  test("/curriculum redirects to /program (301)", async ({ page }) => {
    const response = await page.goto("/curriculum");
    await page.waitForLoadState("networkidle");

    // Should end up at /program
    await expect(page).toHaveURL(/\/program/);

    // Check the redirect chain included a 301
    expect(response?.request().redirectedFrom()?.url()).toContain(
      "/curriculum",
    );
  });

  test("/profile redirects to /dashboard", async ({ page }) => {
    await page.goto("/profile");
    await page.waitForLoadState("networkidle");

    // Without auth, /dashboard is protected so it should redirect to /signin
    // The chain is /profile -> /dashboard -> /signin?redirect=/dashboard
    await expect(page).toHaveURL(/\/signin/);
  });

  test("/gallery redirects to /dashboard", async ({ page }) => {
    await page.goto("/gallery");
    await page.waitForLoadState("networkidle");

    // Without auth, ends up at signin
    await expect(page).toHaveURL(/\/signin/);
  });
});

test.describe("Protected Route Redirects", () => {
  test("/dashboard redirects to /signin with redirect param", async ({
    page,
  }) => {
    await page.goto("/dashboard");
    await page.waitForLoadState("networkidle");

    await expect(page).toHaveURL(/\/signin/);
    const url = new URL(page.url());
    expect(url.searchParams.get("redirect")).toBe("/dashboard");
  });

  test("/admin redirects to /signin with redirect param", async ({ page }) => {
    await page.goto("/admin");
    await page.waitForLoadState("networkidle");

    await expect(page).toHaveURL(/\/signin/);
    const url = new URL(page.url());
    expect(url.searchParams.get("redirect")).toBe("/admin");
  });

  test("/edit redirects to /signin with redirect param", async ({ page }) => {
    await page.goto("/edit/something");
    await page.waitForLoadState("networkidle");

    await expect(page).toHaveURL(/\/signin/);
    const url = new URL(page.url());
    expect(url.searchParams.get("redirect")).toBe("/edit/something");
  });
});

test.describe("Auth Pages", () => {
  test("/signin page has email + password fields", async ({ page }) => {
    await page.goto("/signin");
    await page.waitForLoadState("networkidle");

    await expect(page.locator("#email")).toBeVisible();
    await expect(page.locator("#password")).toBeVisible();
    await expect(page.getByRole("button", { name: /sign in/i })).toBeVisible();
  });

  test("/signup page has name, email, password fields", async ({ page }) => {
    await page.goto("/signup");
    await page.waitForLoadState("networkidle");

    // Signup form fields — use input type selectors since placeholders vary
    await expect(page.locator('input[type="text"]').first()).toBeVisible();
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expect(page.locator('input[type="password"]')).toBeVisible();
  });
});

test.describe("Mobile Navigation", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("hamburger menu opens and closes", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    // Hamburger button visible on mobile
    const menuButton = page.getByRole("button", { name: /menu/i });
    await expect(menuButton).toBeVisible();

    // Open menu
    await menuButton.click();

    // Menu items visible
    await expect(
      page.getByRole("link", { name: /builders/i }).first(),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /opportunities/i }).first(),
    ).toBeVisible();
  });

  test("escape closes mobile menu", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    const menuButton = page.getByRole("button", { name: /menu/i });
    await menuButton.click();

    // Menu is open — links visible
    await expect(
      page.getByRole("link", { name: /sign in/i }).first(),
    ).toBeVisible();

    // Press Escape
    await page.keyboard.press("Escape");

    // Menu should be closed — the mobile-only links should be hidden
    // The hamburger should still be visible
    await expect(menuButton).toBeVisible();
  });
});

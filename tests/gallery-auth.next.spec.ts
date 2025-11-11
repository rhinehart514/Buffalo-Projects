import { test, expect } from "@playwright/test";

test.describe("Gallery Auth Flow", () => {
  test("redirects unauthenticated users to signin with redirect parameter", async ({
    page,
  }) => {
    // Visit gallery page without being logged in
    await page.goto("/gallery");

    // Should redirect to signin with ?redirect=/gallery
    await expect(page).toHaveURL(/\/signin\?redirect=%2Fgallery/);

    // Verify signin page loaded
    await expect(
      page.getByRole("heading", { name: /sign in/i }),
    ).toBeVisible();
  });

  test("authenticated users can access gallery directly", async ({
    page,
    context,
  }) => {
    // Skip if no E2E credentials
    if (!process.env.E2E_EMAIL || !process.env.E2E_PASSWORD) {
      test.skip();
      return;
    }

    // Sign in first
    await page.goto("/signin");

    // Wait for signin form
    await page.waitForSelector('input[type="email"]', { state: "visible" });

    // Fill in credentials
    await page.fill('input[type="email"]', process.env.E2E_EMAIL);
    await page.fill('input[type="password"]', process.env.E2E_PASSWORD);

    // Submit form
    await page.click('button[type="submit"]');

    // Wait for successful signin (should redirect to profile or home)
    await page.waitForURL(/\/(profile|$)/, { timeout: 10000 });

    // Now visit gallery page
    await page.goto("/gallery");

    // Should stay on gallery page (not redirect)
    await expect(page).toHaveURL(/\/gallery$/);

    // Should see gallery content (heading or grid)
    // Note: May show empty state if no published projects
    await expect(
      page.locator("text=/Gallery|No projects/i").first(),
    ).toBeVisible({ timeout: 5000 });
  });

  test("navigation includes Gallery link", async ({ page }) => {
    await page.goto("/");

    // Should see Gallery link in navigation
    const galleryLink = page.getByRole("link", { name: /gallery/i });
    await expect(galleryLink).toBeVisible();

    // Link should point to /gallery
    await expect(galleryLink).toHaveAttribute("href", "/gallery");
  });

  test("signin redirect parameter works correctly", async ({ page }) => {
    // Skip if no E2E credentials
    if (!process.env.E2E_EMAIL || !process.env.E2E_PASSWORD) {
      test.skip();
      return;
    }

    // Visit gallery page (should redirect to signin)
    await page.goto("/gallery");
    await expect(page).toHaveURL(/\/signin\?redirect=%2Fgallery/);

    // Sign in
    await page.waitForSelector('input[type="email"]', { state: "visible" });
    await page.fill('input[type="email"]', process.env.E2E_EMAIL);
    await page.fill('input[type="password"]', process.env.E2E_PASSWORD);
    await page.click('button[type="submit"]');

    // Should redirect back to gallery after successful signin
    await page.waitForURL(/\/gallery/, { timeout: 10000 });

    // Verify we're on gallery page
    await expect(page).toHaveURL(/\/gallery$/);
  });
});

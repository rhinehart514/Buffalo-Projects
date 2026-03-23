import { test, expect } from "@playwright/test";

test.describe("Auth guard — middleware redirects", () => {
  test("GET /dashboard without auth redirects to /signin with redirect param", async ({
    page,
  }) => {
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
    expect(page.url()).toContain("/signin");
    expect(page.url()).toContain("redirect=");
    expect(page.url()).toContain("source=middleware");
  });

  test("GET /admin without auth redirects to /signin with redirect param", async ({
    page,
  }) => {
    await page.goto("/admin", { waitUntil: "domcontentloaded" });
    expect(page.url()).toContain("/signin");
    expect(page.url()).toContain("redirect=");
    expect(page.url()).toContain("source=middleware");
  });

  test("GET /edit/BUF-XXXX without auth redirects to /signin", async ({
    page,
  }) => {
    await page.goto("/edit/BUF-XXXX", { waitUntil: "domcontentloaded" });
    expect(page.url()).toContain("/signin");
  });

  test("GET /pod without auth redirects to /signin", async ({ page }) => {
    await page.goto("/pod", { waitUntil: "domcontentloaded" });
    expect(page.url()).toContain("/signin");
  });
});

test.describe("Auth guard — signin page behavior after redirect", () => {
  test("Signin page renders with redirect query param preserved", async ({
    page,
  }) => {
    await page.goto("/signin?redirect=/dashboard&source=middleware", {
      waitUntil: "domcontentloaded",
    });
    // The signin form should be visible
    await expect(page.getByRole("heading", { name: /sign in/i })).toBeVisible();
    // The redirect param should be in the URL
    expect(page.url()).toContain("redirect=");
    expect(page.url()).toContain("dashboard");
  });

  test("Signin page has email and password fields", async ({ page }) => {
    await page.goto("/signin?redirect=/dashboard", {
      waitUntil: "domcontentloaded",
    });
    const email = page.locator('input[type="email"]');
    const password = page.locator('input[type="password"]');
    await expect(email).toBeVisible();
    await expect(password).toBeVisible();
  });
});

test.describe("Auth guard — signup page password strength", () => {
  test("Signup page has password strength indicator", async ({ page }) => {
    await page.goto("/signup", { waitUntil: "networkidle" });
    await expect(
      page.getByRole("heading", { name: /start building/i }),
    ).toBeVisible();

    // Type a password character-by-character to trigger React onChange
    const passwordInput = page.locator('input[type="password"]');
    await passwordInput.click();
    await page.keyboard.type("a", { delay: 50 });

    // Wait for React to re-render with password strength indicator
    await page.waitForTimeout(500);

    // Strength indicator should appear with requirement labels
    await expect(page.getByText("At least 8 characters")).toBeVisible({
      timeout: 10000,
    });
    await expect(page.getByText("Contains uppercase letter")).toBeVisible();
    await expect(page.getByText("Contains lowercase letter")).toBeVisible();
    await expect(page.getByText("Contains number")).toBeVisible();
  });

  test("Password strength updates as rules are satisfied", async ({ page }) => {
    await page.goto("/signup", { waitUntil: "networkidle" });

    const passwordInput = page.locator('input[type="password"]');

    // Weak password — only lowercase, type char by char for React
    await passwordInput.click();
    await page.keyboard.type("abc", { delay: 50 });
    await expect(page.getByText("Weak")).toBeVisible({ timeout: 10000 });

    // Strong password — all rules
    await passwordInput.fill("");
    await passwordInput.click();
    await page.keyboard.type("Abcdefg1", { delay: 50 });
    await expect(page.getByText("Strong")).toBeVisible({ timeout: 10000 });
  });
});

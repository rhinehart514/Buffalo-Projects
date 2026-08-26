import { test, expect } from "@playwright/test";

test.describe("Auth guard — middleware redirects", () => {
  test("GET /app without auth redirects to /signin with redirect param", async ({
    page,
  }) => {
    await page.goto("/app", { waitUntil: "domcontentloaded" });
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
    await page.goto("/signin?redirect=/app&source=middleware", {
      waitUntil: "domcontentloaded",
    });
    // The signin form should be visible
    await expect(
      page.getByRole("heading", { name: "Pick up where you left off." }),
    ).toBeVisible();
    // The redirect param should be in the URL
    const signinUrl = new URL(page.url());
    expect(signinUrl.searchParams.get("redirect")).toBe("/app");
    expect(signinUrl.searchParams.get("source")).toBe("middleware");
  });

  test("Signin page has email and password fields", async ({ page }) => {
    await page.goto("/signin?redirect=/app", {
      waitUntil: "domcontentloaded",
    });
    const email = page.locator('input[type="email"]');
    const password = page.locator('input[type="password"]');
    await expect(email).toBeVisible();
    await expect(password).toBeVisible();
  });
});

test.describe("Signup is consolidated into the join flow", () => {
  // The standalone /signup screen ("Claim the page" + its own password
  // strength meter) was retired: account creation now has a single home in
  // the paste-first /join flow (start=account). /signup forwards there,
  // preserving any post-auth ?redirect (e.g. invite acceptance). The
  // password-strength UI now lives in JoinAccountStep
  // (PasswordStrengthIndicator) and is covered with the join account step.
  test("/signup forwards into the /join account flow", async ({ page }) => {
    await page.goto("/signup");
    await expect(page).toHaveURL(/\/join\?.*start=account/, {
      timeout: 30_000,
    });
  });

  test("/signup preserves a safe post-auth redirect", async ({ page }) => {
    await page.goto("/signup?redirect=%2Fapp");
    await expect(page).toHaveURL(/\/join\?/, { timeout: 30_000 });
    expect(page.url()).toContain("start=account");
    expect(page.url()).toContain("redirect=%2Fapp");
  });
});

import { test, expect } from "@playwright/test";

test.describe("Auth guard — middleware redirects", () => {
  test("Project creation survives the compatibility and sign-in redirects", async ({
    page,
  }) => {
    await page.goto("/app/projects/new?from=profile", {
      waitUntil: "domcontentloaded",
    });
    const destination = new URL(page.url());
    expect(destination.pathname).toBe("/signin");
    expect(destination.searchParams.get("redirect")).toBe(
      "/app?from=profile&new=1",
    );
    await expect(
      page.getByRole("textbox", { name: "Email address" }),
    ).toBeVisible();
  });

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

  test("retired /edit/BUF-XXXX route returns the not-found page", async ({
    page,
  }) => {
    const response = await page.goto("/edit/BUF-XXXX", {
      waitUntil: "domcontentloaded",
    });
    expect(response?.status()).toBe(404);
    await expect(
      page.getByRole("heading", { name: "This one’s off the map." }),
    ).toBeVisible();
  });

  test("retired /pod route returns the not-found page", async ({ page }) => {
    const response = await page.goto("/pod", { waitUntil: "domcontentloaded" });
    expect(response?.status()).toBe(404);
    await expect(
      page.getByRole("heading", { name: "This one’s off the map." }),
    ).toBeVisible();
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
      page.getByRole("heading", { name: "Sign in with your email." }),
    ).toBeVisible();
    await expect(
      page.getByRole("textbox", { name: "Email address" }),
    ).toBeVisible();
    // The redirect param should be in the URL
    const signinUrl = new URL(page.url());
    expect(signinUrl.searchParams.get("redirect")).toBe("/app");
    expect(signinUrl.searchParams.get("source")).toBe("middleware");
  });

  test("Signin page leads with email and offers a password on request", async ({
    page,
  }) => {
    await page.goto("/signin?redirect=/app", {
      waitUntil: "domcontentloaded",
    });
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expect(page.locator('input[type="password"]')).toHaveCount(0);
    await page.getByRole("button", { name: "Use a password" }).click();
    await expect(page.locator('input[type="password"]')).toBeVisible();
  });
});

test.describe("Signup is consolidated into the join flow", () => {
  test("/signup drops an external escape from its return destination", async ({
    page,
  }) => {
    await page.goto("/signup?redirect=%2F%5Cexample.com", {
      waitUntil: "domcontentloaded",
    });
    await expect(page).toHaveURL(/\/join\?/, { timeout: 30_000 });
    expect(new URL(page.url()).searchParams.has("redirect")).toBe(false);
  });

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

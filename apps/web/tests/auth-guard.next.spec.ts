import { test, expect } from "@playwright/test";

test.describe("Auth guard — middleware redirects", () => {
  test("An old project screen lands on your page through sign-in, query intact", async ({
    page,
  }) => {
    await page.goto("/app/projects/new?from=profile", {
      waitUntil: "domcontentloaded",
    });
    const destination = new URL(page.url());
    expect(destination.pathname).toBe("/signin");
    expect(destination.searchParams.get("redirect")).toBe("/app?from=profile");
    await expect(
      page.getByRole("link", { name: "Continue with GitHub" }),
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
    // The door should be visible, carrying the destination to GitHub.
    await expect(
      page.getByRole("heading", { name: "Sign in or make your page." }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Continue with GitHub" }),
    ).toHaveAttribute("href", "/api/auth/github?redirect=%2Fapp");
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

test.describe("The old sign-up doors land on /builders", () => {
  // There is no separate sign-up (12/8): GitHub or an email link on /signin
  // makes the account. /beta, /join and /signup go to /builders for good,
  // dropping any return destination, except an Organization claim, which
  // signs in on /signin and gets an account without a Builder.
  for (const path of ["/signup", "/join", "/beta"]) {
    test(`${path} goes to /builders`, async ({ page }) => {
      await page.goto(`${path}?redirect=%2Fapp`, {
        waitUntil: "domcontentloaded",
      });
      await expect(page).toHaveURL(/\/builders$/);
    });
  }

  test("/signup drops an external escape from its return destination", async ({
    page,
  }) => {
    await page.goto("/signup?redirect=%2F%5Cexample.com", {
      waitUntil: "domcontentloaded",
    });
    await expect(page).toHaveURL(/\/builders$/);
  });

  test("/signup for an Organization claim signs in on /signin", async ({
    page,
  }) => {
    await page.goto("/signup?redirect=%2Forganizations%2Fexample%2Fclaim", {
      waitUntil: "domcontentloaded",
    });
    const url = new URL(page.url());
    expect(url.pathname).toBe("/signin");
    expect(url.searchParams.get("redirect")).toBe(
      "/organizations/example/claim",
    );
  });
});

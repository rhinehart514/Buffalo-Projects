import { expect, test } from "@playwright/test";

test.describe("Navigation", () => {
  test("brand links to home", async ({ page }) => {
    await page.goto("/how-it-works", { waitUntil: "domcontentloaded" });

    const brand = page.locator('header a[href="/"]').first();
    await expect(brand).toBeVisible();
    await expect(brand).toHaveAccessibleName(/buffalo projects/i);
  });

  test("nav links work for current public IA", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });

    await page.locator('header a[href="/how-it-works"]').click();
    await expect(page).toHaveURL(/\/how-it-works/);
    await expect(page.locator("h1")).toContainText(
      "Create profile. Add projects. Prove the work.",
    );

    await page.goto("/", { waitUntil: "domcontentloaded" });

    await page.locator('header a[href="/example"]').click();
    await expect(page).toHaveURL(/\/example/);
    await expect(page.locator("h1")).toContainText(
      "A profile should prove what was built.",
    );

    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(
      page.locator('header a[href="/cohorts"]').first(),
    ).toBeVisible();
    await expect(
      page.locator('header a[href="/opportunities"]').first(),
    ).toBeVisible();
  });
});

test.describe("Legacy Redirects", () => {
  test("removed dashboard route is not silently redirected", async ({
    request,
  }) => {
    const response = await request.get("/dashboard", { maxRedirects: 0 });
    expect(response.status()).toBe(404);
  });

  test("/curriculum redirects to /how-it-works", async ({ page }) => {
    await page.goto("/curriculum", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/how-it-works/);
  });

  test("/program redirects to /how-it-works", async ({ page }) => {
    await page.goto("/program", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/how-it-works/);
  });

  test("/builders redirects to /example", async ({ page }) => {
    await page.goto("/builders", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/example/);
  });

  test("/mentor redirects to /join", async ({ page }) => {
    await page.goto("/mentor", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/join/);
  });

  test("removed B2B stubs redirect to active public surfaces", async ({
    page,
  }) => {
    await page.goto("/employer", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/opportunities/);
    await expect(page.locator("h1")).toContainText(
      "Use your proof where it matters.",
    );

    await page.goto("/university", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/cohorts/);
    await expect(page.locator("h1")).toContainText("Five weeks");
  });

  test("/profile and /gallery end at sign in for anonymous visitors", async ({
    page,
  }) => {
    await page.goto("/profile", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/signin/);
    expect(new URL(page.url()).searchParams.get("redirect")).toBe("/app");

    await page.goto("/gallery", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/signin/);
    expect(new URL(page.url()).searchParams.get("redirect")).toBe("/app");
  });
});

test.describe("Protected Route Redirects", () => {
  test("/app redirects through auth guard", async ({ page }) => {
    await page.goto("/app", { waitUntil: "domcontentloaded" });

    await expect(page).toHaveURL(/\/signin/);
    expect(new URL(page.url()).searchParams.get("redirect")).toBe("/app");
  });

  test("/admin redirects to /signin with redirect param", async ({ page }) => {
    await page.goto("/admin", { waitUntil: "domcontentloaded" });

    await expect(page).toHaveURL(/\/signin/);
    expect(new URL(page.url()).searchParams.get("redirect")).toBe("/admin");
  });

  test("/edit redirects to /signin with redirect param", async ({ page }) => {
    await page.goto("/edit/something", { waitUntil: "domcontentloaded" });

    await expect(page).toHaveURL(/\/signin/);
    expect(new URL(page.url()).searchParams.get("redirect")).toBe(
      "/edit/something",
    );
  });
});

test.describe("Auth Pages", () => {
  test("/signin page has email + password fields", async ({ page }) => {
    await page.goto("/signin", { waitUntil: "domcontentloaded" });

    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.locator("#password")).toBeVisible();
    await expect(page.getByRole("button", { name: /sign in/i })).toBeVisible();
  });

  test("/signup page has email, password, and handle fields", async ({
    page,
  }) => {
    await page.goto("/signup", { waitUntil: "domcontentloaded" });

    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.locator("#password")).toBeVisible();
    await expect(page.getByLabel("Your handle")).toBeVisible();
  });
});

test.describe("Mobile Navigation", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("hamburger menu opens and closes", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });

    const menuButton = page.getByRole("button", { name: /menu/i });
    await expect(menuButton).toBeVisible();

    await menuButton.click();

    const mobileMenu = page.locator("#public-mobile-menu");
    await expect(mobileMenu).toBeVisible();
    await expect(
      mobileMenu.getByRole("link", { name: /how it works/i }),
    ).toBeVisible();
    await expect(
      mobileMenu.getByRole("link", { name: /example/i }),
    ).toBeVisible();
    await expect(
      mobileMenu.getByRole("link", { name: /opportunities/i }),
    ).toBeVisible();
  });

  test("escape closes mobile menu", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle" });

    const menuButton = page.getByRole("button", { name: /menu/i });
    await menuButton.click();

    const mobileMenu = page.locator("#public-mobile-menu");
    await expect(
      mobileMenu.getByRole("link", { name: /sign in/i }),
    ).toBeVisible();
    await page.keyboard.press("Escape");

    await expect(mobileMenu).toBeHidden();
    await expect(menuButton).toBeVisible();
  });
});

import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      "buffalo-projects:new-chapter-introduction:v1",
      "dismissed",
    );
  });
});

test.describe("Navigation", () => {
  test("brand links to home", async ({ page }) => {
    await page.goto("/developers", { waitUntil: "domcontentloaded" });

    const brand = page.locator('header a[href="/"]').first();
    await expect(brand).toBeVisible();
    await expect(brand).toHaveAccessibleName(/buffalo projects/i);
  });

  test("the Map owns one navigation system", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("radio", { name: "Events" })).toBeVisible();
    await expect(page.getByRole("radio", { name: "Jobs" })).toBeVisible();
    await expect(
      page.getByRole("button", {
        name: "Our first space",
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("navigation", { name: "Buffalo Projects public tools" }),
    ).toHaveCount(0);
  });
});

test.describe("Retired routes", () => {
  for (const path of [
    "/dashboard",
    "/curriculum",
    "/program",
    "/programs",
    "/mentor",
    "/targets",
    "/apply",
    "/profile",
    "/gallery",
    "/edit/something",
  ]) {
    test(`${path} is gone`, async ({ request }) => {
      const response = await request.get(path, { maxRedirects: 0 });
      expect(response.status()).toBe(404);
    });
  }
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
});

test.describe("Auth Pages", () => {
  test("/signin is the email door with LinkedIn and a password option", async ({
    page,
  }) => {
    await page.goto("/signin", { waitUntil: "domcontentloaded" });

    await expect(
      page.getByRole("textbox", { name: "Email address" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Send link" })).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Continue with LinkedIn" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Use a password" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Explore the map" }),
    ).toHaveAttribute("href", "/");

    // Creating an account is the same door: no separate link, no password yet.
    await expect(
      page.getByRole("link", { name: "Create account" }),
    ).toHaveCount(0);
    await expect(page.locator("#password")).toHaveCount(0);
    await page.getByRole("button", { name: "Use a password" }).click();
    await expect(page.locator("#password")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Sign in", exact: true }),
    ).toBeVisible();
  });

  test("/signup lands on the same email door", async ({ page }) => {
    await page.goto("/signup", { waitUntil: "domcontentloaded" });

    await expect(page).toHaveURL(/\/join\?start=account$/);

    await expect(
      page.getByRole("heading", { name: "Start with your email." }),
    ).toBeVisible({ timeout: 15_000 });
    await expect(
      page.getByRole("textbox", { name: "Email address" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Send link" })).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Have a password? Sign in" }),
    ).toHaveAttribute("href", "/signin");
    // No password or handle is asked for up front.
    await expect(page.locator("#join-password")).toHaveCount(0);
    await expect(
      page.getByRole("textbox", { name: "Your handle" }),
    ).toHaveCount(0);
  });
});

test.describe("Mobile Navigation", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("keeps the brand, public utilities, and Spaces action reachable", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });

    await expect(
      page.getByRole("link", { name: "Buffalo Projects map home" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", {
        name: "Our first space",
        exact: true,
      }),
    ).toBeVisible();
    await expect(page.getByRole("radio", { name: "Events" })).toBeVisible();
    await expect(page.getByRole("radio", { name: "Jobs" })).toBeVisible();
    await expect(page.getByRole("button", { name: /menu/i })).toHaveCount(0);
  });

  test("Our first space opens its model and routes to cohorts", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });

    await expect(
      page.locator('[data-bp-map-shell][data-hydrated="true"]'),
    ).toBeVisible();

    await page
      .getByRole("button", {
        name: "Our first space",
        exact: true,
      })
      .click();
    await expect(
      page.getByRole("dialog", { name: "469 Franklin", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Register your space" }),
    ).toHaveAttribute("href", "/spaces/register");
    await page.getByRole("button", { name: "Explore the cohorts" }).click();
    await expect(page).toHaveURL(/cohorts=1/);
    await expect(
      page.getByRole("heading", { name: /Introducing.*Cohorts/s }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Back to map" }).click();
    await expect(page).not.toHaveURL(/cohorts=/);
  });
});

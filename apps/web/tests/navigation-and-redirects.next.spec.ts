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

    // The sidebar carries the brand on a wide screen.
    const brand = page
      .locator("[data-public-sidebar]")
      .getByRole("link", { name: "Buffalo Projects home" });
    await expect(brand).toBeVisible();
    await expect(brand).toHaveAttribute("href", "/");
  });

  test("the Map wears the one site bar every public page wears", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("radio", { name: "Events" })).toBeVisible();
    await expect(page.getByRole("radio", { name: "Jobs" })).toBeVisible();
    const bar = page.locator("header[data-public-shell-nav]");
    await expect(bar).toHaveCount(1);
    await expect(
      bar.getByRole("link", { name: "Buffalo Projects home" }),
    ).toBeVisible();
    await expect(
      bar.getByRole("combobox", { name: "Search the Buffalo map" }),
    ).toBeVisible();
    // The weekly night is not promoted in the bar.
    await expect(
      page.getByRole("button", { name: "Our first space" }),
    ).toHaveCount(0);
  });

  test("a reading page offers the same places, and Search opens on the whole site", async ({
    page,
  }) => {
    await page.goto("/developers", { waitUntil: "domcontentloaded" });
    const sidebar = page.locator("[data-public-sidebar]");
    await expect(
      sidebar.getByRole("link", { name: "Buffalo Projects home" }),
    ).toBeVisible();
    for (const place of ["Jobs", "Events", "Organizations", "Reports"]) {
      await expect(sidebar.getByRole("link", { name: place })).toBeVisible();
    }
    await sidebar.getByRole("button", { name: "Search Buffalo" }).click();
    await expect(
      page.getByRole("combobox", {
        name: "Search pages, jobs, events and organizations",
      }),
    ).toBeFocused();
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
  test("/signin is the GitHub door with email, LinkedIn and a password option", async ({
    page,
  }) => {
    await page.goto("/signin", { waitUntil: "domcontentloaded" });

    await expect(
      page.getByRole("link", { name: "Continue with GitHub" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Continue with email" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Continue with LinkedIn" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Use a password" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Buffalo Projects home" }),
    ).toHaveAttribute("href", "/");

    // Creating an account is the same door: no separate link, no password yet.
    await expect(
      page.getByRole("link", { name: "Create account" }),
    ).toHaveCount(0);
    await expect(page.locator("#password")).toHaveCount(0);
    await page.getByRole("button", { name: "Use a password" }).click();
    await expect(page.locator("#password")).toBeVisible();
    await expect(page.locator('input[type="email"]')).toHaveCount(1);
    await expect(
      page.getByRole("button", { name: "Sign in", exact: true }),
    ).toBeVisible();
  });

  test("/signup lands on /projects, which asks for nothing up front", async ({
    page,
  }) => {
    await page.goto("/signup", { waitUntil: "domcontentloaded" });

    await expect(page).toHaveURL(/\/projects$/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    // No password or handle is asked for up front.
    await expect(page.locator('input[type="password"]')).toHaveCount(0);
    await expect(
      page.getByRole("textbox", { name: "Your handle" }),
    ).toHaveCount(0);
  });
});

test.describe("Mobile Navigation", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("keeps the brand, places, search and Saved reachable", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });

    await expect(
      page.getByRole("link", { name: "Buffalo Projects home" }),
    ).toBeVisible();
    const bar = page.locator("header[data-public-shell-nav]");
    for (const place of ["Jobs", "Events", "Organizations", "Reports"]) {
      await expect(bar.getByRole("link", { name: place })).toBeVisible();
    }
    await expect(page.getByRole("radio", { name: "Events" })).toBeVisible();
    await expect(page.getByRole("radio", { name: "Jobs" })).toBeVisible();
    await expect(page.getByRole("button", { name: /menu/i })).toHaveCount(0);
  });

  test("Organizations stays one link from the Map", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(
      page.locator('[data-bp-map-shell][data-hydrated="true"]'),
    ).toBeVisible();
    await expect(
      page.locator('a[href="/organizations"]').first(),
    ).toBeAttached();
  });
});

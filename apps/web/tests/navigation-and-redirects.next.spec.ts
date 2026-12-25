import { expect, test } from "@playwright/test";

import { openMap } from "./support/openMap";

const PLACES = ["Jobs", "Events", "Organizations", "Funding"];

test.describe("Navigation", () => {
  for (const path of ["/", "/map", "/developers"]) {
    test(`${path} wears the one sidebar`, async ({ page }) => {
      await page.goto(path, { waitUntil: "domcontentloaded" });
      const sidebar = page.locator("[data-public-sidebar]");
      await expect(
        sidebar.getByRole("link", { name: "Buffalo Projects home" }),
      ).toHaveAttribute("href", "/");
      for (const place of PLACES) {
        await expect(sidebar.getByRole("link", { name: place })).toBeVisible();
      }
      // The phone's bars stay off a wide screen.
      await expect(page.locator("[data-public-bar]")).toBeHidden();
      await expect(page.locator("[data-phone-bar]")).toBeHidden();
    });
  }

  test("Search opens on the whole site where the page has no search of its own", async ({
    page,
  }) => {
    await page.goto("/signin", { waitUntil: "domcontentloaded" });
    // The button does nothing until the page has hydrated.
    await expect(async () => {
      await page
        .locator("[data-public-sidebar]")
        .getByRole("button", { name: "Search Buffalo" })
        .click({ timeout: 2_000 });
      await expect(
        page.getByRole("dialog", { name: "Go to" }).getByRole("combobox"),
      ).toBeFocused({ timeout: 2_000 });
    }).toPass({ timeout: 20_000 });
  });

  test("the Map keeps its own search and lenses", async ({ page }) => {
    await openMap(page);
    await expect(page.getByRole("radio", { name: "Events" })).toBeVisible();
    await expect(page.getByRole("radio", { name: "Jobs" })).toBeVisible();
    await expect(
      page.getByRole("searchbox", { name: "Search the map of Buffalo" }),
    ).toBeVisible();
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

    // Creating an account is the same door: no separate link, no password yet.
    await expect(
      page.getByRole("link", { name: "Create account" }),
    ).toHaveCount(0);
    await expect(page.locator("#password")).toHaveCount(0);
    await page.getByRole("button", { name: "Use a password" }).click();
    await expect(page.locator("#password")).toBeVisible();
    await expect(page.locator('input[type="email"]')).toHaveCount(1);
    await expect(
      page
        .locator("#main-content")
        .getByRole("button", { name: "Sign in", exact: true }),
    ).toBeVisible();
  });
});

test.describe("Mobile Navigation", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("keeps the brand, search and every place reachable", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(page.locator("[data-public-sidebar]")).toBeHidden();

    const bar = page.locator("[data-public-bar]");
    await expect(
      bar.getByRole("link", { name: "Buffalo Projects home" }),
    ).toBeVisible();
    await expect(
      bar.getByRole("button", { name: "Search Buffalo" }),
    ).toBeVisible();
    const tabs = page.getByRole("navigation", { name: "Places" });
    for (const place of ["Start", ...PLACES]) {
      await expect(
        tabs.getByRole("link", { name: place, exact: true }),
      ).toBeVisible();
    }

    await bar.getByRole("button", { name: "Menu" }).click();
    const menu = page.getByRole("dialog", { name: "Menu" });
    for (const place of ["Start a project", "Saved", ...PLACES]) {
      await expect(menu.getByRole("link", { name: place })).toBeVisible();
    }
  });
});

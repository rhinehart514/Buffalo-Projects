import { expect, test, type Page } from "@playwright/test";

import { openMap } from "./support/openMap";

const PLACES = ["Jobs", "Events", "Organizations", "Funding"];

/** The rocket in the box at the foot lists every place there is to go. */
async function opensEverywhere(page: Page) {
  const menu = page.getByRole("dialog", { name: "Go to" });
  // The button does nothing until the page has hydrated.
  await expect(async () => {
    await page
      .locator("[data-ask-bar]")
      .getByRole("button", { name: "Everything here" })
      .click({ timeout: 2_000 });
    await expect(menu.getByRole("combobox")).toBeFocused({ timeout: 2_000 });
  }).toPass({ timeout: 20_000 });
  for (const place of PLACES) {
    await expect(
      menu.getByRole("option", { name: new RegExp(`^${place}`, "u") }).first(),
    ).toBeVisible();
  }
}

test.describe("Navigation", () => {
  for (const path of ["/", "/jobs", "/developers"]) {
    test(`${path} wears the one bar, and no menu of places`, async ({
      page,
    }) => {
      await page.goto(path, { waitUntil: "domcontentloaded" });
      const bar = page.locator("[data-public-bar]");
      await expect(
        bar.getByRole("link", { name: "Buffalo Projects home" }),
      ).toHaveAttribute("href", "/");
      await expect(bar.getByRole("button", { name: "Sign in" })).toBeVisible();
      for (const place of PLACES) {
        await expect(bar.getByRole("link", { name: place })).toHaveCount(0);
      }
    });
  }

  test("the box at the foot opens every place", async ({ page }) => {
    await page.goto("/signin", { waitUntil: "domcontentloaded" });
    await opensEverywhere(page);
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

  test("keeps the brand, the box and every place reachable", async ({
    page,
  }) => {
    await page.goto("/jobs", { waitUntil: "domcontentloaded" });
    await expect(
      page
        .locator("[data-public-bar]")
        .getByRole("link", { name: "Buffalo Projects home" }),
    ).toBeVisible();
    await expect(
      page.locator("[data-ask-bar]").getByRole("searchbox"),
    ).toBeVisible();
    await opensEverywhere(page);
  });
});

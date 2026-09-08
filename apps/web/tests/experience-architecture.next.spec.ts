import { expect, test } from "@playwright/test";

test.describe("Buffalo Projects experience architecture", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem(
        "buffalo-projects:new-chapter-introduction:v1",
        "dismissed",
      );
    });
  });
  test("connects discovery and Spaces while keeping the working-room interest path accessible", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });

    await expect(
      page.getByRole("heading", { name: "Map results" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Ask the Buffalo map" }),
    ).toHaveCount(0);
    await page.getByRole("button", { name: "Spaces", exact: true }).click();
    await page.getByRole("link", { name: "All Spaces", exact: true }).click();
    await expect(page).toHaveURL(/\/spaces$/, { timeout: 15_000 });
    await page.goto("/open-cohort", { waitUntil: "domcontentloaded" });
    await expect(
      page.getByRole("heading", {
        name: "Bring something you want to move forward.",
      }),
    ).toBeVisible({ timeout: 15_000 });
    await expect(
      page.getByRole("link", { name: "Explore the Buffalo map" }),
    ).toHaveAttribute("href", "/");

    await page.goto("/about", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/about$/, { timeout: 15_000 });
    await expect(
      page.getByRole("heading", {
        name: "People should be able to build more in Buffalo.",
      }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "Find Jobs" })).toHaveAttribute(
      "href",
      "/jobs",
    );
    await expect(
      page.getByRole("link", { name: "Meet 469 Franklin" }),
    ).toHaveAttribute("href", "/spaces/469-franklin");
  });

  test("replays the new chapter and closes destination menus without losing discovery", async ({
    page,
  }) => {
    await page.goto("/?q=designer", { waitUntil: "domcontentloaded" });
    await expect(page.locator('[data-hydrated="true"]')).toBeVisible();

    const search = page.getByRole("searchbox", {
      name: "Search the Buffalo map",
    });
    const introduction = page.getByRole("region", {
      name: "A new chapter for Buffalo Projects.",
    });
    await expect(introduction).toHaveCount(0);
    await page.getByRole("button", { name: "What’s new" }).click();
    await expect(introduction).toBeVisible();
    await expect(
      introduction.getByRole("link", { name: "Meet the Space" }),
    ).toHaveAttribute("href", "/spaces/469-franklin");
    await introduction.getByRole("button", { name: "Next" }).click();
    await expect(
      introduction.getByRole("heading", { name: "Your organization." }),
    ).toBeFocused();
    await expect(
      introduction.getByRole("link", { name: "Explore organizations" }),
    ).toHaveAttribute("href", "/organizations");
    await introduction.getByRole("button", { name: "Next" }).click();
    await expect(
      introduction.getByRole("link", { name: "Open your work" }),
    ).toHaveAttribute("href", "/app");
    await expect(
      introduction.getByRole("button", { name: "Done" }),
    ).toBeVisible();
    await introduction.getByRole("button", { name: "Show Spaces" }).click();
    await expect(
      introduction.getByRole("link", { name: "Meet the Space" }),
    ).toBeVisible();
    await introduction
      .getByRole("button", { name: "Dismiss introduction" })
      .click();
    await expect(introduction).toHaveCount(0);
    await expect(search).toBeFocused();
    await expect(search).toHaveValue("designer");

    const spaces = page.getByRole("button", { name: "Spaces", exact: true });
    await spaces.focus();
    await page.keyboard.press("Enter");
    await expect(spaces).toHaveAttribute("aria-expanded", "true");
    await expect(
      page.getByRole("link", { name: "All Spaces", exact: true }),
    ).toHaveAttribute("href", "/spaces");
    await page.keyboard.press("Escape");
    await expect(spaces).toHaveAttribute("aria-expanded", "false");
    await expect(spaces).toBeFocused();
    await expect(search).toHaveValue("designer");
    await expect(page).toHaveURL(/q=designer/);
  });

  for (const entry of [
    { path: "/jobs", heading: "Map results", activeLayer: "Jobs" },
    { path: "/events", heading: "Map results", activeLayer: "Events" },
  ]) {
    test(`${entry.path} remains a distinct Map entrance`, async ({ page }) => {
      await page.goto(entry.path, { waitUntil: "domcontentloaded" });

      await expect(
        page.getByRole("heading", { name: entry.heading }),
      ).toBeVisible();
      await expect(
        page.getByRole("radio", { name: entry.activeLayer }),
      ).toBeVisible();
      await expect(
        page.getByRole("navigation", {
          name: "Buffalo Projects public tools",
        }),
      ).toHaveCount(0);
      await expect(
        page.getByRole("button", { name: "Ask the Buffalo map" }),
      ).toHaveCount(0);
    });
  }
});

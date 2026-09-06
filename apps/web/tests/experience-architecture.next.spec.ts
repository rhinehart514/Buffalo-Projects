import { expect, test } from "@playwright/test";

test.describe("Buffalo Projects experience architecture", () => {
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
    await page
      .getByRole("link", {
        name: "Explore Spaces in Buffalo",
      })
      .click();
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
    await expect(
      page.getByRole("link", { name: "Explore the map" }),
    ).toHaveAttribute("href", "/");
    await expect(
      page.getByRole("link", { name: "See the planned working room" }),
    ).toHaveAttribute("href", "/open-cohort");
  });

  test("opens and dismisses the Explore layer", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(page.locator('[data-hydrated="true"]')).toBeVisible();

    const exploreTrigger = page.getByRole("button", {
      name: "Explore Buffalo Projects",
    });
    await exploreTrigger.click();
    await expect(exploreTrigger).toHaveAttribute("aria-expanded", "true");

    const exploreNavigation = page.getByRole("navigation", {
      name: "Explore Buffalo Projects",
    });
    await expect(exploreNavigation).toBeVisible();
    await expect(page.getByRole("dialog")).not.toHaveAttribute(
      "data-starting-style",
      "",
    );
    await expect(
      exploreNavigation.getByRole("link", {
        name: "How Jobs and Events are sourced",
      }),
    ).toHaveAttribute("href", "/methodology/jobs-and-events");
    await expect(
      exploreNavigation.getByRole("link", { name: /^Spaces/ }),
    ).toHaveAttribute("href", "/spaces");
    await expect(
      exploreNavigation.getByRole("link", { name: /^About Buffalo Projects/ }),
    ).toHaveAttribute("href", "/about");

    await page.keyboard.press("Escape");
    await expect(exploreTrigger).toHaveAttribute("aria-expanded", "false");
    await expect(exploreTrigger).toBeFocused();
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

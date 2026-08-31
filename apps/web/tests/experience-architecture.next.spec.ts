import { expect, test } from "@playwright/test";

test.describe("Buffalo Projects experience architecture", () => {
  test("connects Map, Incubator, and Story and Trust without creating separate products", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });

    await expect(
      page.getByRole("heading", { name: "Buffalo right now" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Ask the Buffalo map" }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("link", { name: "Source methodology" }).first(),
    ).toHaveAttribute("href", "/methodology/jobs-and-events");

    await page
      .getByRole("link", {
        name: "Bring real work to the free working room",
      })
      .click();
    await expect(page).toHaveURL(/\/open-cohort$/, { timeout: 15_000 });
    await expect(
      page.getByRole("heading", {
        name: "A free working room in Buffalo.",
      }),
    ).toBeVisible({ timeout: 15_000 });
    await expect(
      page.getByRole("link", { name: "Explore the Buffalo map" }),
    ).toHaveAttribute("href", "/");

    await page
      .getByRole("navigation", { name: "Main navigation" })
      .getByRole("link", { name: "About", exact: true })
      .click();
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

  for (const entry of [
    { path: "/jobs", heading: "Buffalo is hiring", activeLayer: "Jobs" },
    { path: "/events", heading: "What’s happening", activeLayer: "Events" },
  ]) {
    test(`${entry.path} remains a distinct Map entrance`, async ({ page }) => {
      await page.goto(entry.path, { waitUntil: "domcontentloaded" });

      await expect(
        page.getByRole("heading", { name: entry.heading }),
      ).toBeVisible();
      await expect(
        page
          .locator('button[aria-pressed="true"]:visible')
          .filter({ hasText: entry.activeLayer })
          .first(),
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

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
  test("connects discovery to Tuesday nights while keeping the interest path accessible", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });

    await expect(
      page.getByRole("heading", { name: "Explore Buffalo" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Ask the Buffalo map" }),
    ).toHaveCount(0);
    // Tuesday nights are a lens of the Map, not a promotion in the bar.
    await expect(
      page.getByRole("radio", { name: "Tuesday nights" }),
    ).toBeVisible();
    await page.goto("/tuesdays", { waitUntil: "domcontentloaded" });
    await expect(
      page.getByRole("heading", {
        name: "Find your people.",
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
      page.getByRole("link", { name: "About Tuesday nights" }),
    ).toHaveAttribute("href", "/tuesdays");
  });

  test("the account menu opens and closes without losing discovery", async ({
    page,
  }) => {
    await page.goto("/?q=designer", { waitUntil: "domcontentloaded" });
    await expect(page.locator('[data-hydrated="true"]')).toBeVisible();
    // The streamed server copy of the shell lingers a moment after hydration.
    await expect(page.locator("#map-layer-controls")).toHaveCount(1);

    const search = page.getByRole("combobox", {
      name: "Search the Buffalo map",
    });
    await expect(search).toHaveValue("designer");
    const account = page.getByRole("button", { name: "Your account" });
    await account.focus();
    await page.keyboard.press("Enter");
    await expect(account).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Escape");
    await expect(account).toHaveAttribute("aria-expanded", "false");
    await expect(search).toHaveValue("designer");
    await expect(page).toHaveURL(/q=designer/);
  });

  for (const entry of [
    { path: "/jobs", heading: "Jobs in Buffalo", activeLayer: "Jobs" },
    { path: "/events", heading: "Events in Buffalo", activeLayer: "Events" },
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
        page.getByRole("button", { name: "Ask the Buffalo map" }),
      ).toHaveCount(0);
    });
  }
});

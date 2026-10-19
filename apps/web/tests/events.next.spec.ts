import { expect, test } from "@playwright/test";

test.describe("Public Pages — Events", () => {
  test("events uses the same public map with the Events layer selected", async ({
    page,
  }) => {
    await page.goto("/events", { waitUntil: "domcontentloaded" });
    await expect(
      page.locator('[data-bp-map-shell][data-hydrated="true"]'),
    ).toBeVisible();

    await expect(
      page.getByRole("navigation", { name: "Public utilities" }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("radio", { name: "Events" }).first(),
    ).toHaveAttribute("aria-checked", "true");
    await expect(
      page.getByRole("radio", { name: "Jobs" }).first(),
    ).toHaveAttribute("aria-checked", "false");
    await expect(page.getByText(/\d+ events/).first()).toBeVisible();
    await expect(
      page
        .locator(".maplibregl-canvas")
        .or(page.getByText("The map could not load.")),
    ).toBeVisible();

    const result = page
      // Rows with a detail page render as links for crawlers; a click still
      // opens the inspector on the Map.
      .locator('#map-results [data-map-item-id^="event:"]')
      .first();
    await expect(result).toBeVisible();
    await result.click();
    await expect(
      page.getByRole("link", { name: "Continue to host" }),
    ).toBeVisible();

    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload({ waitUntil: "domcontentloaded" });
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    await expect(page.locator("[data-bp-map-inspector]")).toBeVisible();
  });
});

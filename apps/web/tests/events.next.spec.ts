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
      page
        .locator('button[aria-pressed="true"]:visible')
        .filter({ hasText: "Events" })
        .first(),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(
      page
        .locator('button[aria-pressed="false"]:visible')
        .filter({ hasText: "Work" })
        .first(),
    ).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByText(/\d+ events/)).toBeVisible();
    await expect(
      page
        .locator(".maplibregl-canvas")
        .or(page.getByText("The map could not load.")),
    ).toBeVisible();

    const result = page
      .locator('#map-results button[data-map-item-id^="event:"]')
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

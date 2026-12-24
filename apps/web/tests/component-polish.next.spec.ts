import { expect, test } from "@playwright/test";

import { openMap } from "./support/openMap";

for (const width of [390, 1440]) {
  test(`Map controls and inspector remain usable at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await openMap(page, "/map?layers=job");

    const lens = page
      .locator("#map-layer-controls")
      .getByRole("radiogroup", { name: "Visible map results" });
    await lens.getByRole("radio", { name: "Jobs" }).focus();
    await expect(lens.getByRole("radio", { name: "Jobs" })).toBeFocused();
    // The control drops a key pressed within a tenth of a second of the last
    // change, faster than a person presses, so try again until it lands.
    const pressUntil = async (key: string, checked: string) =>
      expect(async () => {
        await page.keyboard.press(key);
        await expect(lens.getByRole("radio", { name: checked })).toBeChecked({
          timeout: 1_000,
        });
      }).toPass({ timeout: 8_000 });
    await pressUntil("ArrowRight", "Events");
    await expect(page).toHaveURL(/layers=event/);
    await pressUntil("ArrowLeft", "Jobs");
    await pressUntil("ArrowRight", "Events");

    const result = page
      .locator('#map-results [data-map-item-id^="event:"]')
      .first();
    await result.click();
    const inspector = page.locator('[data-inspector-state="ready"]');
    await expect(inspector).toBeVisible();
    await expect(
      inspector.getByRole("link", { name: "Continue to host" }),
    ).toBeVisible();

    // A pointer click proves the navigation does not cover the close control.
    await inspector
      .getByRole("button", { name: "Close details", exact: true })
      .click();
    await expect(page.locator("[data-bp-map-inspector]")).toHaveCount(0);
    await expect(result).toBeFocused();

    await result.press("Enter");
    await expect(inspector).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator("[data-bp-map-inspector]")).toHaveCount(0);
    await expect(result).toBeFocused();
    // No sideways scroll. A classic scrollbar (Linux CI) narrows the page
    // below the viewport, so compare with the page's own width.
    const { scrollWidth, clientWidth } = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
  });
}

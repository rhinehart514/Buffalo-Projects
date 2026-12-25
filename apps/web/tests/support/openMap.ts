import { expect, type Page } from "@playwright/test";

/**
 * Open the Map and wait until it answers. The streamed server copy of the
 * shell lingers a moment after hydration, and a key or click that lands on it
 * is lost, so this waits for the copy to go too.
 */
export async function openMap(page: Page, path = "/map"): Promise<void> {
  await page.goto(path, { waitUntil: "domcontentloaded" });
  await expect(
    page.locator('[data-bp-map-shell][data-hydrated="true"]'),
  ).toHaveCount(1, { timeout: 15_000 });
  await expect(page.locator("[data-bp-map-shell]")).toHaveCount(1);
}

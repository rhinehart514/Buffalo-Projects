import { expect, test } from "@playwright/test";

for (const width of [390, 1440]) {
  test(`Map controls and inspector remain usable at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/jobs", { waitUntil: "domcontentloaded" });
    await expect(page.locator('[data-hydrated="true"]')).toBeVisible();
    // The streamed server copy of the shell lingers a moment after hydration;
    // keys pressed before it leaves can land on the copy that is going away.
    await expect(page.locator("#map-layer-controls")).toHaveCount(1);

    const lens = page
      .locator("#map-layer-controls")
      .getByRole("radiogroup", { name: "Visible map results" });
    // /events is the week, so the map's keyboard runs from /jobs: every key
    // here changes the layer and the address.
    await lens.getByRole("radio", { name: "Jobs" }).focus();
    await expect(lens.getByRole("radio", { name: "Jobs" })).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(lens.getByRole("radio", { name: "Events" })).toBeChecked();
    await expect(page).toHaveURL(/layers=event/);
    await page.keyboard.press("ArrowLeft");
    await expect(lens.getByRole("radio", { name: "Jobs" })).toBeChecked();
    await page.keyboard.press("ArrowRight");
    await expect(lens.getByRole("radio", { name: "Events" })).toBeChecked();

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

test("Saved events explain their empty state and recover without a search", async ({
  page,
}) => {
  await page.goto("/?layers=event", { waitUntil: "domcontentloaded" });
  await expect(page.locator('[data-hydrated="true"]')).toBeVisible();
  const saved = page.getByRole("button", { name: "Saved, 0 items" });
  await saved.click();
  await expect(page.getByText("No saved events in this view.")).toBeVisible();
  await expect(
    page.getByText("Turn off Saved to return to every published result."),
  ).toBeVisible();
  await saved.click();
  await expect(
    page.locator('#map-results [data-map-item-id^="event:"]').first(),
  ).toBeVisible();
});

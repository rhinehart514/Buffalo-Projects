import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

/**
 * Opens the first current event in the results. `withMedia` picks the first
 * one whose listing carries an image, since which events have flyers is data.
 */
async function openFirstCurrentEvent(
  page: Page,
  { withMedia = false }: { withMedia?: boolean } = {},
): Promise<{
  eventId: string;
  title: string;
  inspector: Locator;
}> {
  await page.goto("/events", { waitUntil: "networkidle" });
  await expect(
    page.locator('[data-bp-map-shell][data-hydrated="true"]'),
  ).toBeVisible();

  const result = page
    .locator(
      withMedia
        ? 'button[data-map-item-id^="event:"]:has(img), li:has(img) [data-map-item-id^="event:"]'
        : '[data-map-item-id^="event:"]',
    )
    .first();
  await expect(result).toBeVisible();
  const eventId = await result.getAttribute("data-map-item-id");
  const heading = result.locator("strong").first();
  const title = (
    (await heading.count()) > 0
      ? await heading.innerText()
      : await result.innerText()
  ).trim();
  expect(eventId).toMatch(/^event:[a-z0-9-]+$/);
  expect(title.length).toBeGreaterThan(0);

  await result.click();
  const inspector = page.getByRole("complementary", {
    name: `${title} details`,
  });
  await expect(inspector).toBeVisible();
  await expect(inspector.locator('a[href^="/events/"]').first()).toBeVisible({
    timeout: 20_000,
  });
  return { eventId: eventId!, title, inspector };
}

test("the root map renders its geographic canvas without an account", async ({
  page,
}) => {
  const browserErrors: string[] = [];
  const vectorTile = page
    .waitForResponse(
      (response) =>
        response.url().startsWith("https://tiles.openfreemap.org/planet/") &&
        response.url().endsWith(".pbf") &&
        response.ok(),
      { timeout: 15_000 },
    )
    .catch(() => null);
  page.on("pageerror", (error) => browserErrors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") browserErrors.push(message.text());
  });

  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(
    page.locator('[data-bp-map-shell][data-hydrated="true"]'),
  ).toBeVisible();

  await expect(
    page.getByRole("button", { name: "Ask the Buffalo map" }),
  ).toHaveCount(0);
  await expect(
    page.getByText(/^[\d,]+ jobs · [\d,]+ events · [\d,]+ cohorts$/).first(),
  ).toBeVisible();
  const mapCanvas = page.locator(".maplibregl-canvas");
  await expect(mapCanvas).toBeVisible();
  expect(
    await vectorTile,
    "the rendered map should request a vector tile",
  ).not.toBeNull();
  await expect
    .poll(() => page.locator(".maplibregl-marker[data-map-item-id]").count())
    .toBeGreaterThan(5);
  expect(
    await page.locator(".maplibregl-marker[data-map-item-id]").count(),
    "only verified exact locations and the planned 469 place should become logo markers",
  ).toBeLessThan(60);

  await expect(
    page.getByRole("searchbox", { name: "Search the Buffalo map" }),
  ).toBeVisible();
  expect(
    browserErrors.filter((message) => /worker|module script/i.test(message)),
  ).toEqual([]);
});

test("the root map keeps its results usable when WebGL is unavailable", async ({
  page,
}) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = function getContext(
      _contextId: string,
    ) {
      return null;
    } as typeof HTMLCanvasElement.prototype.getContext;
  });

  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.getByText("The map could not load.")).toBeVisible();
  await expect(
    page.getByText(/^[\d,]+ jobs · [\d,]+ events · [\d,]+ cohorts$/).first(),
  ).toBeVisible();
  await expect(
    page
      .getByRole("region", { name: "Local results" })
      .getByRole("button")
      .first(),
  ).toBeVisible();
});

test("HTML markers stay pinned to MapLibre coordinates while dragging", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/", { waitUntil: "domcontentloaded" });

  const mapCanvas = page.locator(".maplibregl-canvas");
  await expect(mapCanvas).toBeVisible();

  const markers = page.locator(".maplibregl-marker");
  await expect.poll(() => markers.count()).toBeGreaterThan(5);
  await expect(markers.first()).toHaveCSS("position", "absolute");

  const maxMarkerLayoutDrift = () =>
    markers.evaluateAll((elements) =>
      Math.max(
        ...elements.map((element) => {
          const rect = element.getBoundingClientRect();
          const origin =
            element instanceof HTMLElement
              ? element.offsetParent?.getBoundingClientRect()
              : undefined;
          const matrix = new DOMMatrixReadOnly(
            getComputedStyle(element).transform,
          );
          return Math.max(
            Math.abs(rect.x - (origin?.x ?? 0) - matrix.m41),
            Math.abs(rect.y - (origin?.y ?? 0) - matrix.m42),
          );
        }),
      ),
    );

  expect(await maxMarkerLayoutDrift()).toBeLessThan(2);

  const canvasBox = await mapCanvas.boundingBox();
  expect(canvasBox).not.toBeNull();
  const startX = canvasBox!.x + canvasBox!.width * 0.52;
  const startY = canvasBox!.y + canvasBox!.height * 0.45;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + 70, startY + 45, { steps: 8 });
  await page.mouse.up();

  await expect.poll(maxMarkerLayoutDrift).toBeLessThan(2);
});

test("the event inspector keeps source truth quiet and the host action clear", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const { eventId, title, inspector } = await openFirstCurrentEvent(page);
  await expect(inspector.getByRole("heading", { name: title })).toBeVisible();
  await expect(
    inspector.getByText("External event", { exact: true }),
  ).toBeVisible();
  await expect(
    inspector.getByRole("link", {
      name: `View verified details for ${title}`,
    }),
  ).toHaveAttribute("href", new RegExp(`/events/${eventId.slice(6)}$`));
  await expect(
    inspector.getByRole("link", { name: "Continue to host" }),
  ).toHaveAttribute("target", "_blank");

  await page.waitForTimeout(750);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(inspector).toBeVisible();
  const save = inspector.getByRole("button", { name: "Save for later" });
  await save.scrollIntoViewIfNeeded();
  await save.click();
  await expect
    .poll(() =>
      page.evaluate(() =>
        window.localStorage.getItem("buffalo-projects:public-map:saved:v1"),
      ),
    )
    .toContain(eventId);
  await expect(
    inspector.getByRole("button", { name: "Saved for later" }),
  ).toBeVisible();
});

test("current event inspector media stays paint-contained over a full map", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1105, height: 679 });
  const { title, inspector } = await openFirstCurrentEvent(page, {
    withMedia: true,
  });
  const media = inspector.locator("[data-bp-inspector-media]");
  const mapStage = page.locator("[data-bp-map-stage]");
  const mapTools = page.getByRole("button", {
    name: "Our first space",
  });
  await expect(inspector).toBeVisible();
  await expect(media).toBeVisible();
  await expect(mapStage).toBeVisible();
  await expect(mapTools).toBeVisible();
  await expect(page.locator(".maplibregl-canvas")).toBeVisible();

  const mapStageBox = await mapStage.boundingBox();
  expect(mapStageBox).not.toBeNull();
  expect(mapStageBox!.width).toBeGreaterThan(1105 * 0.45);
  expect(mapStageBox!.width).toBeLessThanOrEqual(1105);
  expect(mapStageBox!.height).toBeGreaterThan(679 * 0.6);

  const mapToolsBox = await mapTools.boundingBox();
  expect(mapToolsBox).not.toBeNull();
  expect(mapToolsBox!.x).toBeGreaterThanOrEqual(0);
  expect(mapToolsBox!.x + mapToolsBox!.width).toBeLessThanOrEqual(1105);
  expect(mapToolsBox!.y).toBeGreaterThanOrEqual(0);
  expect(mapToolsBox!.y + mapToolsBox!.height).toBeLessThanOrEqual(679);

  const inspectorBox = await inspector.boundingBox();
  const mediaBox = await media.boundingBox();
  expect(inspectorBox).not.toBeNull();
  expect(mediaBox).not.toBeNull();
  expect(inspectorBox!.x).toBeGreaterThanOrEqual(0);
  expect(inspectorBox!.y).toBeGreaterThanOrEqual(0);
  expect(inspectorBox!.x + inspectorBox!.width).toBeLessThanOrEqual(1105);
  expect(inspectorBox!.y + inspectorBox!.height).toBeLessThanOrEqual(679);
  expect(mediaBox!.x).toBeGreaterThanOrEqual(inspectorBox!.x);
  expect(mediaBox!.x + mediaBox!.width).toBeLessThanOrEqual(
    inspectorBox!.x + inspectorBox!.width,
  );
  expect(mediaBox!.y).toBeGreaterThanOrEqual(inspectorBox!.y);
  expect(mediaBox!.y + mediaBox!.height).toBeLessThanOrEqual(
    inspectorBox!.y + inspectorBox!.height,
  );
});

test("an organization marker opens the stable organization at that place", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/jobs", { waitUntil: "domcontentloaded" });
  await expect(
    page.locator('[data-bp-map-shell][data-hydrated="true"]'),
  ).toBeVisible();
  const mapCanvas = page.locator(".maplibregl-canvas");
  await expect(mapCanvas).toBeVisible();

  // The opening camera frames the region; pan downtown into the marker frame.
  const canvasBounds = await mapCanvas.boundingBox();
  if (!canvasBounds) throw new Error("Map canvas has no bounds");
  const panX = canvasBounds.x + canvasBounds.width / 2;
  await page.mouse.move(panX, canvasBounds.y + canvasBounds.height * 0.8);
  await page.mouse.down();
  await page.mouse.move(panX, canvasBounds.y + canvasBounds.height * 0.4, {
    steps: 12,
  });
  await page.mouse.up();

  const marker = page
    .locator(
      '.maplibregl-marker[data-map-item-id^="organization:"][data-edge-hidden="false"]',
    )
    .first();
  await expect(marker).toBeVisible({ timeout: 20_000 });
  const organizationId = await marker.getAttribute("data-map-item-id");
  await page
    .locator(
      `.maplibregl-marker[data-map-item-id="${organizationId}"][data-edge-hidden="false"]`,
    )
    .first()
    .click();
  await expect
    .poll(() => new URL(page.url()).searchParams.get("item"))
    .toBe(organizationId);
  await expect(page.locator("[data-bp-map-inspector]")).toBeVisible();
  await expect(page.locator(".bp-selected-popup")).toHaveCount(0);
});

test("retired Places URLs keep current discovery available", async ({
  page,
}) => {
  await page.goto("/?layers=place", { waitUntil: "domcontentloaded" });
  const layerNav = page.locator("#map-layer-controls");
  await layerNav.getByRole("radio", { name: "All", exact: true }).click();
  await expect(layerNav.getByRole("radio")).toHaveCount(4);
  await expect(layerNav.getByRole("radio", { name: "Places" })).toHaveCount(0);
  await expect(layerNav.getByRole("radio", { name: "Cohorts" })).toBeVisible();
  await expect(
    layerNav.getByRole("radio", { name: "All", exact: true }),
  ).toHaveAttribute("aria-checked", "true");
  await expect(
    page.locator("#map-results [data-map-item-id]").first(),
  ).toBeVisible();
});

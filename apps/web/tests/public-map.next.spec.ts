import { expect, test } from "@playwright/test";

test("the root map opens without an account and survives missing WebGL", async ({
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
  ).toBeVisible();
  await expect(page.getByText(/\d+ jobs/)).toBeVisible();
  const mapCanvas = page.locator(".maplibregl-canvas");
  const mapFallback = page.getByText("The map could not load.");
  await expect(mapCanvas.or(mapFallback)).toBeVisible();
  if (await mapCanvas.isVisible()) {
    expect(
      await vectorTile,
      "the rendered map should request a vector tile",
    ).not.toBeNull();
    await expect
      .poll(() => page.locator(".maplibregl-marker[data-map-item-id]").count())
      .toBeGreaterThan(5);
    expect(
      await page.locator(".maplibregl-marker[data-map-item-id]").count(),
      "only verified exact locations and the planned first-party place should become logo markers",
    ).toBeLessThan(60);
  }

  await page.getByRole("button", { name: "Ask the Buffalo map" }).click();
  const search = page.getByRole("searchbox", {
    name: "Search the Buffalo map",
  });
  await expect(search).toBeVisible();
  await search.fill("software");
  await page.getByRole("button", { name: "Find matching results" }).click();
  await expect(page.getByRole("heading", { name: "software" })).toBeVisible();
  await expect(page).toHaveURL(/q=software/);
  expect(
    browserErrors.filter((message) => /worker|module script/i.test(message)),
  ).toEqual([]);
});

test("HTML markers stay pinned to MapLibre coordinates while dragging", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/", { waitUntil: "domcontentloaded" });

  const mapCanvas = page.locator(".maplibregl-canvas");
  const mapFallback = page.getByText("The map could not load.");
  await expect(mapCanvas.or(mapFallback)).toBeVisible();
  if (await mapFallback.isVisible()) {
    await expect(page.getByText(/\d+ jobs/)).toBeVisible();
    return;
  }

  const markers = page.locator(".maplibregl-marker");
  await expect.poll(() => markers.count()).toBeGreaterThan(5);
  await expect(markers.first()).toHaveCSS("position", "absolute");

  const maxMarkerLayoutDrift = () =>
    markers.evaluateAll((elements) =>
      Math.max(
        ...elements.map((element) => {
          const rect = element.getBoundingClientRect();
          const matrix = new DOMMatrixReadOnly(
            getComputedStyle(element).transform,
          );
          return Math.max(
            Math.abs(rect.x - matrix.m41),
            Math.abs(rect.y - matrix.m42),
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
  await page.goto("/events?item=event%3A43north-go-where-celebrated-20260827", {
    waitUntil: "domcontentloaded",
  });

  const inspector = page.getByRole("complementary", {
    name: "Go Where You're Celebrated details",
  });
  await expect(inspector).toBeVisible();
  await expect(
    inspector.getByRole("heading", {
      name: "Go Where You're Celebrated",
    }),
  ).toBeVisible();
  await expect(
    inspector.getByText("Aug 27, 2026 · 5:30 PM to 7:30 PM"),
  ).toBeVisible();
  await expect(inspector.getByText("Host-published event")).toBeVisible();
  await expect(
    inspector.getByRole("link", {
      name: "View verified details for Go Where You're Celebrated",
    }),
  ).toHaveAttribute("href", /\/events\//);
  await expect(
    inspector.getByRole("link", { name: "Continue to host" }),
  ).toBeVisible();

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
    .toContain("event:43north-go-where-celebrated-20260827");
  await expect(
    inspector.getByRole("button", { name: "Saved for later" }),
  ).toBeVisible();
});

test("event artwork stays paint-contained over a full map", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1105, height: 679 });
  await page.goto("/events?item=event%3A43north-go-where-celebrated-20260827", {
    waitUntil: "domcontentloaded",
  });

  const inspector = page.getByRole("complementary", {
    name: "Go Where You're Celebrated details",
  });
  const media = inspector.locator("[data-bp-inspector-media]");
  const mapStage = page.locator("[data-bp-map-stage]");
  const mapTools = mapStage.getByRole("button", {
    name: "Choose map layers",
  });
  const selectedMarker = page.getByRole("button", {
    name: "Go Where You're Celebrated on map",
  });
  await expect(inspector).toBeVisible();
  await expect(media).toBeVisible();
  await expect(mapStage).toBeVisible();
  await expect(mapTools).toBeVisible();
  if (await page.locator(".maplibregl-canvas").isVisible()) {
    await expect(selectedMarker).toHaveAttribute("data-selected", "true");

    const markerBox = await selectedMarker.boundingBox();
    expect(markerBox).not.toBeNull();
    expect(markerBox!.x).toBeGreaterThan(100);
    expect(markerBox!.y).toBeGreaterThan(68);
    expect(markerBox!.x + markerBox!.width).toBeLessThan(1105);
    expect(markerBox!.y + markerBox!.height).toBeLessThan(679);
  }

  const mapStageBox = await mapStage.boundingBox();
  expect(mapStageBox).not.toBeNull();
  expect(mapStageBox!.width).toBeGreaterThan(1105 * 0.95);
  expect(mapStageBox!.width).toBeLessThanOrEqual(1105);
  expect(mapStageBox!.height).toBeGreaterThan(679 * 0.9);

  const mapToolsBox = await mapTools.boundingBox();
  expect(mapToolsBox).not.toBeNull();
  expect(mapToolsBox!.x).toBeGreaterThanOrEqual(mapStageBox!.x);
  expect(mapToolsBox!.y).toBeGreaterThanOrEqual(mapStageBox!.y);
  expect(mapToolsBox!.x + mapToolsBox!.width).toBeLessThanOrEqual(
    mapStageBox!.x + mapStageBox!.width,
  );
  expect(mapToolsBox!.y + mapToolsBox!.height).toBeLessThanOrEqual(
    mapStageBox!.y + mapStageBox!.height,
  );

  await inspector.evaluate((element) => element.removeAttribute("class"));
  await media.evaluate((element) => element.removeAttribute("class"));

  const inspectorBox = await inspector.boundingBox();
  const mediaBox = await media.boundingBox();
  expect(inspectorBox).not.toBeNull();
  expect(mediaBox).not.toBeNull();
  expect(inspectorBox!.x).toBeGreaterThanOrEqual(mapStageBox!.x);
  expect(inspectorBox!.y).toBeGreaterThanOrEqual(mapStageBox!.y);
  expect(inspectorBox!.x + inspectorBox!.width).toBeLessThanOrEqual(
    mapStageBox!.x + mapStageBox!.width,
  );
  expect(inspectorBox!.y + inspectorBox!.height).toBeLessThanOrEqual(
    mapStageBox!.y + mapStageBox!.height,
  );
  expect(mediaBox!.x).toBeGreaterThanOrEqual(inspectorBox!.x);
  expect(mediaBox!.x + mediaBox!.width).toBeLessThanOrEqual(
    inspectorBox!.x + inspectorBox!.width,
  );
  expect(mediaBox!.y).toBeGreaterThanOrEqual(inspectorBox!.y);
  expect(mediaBox!.y + mediaBox!.height).toBeLessThanOrEqual(
    inspectorBox!.y + inspectorBox!.height,
  );
});

test("a multi-location organization marker opens the stable organization at that place", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/jobs", { waitUntil: "domcontentloaded" });
  await expect(
    page.locator('[data-bp-map-shell][data-hydrated="true"]'),
  ).toBeVisible();
  const mapCanvas = page.locator(".maplibregl-canvas");
  const mapFallback = page.getByText("The map could not load.");
  await expect(mapCanvas.or(mapFallback)).toBeVisible();
  if (await mapFallback.isVisible()) {
    await expect(
      page.getByRole("heading", { name: "Buffalo is hiring" }),
    ).toBeVisible();
    await expect(page.getByText("The Bonadio Group")).toBeVisible();
    return;
  }

  const bonadioMarkers = page.getByRole("button", {
    name: "The Bonadio Group on map",
  });
  await expect(bonadioMarkers).toHaveCount(2);
  await bonadioMarkers.first().click();

  await expect(page).toHaveURL(
    /item=organization%3Athe-bonadio-group-1b0nfz1/,
  );
  await expect(
    page.getByRole("complementary", { name: "The Bonadio Group details" }),
  ).toBeVisible();
  await expect(page.locator(".bp-selected-popup")).toContainText(
    "Bonadio Buffalo office",
  );
});

test("Places includes verified hiring locations without approximate geography", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/?layers=place", { waitUntil: "domcontentloaded" });

  await expect(
    page.getByRole("button", { name: "Places is the only visible layer" }),
  ).toHaveAttribute("aria-pressed", "true");
  const layerNav = page.getByRole("navigation", { name: "Map layers" });
  await expect(layerNav.getByRole("button")).toHaveCount(3);
  await expect(layerNav.getByRole("button", { name: /Cohort/i })).toHaveCount(
    0,
  );
  await expect(page.getByText("ACV Auctions")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "AireXpert on map" }),
  ).toHaveCount(0);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByText("ACV Auctions")).toBeVisible();
});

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
    page.getByRole("searchbox", { name: "Search the Buffalo map" }),
  ).toBeVisible();
  await expect(page.getByText("No account required")).toBeVisible();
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
      .toBeGreaterThan(150);
  }

  await page.goto("/?item=cohort%3Aopen-cohort", {
    waitUntil: "domcontentloaded",
  });
  const inspector = page.getByRole("complementary", {
    name: "Open Cohort details",
  });
  await expect(inspector).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Register interest" }),
  ).toBeVisible();
  await expect(page).toHaveURL(/item=cohort%3Aopen-cohort/);

  await page.waitForTimeout(750);
  await page.getByRole("button", { name: "Close details" }).click();
  await expect(page).not.toHaveURL(/item=/);
  expect(
    browserErrors.filter((message) => /worker|module script/i.test(message)),
  ).toEqual([]);
});

test("the event inspector keeps source truth quiet and the host action clear", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/events?item=event%3A43north-ai-internal-tools-20260820", {
    waitUntil: "domcontentloaded",
  });

  const inspector = page.getByRole("complementary", {
    name: "Build Something Real: AI Internal Tools with Radial Agency details",
  });
  await expect(inspector).toBeVisible();
  await expect(
    inspector.getByRole("heading", {
      name: "Build Something Real: AI Internal Tools with Radial Agency",
    }),
  ).toBeVisible();
  await expect(
    inspector.getByText("Aug 20, 2026 · 11:30 AM to 1:30 PM"),
  ).toBeVisible();
  await expect(inspector.getByText("Host-published event")).toBeVisible();
  await expect(
    inspector.getByRole("link", {
      name: "View verified details for Build Something Real: AI Internal Tools with Radial Agency",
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
  const selectedMarker = page.getByRole("button", {
    name: "Go Where You're Celebrated on map",
  });
  await expect(inspector).toBeVisible();
  await expect(media).toBeVisible();
  await expect(mapStage).toBeVisible();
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
  expect(mapStageBox?.width).toBe(1105);
  expect(mapStageBox?.height).toBe(611);

  await inspector.evaluate((element) => element.removeAttribute("class"));
  await media.evaluate((element) => element.removeAttribute("class"));

  const inspectorBox = await inspector.boundingBox();
  const mediaBox = await media.boundingBox();
  expect(inspectorBox).not.toBeNull();
  expect(mediaBox).not.toBeNull();
  expect(mediaBox!.x).toBeGreaterThanOrEqual(inspectorBox!.x);
  expect(mediaBox!.x + mediaBox!.width).toBeLessThanOrEqual(
    inspectorBox!.x + inspectorBox!.width,
  );
  expect(mediaBox!.y).toBeGreaterThanOrEqual(inspectorBox!.y);
  expect(mediaBox!.y + mediaBox!.height).toBeLessThanOrEqual(
    inspectorBox!.y + inspectorBox!.height,
  );
});

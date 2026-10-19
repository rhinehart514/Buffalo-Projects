import { expect, test } from "@playwright/test";

import { WEEKLY_MEETING_TIME } from "../src/incubator/weeklyNight";

test.describe("Searchable public inventory", () => {
  test(
    "starts public analytics only after consent",
    { tag: "@analytics" },
    async ({ page }) => {
      await page.goto("/guides/buffalo-jobs", {
        waitUntil: "domcontentloaded",
      });
      await expect(
        page.getByRole("region", { name: "Analytics consent banner" }),
      ).toBeVisible();
      const tagRequest = page.waitForRequest(
        (request) =>
          request.url().includes("googletagmanager.com/gtag/js") &&
          request.url().includes("G-9LTTRJB5YD"),
      );
      await page.getByRole("button", { name: "Accept" }).click();
      await tagRequest;
      await expect
        .poll(() =>
          page.evaluate(() =>
            (
              (window as Window & { dataLayer?: unknown[] }).dataLayer ?? []
            ).some((entry) => {
              if (typeof entry !== "object" || entry === null) {
                return false;
              }
              const command = entry as Record<number, unknown>;
              return (
                command[0] === "event" &&
                command[1] === "page_view" &&
                typeof command[2] === "object" &&
                command[2] !== null &&
                "page_path" in command[2]
              );
            }),
          ),
        )
        .toBe(true);
      await expect(
        page.getByRole("region", { name: "Analytics consent banner" }),
      ).toHaveCount(0);
    },
  );

  test("opens a source-checked job page while leaving application at the source", async ({
    page,
  }) => {
    await page.goto("/jobs", {
      waitUntil: "networkidle",
    });
    await expect(
      page.locator('[data-bp-map-shell][data-hydrated="true"]').first(),
    ).toBeVisible();
    const result = page.locator('[data-map-item-id^="organization:"]').first();
    await expect(result).toBeVisible();
    await result.click();
    const inspector = page.locator("[data-bp-map-inspector]");
    await expect(inspector).toBeVisible();
    const currentOpenings = inspector.getByRole("region", {
      name: "Current openings",
    });
    await expect(currentOpenings).toBeVisible({ timeout: 20_000 });
    const detailLink = currentOpenings.getByRole("link").first();
    await expect(detailLink).toBeVisible({ timeout: 20_000 });
    const detailPath = await detailLink.getAttribute("href");
    const openingTitle = (
      await detailLink.locator("strong").first().innerText()
    ).trim();
    expect(detailPath).toMatch(/^\/jobs\/[a-z0-9-]+$/);
    expect(openingTitle.length).toBeGreaterThan(0);
    await detailLink.click();

    await expect(page).toHaveURL(new RegExp(`${detailPath}$`));
    await expect(
      page.getByRole("heading", { level: 1, name: openingTitle }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "About this role" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /Apply at source/i }),
    ).toHaveAttribute("target", "_blank");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      /https:\/\/buffaloprojects\.com\/jobs\//,
    );
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      /index, follow/,
    );
  });

  test("serves attributed event pages from the calendar", async ({ page }) => {
    await page.goto("/events", {
      waitUntil: "domcontentloaded",
    });
    await expect(page.locator("[data-bp-map-shell]")).toHaveAttribute(
      "data-hydrated",
      "true",
    );
    const result = page
      // Rows with a detail page render as links for crawlers; a click still
      // opens the inspector on the Map.
      .locator('#map-results [data-map-item-id^="event:"]')
      .first();
    await expect(result).toBeVisible();
    const eventId = await result.getAttribute("data-map-item-id");
    const eventName = (
      await result.locator("strong").first().innerText()
    ).trim();
    expect(eventId).toMatch(/^event:[a-z0-9-]+$/);
    expect(eventName.length).toBeGreaterThan(0);
    await result.click();
    const inspector = page.getByRole("complementary", {
      name: new RegExp(`${eventName}.*details`),
    });
    await expect(inspector).toBeVisible();
    const detailLink = inspector.locator('a[href^="/events/"]').first();
    await expect(detailLink).toBeVisible({ timeout: 20_000 });
    const detailPath = await detailLink.getAttribute("href");
    expect(detailPath).toBe(`/events/${eventId!.slice(6)}`);
    await detailLink.click();

    await expect(page).toHaveURL(new RegExp(`${detailPath}$`));
    await expect(
      page.getByRole("heading", { level: 1, name: eventName }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Event details" }),
    ).toBeVisible();
    await expect(page.getByText(/Independently hosted event/i)).toBeVisible();
    expect(
      await page.locator('script[type="application/ld+json"]').textContent(),
    ).toContain("BreadcrumbList");
  });

  test("publishes direct-answer guides and a quality-controlled sitemap", async ({
    page,
  }) => {
    await page.goto("/guides/learn-ai-buffalo", {
      waitUntil: "domcontentloaded",
    });
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "beginners",
    );
    await expect(
      page.getByText(`Cohorts meet ${WEEKLY_MEETING_TIME}`).first(),
    ).toBeVisible();
    expect(
      await page.locator('script[type="application/ld+json"]').textContent(),
    ).toContain("FAQPage");

    const sitemapResponse = await page.request.get("/sitemap.xml");
    expect(sitemapResponse.ok()).toBe(true);
    const sitemap = await sitemapResponse.text();
    expect(sitemap).toContain("/guides/learn-ai-buffalo");
    expect(sitemap).toMatch(/\/jobs\/[a-z0-9-]+/);
    expect(sitemap).toMatch(/\/events\/[a-z0-9-]+/);
    expect(sitemap).not.toContain("/jobs/hiring-beta");
    expect((sitemap.match(/<loc>/g) ?? []).length).toBeGreaterThan(500);
  });

  test("dynamic Job and Event misses keep the public 404 boundary", async ({
    page,
  }) => {
    for (const path of [
      "/jobs/record-that-does-not-exist-e2e",
      "/events/record-that-does-not-exist-e2e",
    ]) {
      const response = await page.goto(path, { waitUntil: "domcontentloaded" });
      expect(response?.status()).toBeLessThan(500);
      await expect(
        page.getByRole("heading", {
          level: 1,
          name: "This one’s off the map.",
        }),
      ).toBeVisible();
      const robotsDirectives = await page
        .locator('meta[name="robots"]')
        .evaluateAll((elements) =>
          elements.map((element) => element.getAttribute("content") ?? ""),
        );
      expect(robotsDirectives.length).toBeGreaterThan(0);
      expect(
        robotsDirectives.every((directive) =>
          directive
            .split(",")
            .map((part) => part.trim().toLowerCase())
            .includes("noindex"),
        ),
      ).toBe(true);
    }
  });

  test("opens a current location collection and continues to its Job", async ({
    page,
    request,
  }) => {
    const sitemapResponse = await request.get("/sitemap.xml");
    expect(sitemapResponse.ok()).toBe(true);
    const sitemap = await sitemapResponse.text();
    const locationUrl = sitemap.match(
      /<loc>(https?:\/\/[^<]+\/jobs\/location\/[a-z0-9-]+)<\/loc>/,
    )?.[1];
    expect(locationUrl).toBeTruthy();
    const locationPath = new URL(locationUrl!).pathname;

    await page.goto(locationPath, { waitUntil: "domcontentloaded" });
    await expect(
      page.getByRole("heading", { level: 1, name: /^Jobs in / }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "What the current sources show" }),
    ).toBeVisible();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      `https://buffaloprojects.com${locationPath}`,
    );

    const collection = page.getByRole("list", { name: /^Jobs in / });
    const firstJob = collection.locator('a[href^="/jobs/"]').first();
    await expect(firstJob).toBeVisible();
    const detailPath = await firstJob.getAttribute("href");
    expect(detailPath).toMatch(/^\/jobs\/[a-z0-9-]+$/);
    await firstJob.click();
    await expect(page).toHaveURL(new RegExp(`${detailPath}$`));
    await expect(
      page.getByRole("heading", { name: "About this role" }),
    ).toBeVisible();
  });
});

test.describe("Searchable public inventory on mobile", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("keeps guide and job collection pages within the viewport", async ({
    page,
  }) => {
    for (const path of [
      "/guides/wny-ai-resources",
      "/jobs/sector/technology",
    ]) {
      await page.goto(path, { waitUntil: "domcontentloaded" });
      const dimensions = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      expect(dimensions.scrollWidth).toBeLessThanOrEqual(
        dimensions.clientWidth + 1,
      );
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    }
  });
});

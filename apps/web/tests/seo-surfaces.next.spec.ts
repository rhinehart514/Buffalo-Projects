import { expect, test } from "@playwright/test";

import { WEEKLY_MEETING_TIME } from "../src/incubator/weeklyNight";
import { eventPath } from "@/lib/pagePaths";

test.describe("Searchable public inventory", () => {
  test(
    "starts public analytics only after consent",
    { tag: "@analytics" },
    async ({ page, baseURL }) => {
      // Exercise the production-origin policy against the local build, without
      // sending the release gate's synthetic visits into the real property.
      await page.route("https://buffaloprojects.com/**", async (route) => {
        const target = new URL(route.request().url());
        const upstream = await route.fetch({
          url: new URL(target.pathname + target.search, baseURL).toString(),
        });
        await route.fulfill({ response: upstream });
      });
      await page.route("https://www.googletagmanager.com/gtag/js**", (route) =>
        route.fulfill({
          contentType: "application/javascript",
          body: "/* isolated tag */",
        }),
      );
      await page.route(/google-analytics\.com\//, (route) =>
        route.fulfill({ status: 204, body: "" }),
      );
      await page.goto("https://buffaloprojects.com/guides/buffalo-jobs", {
        waitUntil: "domcontentloaded",
      });
      await expect(
        page.getByRole("region", { name: "Analytics consent banner" }),
      ).toBeVisible();
      await expect(
        page.locator('script[data-buffalo-analytics="ga"]'),
      ).toHaveCount(0);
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
      await page.goto("https://buffaloprojects.com/legal/privacy");
      await page.getByRole("button", { name: "Turn analytics off" }).click();
      await expect(page.getByRole("status")).toContainText(
        "Analytics cookies are off",
      );
      await expect
        .poll(() =>
          page.evaluate(() =>
            localStorage.getItem("buffalo-analytics-consent"),
          ),
        )
        .toBe("denied");
      await page.getByRole("button", { name: "Allow analytics" }).click();
      await expect(page.getByRole("status")).toContainText(
        "Analytics cookies are allowed",
      );
      await expect(
        page.locator('script[data-buffalo-analytics="ga"]'),
      ).toHaveCount(1);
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
      page.getByRole("link", { name: /^Apply (at employer|on job board)/ }),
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
    await page.goto("/?layers=event", {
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
    expect(detailPath).toBe(eventPath(eventId!.slice(6)));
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
      "Learn AI in Buffalo",
    );
    await expect(
      page.getByText(`We meet ${WEEKLY_MEETING_TIME}`).first(),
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
          name: "This page isn’t here.",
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
      page.getByText(/\d+ current openings? · \d+ employers?/).first(),
    ).toBeVisible();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      `https://buffaloprojects.com${locationPath}`,
    );

    const collection = page.getByRole("table", { name: /^Jobs in / });
    const firstJob = collection.locator('a[href^="/jobs/"]').first();
    await expect(firstJob).toBeVisible();
    const detailPath = await firstJob.getAttribute("href");
    expect(detailPath).toMatch(/^\/jobs\/[a-z0-9-]+$/);
    // A row opens the job beside the list, at the job's own address.
    await firstJob.click();
    await expect(page).toHaveURL(new RegExp(`${detailPath}$`));
    await expect(
      page.getByRole("dialog").getByRole("heading").first(),
    ).toBeVisible();

    // The same address opened fresh is the job's own page.
    await page.goto(detailPath!, { waitUntil: "domcontentloaded" });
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
      "/guides/learn-ai-buffalo",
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

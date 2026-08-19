import { expect, test } from "@playwright/test";

test.describe("Searchable public inventory", () => {
  test("starts public analytics only after consent", async ({ page }) => {
    test.skip(
      process.env["NEXT_PUBLIC_ENABLE_ANALYTICS"] !== "true",
      "Analytics is disabled in this test environment",
    );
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
          ((window as Window & { dataLayer?: unknown[] }).dataLayer ?? []).some(
            (entry) => {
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
            },
          ),
        ),
      )
      .toBe(true);
    await expect(
      page.getByRole("region", { name: "Analytics consent banner" }),
    ).toHaveCount(0);
  });

  test("opens a source-checked job page while leaving application at the source", async ({
    page,
  }) => {
    await page.goto("/jobs?q=production%20supervisor", {
      waitUntil: "domcontentloaded",
    });
    await expect(
      page.locator('[data-search-state="ready"], [data-search-state="error"]'),
    ).toBeVisible({ timeout: 15_000 });
    const result = page
      .locator("[data-map-item-id]", { hasText: "Tapecon" })
      .first();
    await expect(result).toBeVisible();
    await result.click();
    const inspector = page.getByRole("complementary", {
      name: "Tapecon details",
    });
    await expect(inspector).toBeVisible();
    const detailLink = inspector.getByRole("link", {
      name: /1st Shift Production Supervisor/,
    });
    await expect(detailLink).toBeVisible();
    await detailLink.click();

    await expect(page).toHaveURL(/\/jobs\/[a-z0-9-]+$/);
    await expect(
      page.getByRole("heading", { name: "Known facts" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /Apply at the official source/i }),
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
    await page.goto("/events?q=Build%20Something%20Real", {
      waitUntil: "domcontentloaded",
    });
    await expect(
      page.locator('[data-search-state="ready"], [data-search-state="error"]'),
    ).toBeVisible({ timeout: 15_000 });
    const result = page.locator('[data-map-item-id^="event:"]', {
      hasText: "Build Something Real",
    });
    await expect(result).toBeVisible();
    await result.click();
    const inspector = page.getByRole("complementary", {
      name: /Build Something Real.*details/,
    });
    await expect(inspector).toBeVisible();
    const detailLink = inspector
      .getByRole("link", { name: /View verified details for/i })
      .first();
    await expect(detailLink).toBeVisible();
    await detailLink.click();

    await expect(page).toHaveURL(/\/events\/[a-z0-9-]+$/);
    await expect(
      page.getByRole("heading", { name: "Event details" }),
    ).toBeVisible();
    await expect(
      page.getByText(/not Buffalo Projects programming/i),
    ).toBeVisible();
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
    await expect(page.getByText(/no announced dates yet/i)).toBeVisible();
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

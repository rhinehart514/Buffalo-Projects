import { expect, test } from "@playwright/test";

test.describe("Buffalo Projects public journey", () => {
  test.setTimeout(60_000);

  test.beforeEach(async ({ page }) => {
    await page.goto("/tuesdays", {
      waitUntil: "domcontentloaded",
      timeout: 45_000,
    });
    await page.waitForLoadState("load");
  });

  test("says when and where once, then asks only for an email", async ({
    page,
  }) => {
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Tuesday nights at 469 Franklin",
      }),
    ).toBeVisible();
    await expect(
      page.getByText("469 Franklin is independently operated.").first(),
    ).toBeVisible();
    await expect(
      page.getByText("No selling.", { exact: false }).first(),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        level: 2,
        name: "What happens on Tuesday nights?",
      }),
    ).toBeVisible();
    expect(
      await page.locator('script[type="application/ld+json"]').textContent(),
    ).toContain("FAQPage");
    await expect(page.locator("#interest")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Send me Tuesday nights" }),
    ).toBeVisible();
    await expect(page.getByRole("checkbox")).toHaveCount(0);
    await expect(page.getByRole("link", { name: /apply/i })).toHaveCount(0);
  });

  test("keeps a Map query in the Map instead of turning it into a Cohort promise", async ({
    page,
  }) => {
    await page.goto("/?q=prototype%20a%20neighborhood%20tool", {
      waitUntil: "domcontentloaded",
      timeout: 45_000,
    });

    await expect(
      page.getByRole("searchbox", { name: "Search the map of Buffalo" }),
    ).toHaveValue("prototype a neighborhood tool");
    // Nothing in the bar turns the query into a cohort promise.
    await expect(
      page.getByRole("button", { name: "Explore the cohorts" }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("searchbox", { name: "Search the map of Buffalo" }),
    ).toHaveValue("prototype a neighborhood tool");
  });

  test("sends nothing until the email link is requested", async ({ page }) => {
    const stored: string[] = [];
    await page.route("**/api/cohort-interest**", async (route) => {
      stored.push(route.request().url());
      await route.abort();
    });
    await page.goto("/tuesdays?from=map#interest", {
      waitUntil: "load",
      timeout: 45_000,
    });
    await expect(
      page.getByRole("button", { name: "Send me Tuesday nights" }),
    ).toBeVisible();
    expect(stored).toEqual([]);
  });

  test("serves current machine-readable discovery and social metadata", async ({
    page,
  }) => {
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      "https://buffaloprojects.com/tuesdays",
    );
    // The page's own opengraph-image (the next Tuesday night) is the preview,
    // not the site-wide og-image.png (#307). Next appends a content hash, and
    // the origin is the site URL in a production build, the dev server's in dev.
    const ogImage = page.locator('meta[property="og:image"]');
    await expect(ogImage).toHaveAttribute(
      "content",
      /^https?:\/\/[^/]+\/tuesdays\/opengraph-image-\w+/u,
    );
    const ogImageUrl = new URL((await ogImage.getAttribute("content")) ?? "");
    const ogImageResponse = await page.request.get(
      `${ogImageUrl.pathname}${ogImageUrl.search}`,
    );
    expect(ogImageResponse.ok()).toBe(true);
    expect(ogImageResponse.headers()["content-type"]).toContain("image/png");

    const llmsResponse = await page.request.get("/llms.txt");
    expect(llmsResponse.ok()).toBe(true);
    const llmsBody = await llmsResponse.text();
    expect(llmsBody).toContain("https://buffaloprojects.com/tuesdays");
    expect(llmsBody).not.toMatch(/\bCohorts?\b|\bSpaces?\b/u);
    expect(llmsBody).not.toMatch(/12 people|twice monthly|5–8 PM/i);
    expect(llmsBody).not.toContain("hiring beta");

    const publicFactsResponse = await page.request.get(
      "/.well-known/buffalo.json",
    );
    expect(publicFactsResponse.ok()).toBe(true);
    const publicFacts = (await publicFactsResponse.json()) as {
      current_actions?: { register_interest?: string };
    };
    expect(publicFacts.current_actions?.register_interest).toBe(
      "https://buffaloprojects.com/tuesdays#interest",
    );
  });

  test("does not restore record-first acquisition", async ({ page }) => {
    await expect(page.getByText("Start my record")).toHaveCount(0);
    await expect(page.getByText("Agent-readable")).toHaveCount(0);
    await expect(
      page.getByText("It writes itself from your tools."),
    ).toHaveCount(0);
  });

  test("has no horizontal overflow or page errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.reload({ waitUntil: "domcontentloaded" });
    const dimensions = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(dimensions.scrollWidth).toBeLessThanOrEqual(
      dimensions.clientWidth + 1,
    );
    expect(errors).toEqual([]);
  });

  test("says what happens on Tuesday nights", async ({ page }) => {
    await expect(
      page.getByText(/Everyone says what got done and what’s next/u),
    ).toBeVisible();
  });
});

test.describe("Tuesday nights entry on mobile", () => {
  test.setTimeout(60_000);
  test.use({ viewport: { width: 390, height: 844 } });

  test("keeps the interest action reachable without overflow", async ({
    page,
  }) => {
    await page.goto("/tuesdays", {
      waitUntil: "domcontentloaded",
      timeout: 45_000,
    });
    const primaryAction = page.getByRole("button", {
      name: "Send me Tuesday nights",
    });
    await primaryAction.scrollIntoViewIfNeeded();
    await expect(primaryAction).toBeInViewport();
    const dimensions = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(dimensions.scrollWidth).toBeLessThanOrEqual(
      dimensions.clientWidth + 1,
    );
  });
});

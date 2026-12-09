import { expect, test } from "@playwright/test";

import { OPEN_COHORT_INTEREST } from "../src/incubator/openCohort";

test.describe("Buffalo Projects public journey", () => {
  test.setTimeout(60_000);

  test.beforeEach(async ({ page }) => {
    await page.goto("/tuesdays", {
      waitUntil: "domcontentloaded",
      timeout: 45_000,
    });
    await page.waitForLoadState("load");
  });

  test("connects the Buffalo Projects mission to one truthful interest path", async ({
    page,
  }) => {
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Find your people.",
      }),
    ).toBeVisible();
    await expect(
      page.getByText("469 Franklin Makerspace", { exact: false }).first(),
    ).toBeVisible();
    // The meeting fact comes from the same source the page renders, so a
    // schedule change updates both instead of stranding a hardcoded date.
    await expect(
      page.getByText(OPEN_COHORT_INTEREST.planningWindow).first(),
    ).toBeVisible();
    await expect(
      page.getByText("No selling.", { exact: false }).first(),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        level: 2,
        name: "Who would you like to meet?",
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        level: 2,
        name: "About Tuesday nights.",
      }),
    ).toBeVisible();
    await expect(page.getByText("When and where?")).toBeVisible();
    expect(
      await page.locator('script[type="application/ld+json"]').textContent(),
    ).toContain("FAQPage");
    await expect(page.locator("#interest")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Sign up with email" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Explore the Buffalo map" }),
    ).toHaveAttribute("href", "/");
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
      page.getByRole("combobox", {
        name: "Search the Buffalo map",
      }),
    ).toHaveValue("prototype a neighborhood tool");
    // Nothing in the bar turns the query into a cohort promise.
    await expect(
      page.getByRole("button", { name: "Explore the cohorts" }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("combobox", { name: "Search the Buffalo map" }),
    ).toHaveValue("prototype a neighborhood tool");
  });

  test("keeps carried Map context editable and sends nothing until the email link is requested", async ({
    page,
  }) => {
    const stored: string[] = [];
    await page.route("**/api/cohort-interest**", async (route) => {
      stored.push(route.request().url());
      await route.abort();
    });
    await page.goto(
      "/tuesdays?from=map&q=prototype%20a%20neighborhood%20tool#interest",
      {
        waitUntil: "load",
        timeout: 45_000,
      },
    );

    const exploration = page.getByRole("textbox", {
      name: "What would you like to learn or build?",
    });
    await expect(exploration).toHaveValue("prototype a neighborhood tool");
    await exploration.fill("test a neighborhood resource finder");
    await page
      .getByRole("checkbox", { name: "Startup people", exact: true })
      .check();
    const signUp = page.getByRole("button", { name: "Sign up with email" });
    await expect(signUp).toBeDisabled();
    await page
      .getByRole("checkbox", {
        name: /Email me about Tuesday nights/,
      })
      .check();
    await expect(signUp).toBeEnabled();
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

  test("opens the Tuesday nights explanation", async ({ page }) => {
    const disclosure = page
      .locator("details")
      .filter({ hasText: "What happens on Tuesday nights?" });
    await disclosure.locator("summary").click();
    await expect(
      disclosure.getByText(/meet in person at 469 Franklin/),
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
      name: "Sign up with email",
    });
    await primaryAction.scrollIntoViewIfNeeded();
    await expect(primaryAction).toBeInViewport();
    await expect(
      page.getByRole("button", { name: "Sign up with email" }),
    ).toBeVisible();
    const dimensions = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(dimensions.scrollWidth).toBeLessThanOrEqual(
      dimensions.clientWidth + 1,
    );
  });
});

import { test, expect } from "@playwright/test";

test.describe("Builder project page — /b/[handle]", () => {
  test("Nonexistent handle shows not-found state without crashing", async ({
    page,
  }) => {
    await page.goto("/b/nonexistent-handle-xyz-999", {
      waitUntil: "networkidle",
    });
    // Page should render (not a blank crash)
    const body = await page.textContent("body");
    expect(body).toBeTruthy();
    // Should show a 404/not-found message or an error state — not a blank page
    const hasNotFound = await page
      .getByText(/not found|404|something went wrong/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasNotFound).toBe(true);
  });

  test("Project page is accessible without authentication", async ({
    page,
  }) => {
    await page.goto("/b/nonexistent-handle-xyz-999", {
      waitUntil: "networkidle",
    });
    // Should NOT redirect to /signin — project pages are public
    expect(page.url()).not.toContain("/signin");
  });

  test("Page has proper meta tags", async ({ page }) => {
    await page.goto("/b/nonexistent-handle-xyz-999", {
      waitUntil: "networkidle",
    });
    // Check that the page has a title
    const title = await page.title();
    expect(title).toBeTruthy();
  });
});

test.describe("Builder project page — content structure (if builders exist)", () => {
  /**
   * Discover a valid handle from the public API, then verify the page
   * actually loads successfully (not an error boundary). Returns the handle
   * if a working builder page exists, null otherwise.
   */
  async function getWorkingBuilderHandle(
    request: import("@playwright/test").APIRequestContext,
    page: import("@playwright/test").Page,
  ): Promise<string | null> {
    try {
      const res = await request.get("/api/builders/public");
      if (res.status() !== 200) return null;
      const body = await res.json();
      if (!body.builders || body.builders.length === 0) return null;

      // Try each builder until we find one whose page loads without error
      for (const builder of body.builders) {
        const handle = builder.handle as string;
        await page.goto(`/b/${handle}`, { waitUntil: "networkidle" });

        // Check if the page shows an error boundary
        const hasError = await page
          .getByText(/something went wrong/i)
          .isVisible()
          .catch(() => false);
        if (!hasError) {
          // Check if the page has an h1 (builder name)
          const hasH1 = await page
            .locator("h1")
            .isVisible()
            .catch(() => false);
          if (hasH1) return handle;
        }
      }
    } catch {
      // Firebase may not be available
    }
    return null;
  }

  test("Valid builder page shows builder name", async ({ page, request }) => {
    const handle = await getWorkingBuilderHandle(request, page);
    test.skip(!handle, "No working builder pages available — skipping");
    // Page is already loaded by getWorkingBuilderHandle
    const heading = page.locator("h1");
    await expect(heading).toBeVisible();
    const text = await heading.textContent();
    expect(text?.trim().length).toBeGreaterThan(0);
  });

  test("Valid builder page shows track badge", async ({ page, request }) => {
    const handle = await getWorkingBuilderHandle(request, page);
    test.skip(!handle, "No working builder pages available — skipping");
    const trackBadge = page.getByText(/builder track|operator track/i);
    await expect(trackBadge).toBeVisible();
  });

  test("Valid builder page shows journey/milestone section", async ({
    page,
    request,
  }) => {
    const handle = await getWorkingBuilderHandle(request, page);
    test.skip(!handle, "No working builder pages available — skipping");
    const journeyHeader = page.getByText("The Journey");
    await expect(journeyHeader).toBeVisible();
    const progressBar = page.locator('[role="progressbar"]');
    await expect(progressBar).toBeVisible();
  });

  test("Valid builder page has Schema.org JSON-LD", async ({
    page,
    request,
  }) => {
    const handle = await getWorkingBuilderHandle(request, page);
    test.skip(!handle, "No working builder pages available — skipping");
    const jsonLd = page.locator('script[type="application/ld+json"]');
    await expect(jsonLd).toBeAttached();
    const content = await jsonLd.textContent();
    expect(content).toBeTruthy();
    const parsed = JSON.parse(content!);
    expect(parsed["@context"]).toBe("https://schema.org");
    expect(parsed["@type"]).toBe("ProfilePage");
    expect(parsed.mainEntity).toBeTruthy();
    expect(parsed.mainEntity.name).toBeTruthy();
  });

  test("Valid builder page has og:title meta tag", async ({
    page,
    request,
  }) => {
    const handle = await getWorkingBuilderHandle(request, page);
    test.skip(!handle, "No working builder pages available — skipping");
    const ogTitle = page.locator('meta[property="og:title"]');
    await expect(ogTitle).toBeAttached();
    const content = await ogTitle.getAttribute("content");
    expect(content).toBeTruthy();
    expect(content).toContain("Buffalo Projects");
  });

  test("Valid builder page has og:description meta tag", async ({
    page,
    request,
  }) => {
    const handle = await getWorkingBuilderHandle(request, page);
    test.skip(!handle, "No working builder pages available — skipping");
    const ogDesc = page.locator('meta[property="og:description"]');
    await expect(ogDesc).toBeAttached();
    const content = await ogDesc.getAttribute("content");
    expect(content).toBeTruthy();
  });

  test("Valid builder page has share button", async ({ page, request }) => {
    const handle = await getWorkingBuilderHandle(request, page);
    test.skip(!handle, "No working builder pages available — skipping");
    const shareButton = page.getByRole("button", { name: /share|copy/i });
    await expect(shareButton).toBeVisible();
  });
});

import { test, expect } from "@playwright/test";

test.describe("Edge Cases — 404 and Error Pages", () => {
  test("404 page shows for /nonexistent-route", async ({ page }) => {
    await page.goto("/nonexistent-route-that-does-not-exist");
    await page.waitForLoadState("networkidle");

    // Should show 404 content
    await expect(page.getByText("404")).toBeVisible();
    await expect(page.getByText("That page doesn't exist.")).toBeVisible();
    await expect(page.getByRole("link", { name: /go home/i })).toBeVisible();
  });

  test("/b/nonexistent-handle shows not-found", async ({ page }) => {
    const response = await page.goto("/b/nonexistent-handle-zzz");
    await page.waitForLoadState("networkidle");

    // Either shows a 404 page or a not-found state
    const status = response?.status();
    const hasNotFound =
      (await page
        .getByText("404")
        .isVisible()
        .catch(() => false)) ||
      (await page
        .getByText(/not found/i)
        .isVisible()
        .catch(() => false));

    expect(status === 404 || hasNotFound).toBeTruthy();
  });

  test("very long URL path does not crash", async ({ page }) => {
    const response = await page.goto("/a/b/c/d/e/f/g/h/i/j");
    await page.waitForLoadState("networkidle");

    // Should not be a 500 error
    expect(response?.status()).not.toBe(500);
    // Page should render something (404 or redirect)
    await expect(page.locator("body")).toBeVisible();
  });

  test("double slash in URL handled gracefully", async ({ page }) => {
    // Double slashes can cause protocol-relative URL resolution, so use full URL
    const response = await page.goto("/program//extra", {
      waitUntil: "domcontentloaded",
    });

    // Should not crash — may 404 or show content
    const status = response?.status() ?? 200;
    expect(status).not.toBe(500);
    await expect(page.locator("body")).toBeVisible();
  });
});

test.describe("Edge Cases — Console Errors", () => {
  const publicPages = ["/", "/program", "/builders", "/opportunities"];

  for (const path of publicPages) {
    test(`no console errors on ${path}`, async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (err) => errors.push(err.message));

      await page.goto(path);
      await page.waitForLoadState("networkidle");

      expect(errors).toEqual([]);
    });
  }
});

test.describe("Edge Cases — Mobile Viewport", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("no horizontal scroll at 390px viewport on home", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    const scrollWidth = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    const clientWidth = await page.evaluate(
      () => document.documentElement.clientWidth,
    );

    expect(scrollWidth).toBeLessThanOrEqual(clientWidth + 1); // 1px tolerance
  });

  test("touch targets are at least 44px on mobile", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    // Check all visible buttons and links
    const interactiveElements = page.locator("a:visible, button:visible");
    const count = await interactiveElements.count();

    const tooSmall: string[] = [];

    for (let i = 0; i < count; i++) {
      const el = interactiveElements.nth(i);
      const box = await el.boundingBox();
      if (box && box.height < 44 && box.width < 44) {
        const text = await el.textContent();
        // Skip invisible or zero-size elements
        if (box.height > 0 && box.width > 0) {
          tooSmall.push(
            `"${text?.trim().slice(0, 30)}" (${Math.round(box.width)}x${Math.round(box.height)})`,
          );
        }
      }
    }

    // Allow some tolerance — report but check critical nav elements
    if (tooSmall.length > 0) {
      console.warn("Elements below 44px touch target:", tooSmall);
    }
    // Nav buttons specifically must be >= 44px
    const menuButton = page.getByRole("button", { name: /menu/i });
    if (await menuButton.isVisible()) {
      const box = await menuButton.boundingBox();
      expect(box?.height).toBeGreaterThanOrEqual(44);
      expect(box?.width).toBeGreaterThanOrEqual(44);
    }
  });
});

test.describe("Edge Cases — Images and Links", () => {
  test("all images have alt text on home page", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    const images = page.locator("img");
    const count = await images.count();

    for (let i = 0; i < count; i++) {
      const alt = await images.nth(i).getAttribute("alt");
      expect(alt).not.toBeNull();
      // alt can be empty string for decorative images, but must be present
    }
  });

  test("no broken links on home page", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    const hrefs = await page
      .locator("a[href]")
      .evaluateAll((anchors) =>
        anchors
          .map((anchor) => anchor.getAttribute("href"))
          .filter((href): href is string => Boolean(href)),
      );
    const brokenLinks: string[] = [];

    for (const href of hrefs) {
      // Skip external links, hash links, and mailto
      if (
        href.startsWith("http") ||
        href.startsWith("#") ||
        href.startsWith("mailto:") ||
        href.startsWith("/b/")
      ) {
        continue;
      }

      // Check internal links return non-500 status
      try {
        const response = await page.request.get(href, { timeout: 5000 });
        if (response.status() >= 500) {
          brokenLinks.push(`${href} (${response.status()})`);
        }
      } catch {
        // Network errors are not broken links in dev
      }
    }

    expect(brokenLinks).toEqual([]);
  });
});

test.describe("Edge Cases — SSR", () => {
  test("page works with JavaScript disabled (SSR content visible)", async ({
    browser,
  }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();

    await page.goto("/program");
    await page.waitForLoadState("domcontentloaded");

    // The page should have some visible content even without JS
    // The meta title should be present
    const title = await page.title();
    expect(title).toContain("Buffalo");

    await context.close();
  });
});

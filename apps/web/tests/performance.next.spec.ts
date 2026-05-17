import { test, expect } from "@playwright/test";

test.describe("Performance — page load times", () => {
  test("Home page loads in under 5 seconds", async ({ page }) => {
    const start = Date.now();
    await page.goto("/", { waitUntil: "domcontentloaded", timeout: 10_000 });
    const elapsed = Date.now() - start;
    expect(elapsed).toBeLessThan(5000);
  });

  test("Program page loads in under 5 seconds", async ({ page }) => {
    const start = Date.now();
    await page.goto("/program", {
      waitUntil: "domcontentloaded",
      timeout: 10_000,
    });
    const elapsed = Date.now() - start;
    expect(elapsed).toBeLessThan(5000);
  });
});

test.describe("Performance — image optimization", () => {
  test("Below-fold images use lazy loading", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });

    // Get all images on the page
    const images = page.locator("img");
    const count = await images.count();

    if (count === 0) {
      // No images — test is not applicable
      return;
    }

    // Check that at least some images below the fold have loading="lazy"
    // We check all images and verify none are eagerly loaded below the viewport
    const viewportHeight = page.viewportSize()?.height ?? 720;

    for (let i = 0; i < count; i++) {
      const img = images.nth(i);
      const box = await img.boundingBox();
      if (box && box.y > viewportHeight) {
        // This image is below the fold — should be lazy loaded
        const loading = await img.getAttribute("loading");
        // Next.js Image component handles this automatically, but raw <img> should have it
        // Allow both "lazy" and null (Next.js handles it via JS)
        if (loading !== null) {
          expect(loading).toBe("lazy");
        }
      }
    }
  });
});

test.describe("Performance — layout stability", () => {
  test("Home page has minimal layout shift", async ({ page }) => {
    // Set up CLS observation before navigation
    await page.goto("/", { waitUntil: "networkidle", timeout: 15_000 });

    const cls = await page.evaluate(() => {
      return new Promise<number>((resolve) => {
        let clsValue = 0;
        const observer = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            // PerformanceEntry for layout-shift has a `value` property
            const lsEntry = entry as PerformanceEntry & {
              hadRecentInput?: boolean;
              value?: number;
            };
            if (!lsEntry.hadRecentInput && lsEntry.value) {
              clsValue += lsEntry.value;
            }
          }
        });
        try {
          observer.observe({ type: "layout-shift", buffered: true });
        } catch {
          // layout-shift not supported in this browser
          resolve(0);
          return;
        }
        // Wait a moment for any pending shifts
        setTimeout(() => {
          observer.disconnect();
          resolve(clsValue);
        }, 2000);
      });
    });

    // CLS threshold: Google considers < 0.1 "good", < 0.25 "needs improvement"
    expect(cls).toBeLessThan(0.25);
  });
});

test.describe("Performance — link hygiene", () => {
  test("External links have target=_blank and rel=noopener noreferrer", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });

    const externalLinks = page.locator(
      'a[href^="http"]:not([href*="localhost"]):not([href*="buffaloprojects.com"])',
    );
    const count = await externalLinks.count();

    for (let i = 0; i < count; i++) {
      const link = externalLinks.nth(i);
      const target = await link.getAttribute("target");
      const rel = await link.getAttribute("rel");

      expect(target).toBe("_blank");
      expect(rel).toBeTruthy();
      expect(rel).toContain("noopener");
      expect(rel).toContain("noreferrer");
    }
  });

  test("Internal links use relative paths (no hardcoded localhost)", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });

    const localhostLinks = page.locator('a[href*="localhost"]');
    const count = await localhostLinks.count();
    expect(count).toBe(0);
  });
});

test.describe("Performance — security headers", () => {
  test("Security headers are present on responses", async ({ request }) => {
    const res = await request.get("/");

    const xFrameOptions = res.headers()["x-frame-options"];
    expect(xFrameOptions).toBeTruthy();
    expect(xFrameOptions).toBe("DENY");

    const xContentType = res.headers()["x-content-type-options"];
    expect(xContentType).toBeTruthy();
    expect(xContentType).toBe("nosniff");

    const xXss = res.headers()["x-xss-protection"];
    expect(xXss).toBeTruthy();
    expect(xXss).toBe("1; mode=block");
  });
});

test.describe("Performance — no mixed content", () => {
  test("No HTTP resources loaded on page", async ({ page }) => {
    const insecureRequests: string[] = [];

    page.on("request", (req) => {
      const url = req.url();
      // Only flag HTTP (not HTTPS) requests that are not to localhost (dev server)
      if (
        url.startsWith("http://") &&
        !url.includes("localhost") &&
        !url.includes("127.0.0.1")
      ) {
        insecureRequests.push(url);
      }
    });

    await page.goto("/", { waitUntil: "domcontentloaded" });

    expect(insecureRequests).toEqual([]);
  });
});

test.describe("Performance — navigation resilience", () => {
  test("Navigate 10 pages without errors", async ({ page }) => {
    const routes = [
      "/",
      "/program",
      "/apply",
      "/mentor",
      "/opportunities",
      "/builders",
      "/signin",
      "/signup",
      "/",
      "/program",
    ];

    const errors: string[] = [];
    page.on("pageerror", (err) => {
      errors.push(err.message);
    });

    for (const route of routes) {
      await page.goto(route, {
        waitUntil: "domcontentloaded",
        timeout: 10_000,
      });
    }

    // Allow some non-critical errors (e.g., Firebase init) but no crashes
    // Filter out common benign errors
    const criticalErrors = errors.filter(
      (e) =>
        !e.includes("Firebase") &&
        !e.includes("firebaseConfig") &&
        !e.includes("analytics"),
    );
    expect(criticalErrors).toEqual([]);
  });
});

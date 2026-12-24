import { test, expect } from "@playwright/test";

test.describe("Public pages — link hygiene", () => {
  test("External links open a new tab and send no referrer", async ({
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
      // noreferrer also means noopener.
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

test.describe("Public pages — security headers", () => {
  test("Security headers are present on responses", async ({ request }) => {
    const res = await request.get("/");

    const xFrameOptions = res.headers()["x-frame-options"];
    expect(xFrameOptions).toBeTruthy();
    expect(xFrameOptions).toBe("DENY");

    const xContentType = res.headers()["x-content-type-options"];
    expect(xContentType).toBeTruthy();
    expect(xContentType).toBe("nosniff");

    // The legacy XSS auditor header is gone on purpose; CSP covers it.
    expect(res.headers()["x-xss-protection"]).toBeUndefined();
  });
});

test.describe("Public pages — no mixed content", () => {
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

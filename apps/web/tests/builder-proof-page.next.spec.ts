import { test, expect } from "@playwright/test";

test.describe(
  "Builder project page — /b/[handle]",
  { tag: "@emulator" },
  () => {
    test("a nonexistent public record returns the real not-found surface", async ({
      page,
    }) => {
      const response = await page.goto("/b/nonexistent-handle-xyz-999", {
        waitUntil: "domcontentloaded",
      });
      // No loading boundary streams ahead of the record, so the miss is a
      // real HTTP 404 rather than a 200 with a not-found body.
      expect(response?.status()).toBe(404);
      expect(page.url()).not.toContain("/signin");
      await page.waitForLoadState("networkidle");
      await expect(page.getByText("404")).toBeVisible();
      await expect(
        page.getByRole("heading", { name: "This link does not go anywhere." }),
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
    });
  },
);

test.describe(
  "Builder project page — seeded public record",
  { tag: "@emulator" },
  () => {
    const seededHandle = "dev-builder";

    async function openSeededBuilder(page: import("@playwright/test").Page) {
      const response = await page.goto(`/b/${seededHandle}`, {
        waitUntil: "domcontentloaded",
      });
      expect(response?.status()).toBeLessThan(400);
      await expect(page.locator("h1").first()).toBeVisible({
        timeout: 20_000,
      });
    }

    test("shows the builder identity", async ({ page }) => {
      await openSeededBuilder(page);
      await expect(page.locator("h1").first()).toContainText("Dev");
    });

    test("shows the builder mode and milestones", async ({ page }) => {
      await openSeededBuilder(page);
      await expect(page.getByText("Builder", { exact: true })).toBeVisible();
      await expect(
        page.getByText("PuckTracker", { exact: true }),
      ).toBeVisible();
    });

    test("publishes valid structured metadata", async ({ page }) => {
      await openSeededBuilder(page);
      const jsonLd = page.locator('script[type="application/ld+json"]');
      await expect(jsonLd).toBeAttached();
      const content = await jsonLd.textContent();
      expect(content).toBeTruthy();
      const parsed = JSON.parse(content!);
      expect(parsed["@context"]).toBe("https://schema.org");
      expect(parsed["@type"]).toBe("ProfilePage");
      expect(parsed.mainEntity?.name).toBeTruthy();
    });

    test("publishes social metadata and a share action", async ({ page }) => {
      await openSeededBuilder(page);
      await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
        "content",
        /Buffalo/,
      );
      await expect(
        page.locator('meta[property="og:description"]'),
      ).toHaveAttribute("content", /.+/);
      await expect(
        page.getByRole("button", { name: /share|copy/i }),
      ).toBeVisible();
    });
  },
);

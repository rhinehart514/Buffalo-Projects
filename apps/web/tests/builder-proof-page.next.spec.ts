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

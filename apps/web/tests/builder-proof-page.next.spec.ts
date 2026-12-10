import { test, expect } from "@playwright/test";

test.describe(
  "Builder addresses — /b/[handle] and /b/[handle]/[project]",
  { tag: "@emulator" },
  () => {
    test("a builder's page is Your projects, whoever's handle it names", async ({
      page,
    }) => {
      await page.goto("/b/nonexistent-handle-xyz-999", {
        waitUntil: "domcontentloaded",
      });
      expect(new URL(page.url()).pathname).toBe("/projects");
    });

    test("a project's address asks a signed-out reader to sign in and come back", async ({
      page,
    }) => {
      await page.goto("/b/nonexistent-handle-xyz-999/p1", {
        waitUntil: "domcontentloaded",
      });
      const url = new URL(page.url());
      expect(url.pathname).toBe("/signin");
      expect(url.searchParams.get("redirect")).toBe(
        "/b/nonexistent-handle-xyz-999/p1",
      );
    });
  },
);

import { expect, test } from "@playwright/test";
import { getViolations, injectAxe } from "axe-playwright";

const WCAG_RULES = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

const surfaces = [
  "/app",
  "/app/dev-proj-public",
  "/app/settings",
  "/manage",
  "/manage/organizations/organization%3Abuffalo-test",
  "/manage/cohorts/cohort%3Abuffalo-test",
  "/manage/spaces/space%3Abuffalo-test",
] as const;

test.describe("signed-in accessibility sweep", { tag: "@emulator" }, () => {
  test.setTimeout(180_000);

  test("seeded builder and organizer screens meet WCAG A/AA", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/signin?redirect=%2Fapp", {
      waitUntil: "domcontentloaded",
    });
    await page.locator("#email").fill("dev@buffaloprojects.test");
    await page.locator("#password").fill("BuffaloDev1");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page).toHaveURL(/\/app(?:$|\?)/, { timeout: 30_000 });

    for (const path of surfaces) {
      await page.goto(path, { waitUntil: "domcontentloaded" });
      await expect.poll(() => new URL(page.url()).pathname).toBe(path);
      await expect(page.locator("#main-content")).toBeVisible({
        timeout: 30_000,
      });
      await expect(page.getByText("Loading your work…")).toBeHidden();
      await page.evaluate(() => document.fonts.ready);
      await injectAxe(page);
      const violations = await getViolations(page, "#main-content", {
        runOnly: WCAG_RULES,
      });
      expect(
        violations.map((v) => ({
          id: v.id,
          impact: v.impact,
          nodes: v.nodes.map((n) => n.target),
        })),
        `axe violations on ${path}`,
      ).toEqual([]);
    }
  });
});

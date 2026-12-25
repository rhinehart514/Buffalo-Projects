import { expect, test } from "@playwright/test";
import { getViolations, injectAxe } from "axe-playwright";

import { signInWithPassword } from "./support/signIn";

const WCAG_RULES = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

const surfaces = ["/projects", "/saved", "/app/settings"] as const;

test.describe("signed-in accessibility sweep", { tag: "@emulator" }, () => {
  test.setTimeout(180_000);

  test("a signed-in builder's screens meet WCAG A/AA", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await signInWithPassword(
      page,
      { email: "dev@buffaloprojects.test", password: "BuffaloDev1" },
      "/signin?redirect=%2Fapp",
    );
    await expect(page).toHaveURL(/\/projects$/u, { timeout: 30_000 });

    for (const path of surfaces) {
      await page.goto(path, { waitUntil: "domcontentloaded" });
      await expect(page).toHaveURL(new RegExp(`${path}$`, "u"));
      await expect(page.locator("#main-content")).toBeVisible({
        timeout: 30_000,
      });
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible({
        timeout: 30_000,
      });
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

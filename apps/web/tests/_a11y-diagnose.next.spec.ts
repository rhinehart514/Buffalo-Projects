import { test } from "@playwright/test";
import { injectAxe, getViolations } from "axe-playwright";

const surfaces = [
  "/",
  "/signin",
  "/signup",
  "/developers",
  "/join",
  "/design",
  "/b/dev-builder",
];

for (const path of surfaces) {
  test(`diagnose ${path}`, async ({ page }) => {
    await page.goto(path, { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("load").catch(() => {});
    await page.waitForTimeout(1200);
    // Ensure dark theme class is applied (next-themes adds it client-side).
    await page
      .waitForFunction(
        () => document.documentElement.classList.contains("dark"),
        undefined,
        { timeout: 5000 },
      )
      .catch(() => {});
    await injectAxe(page);
    const violations = await getViolations(page, undefined, {
      runOnly: ["wcag2a", "wcag2aa"],
    });
    const out = violations.map((v) => ({
      id: v.id,
      impact: v.impact,
      nodes: v.nodes.map((n) => ({
        target: n.target,
        html: n.html.slice(0, 200),
        failureSummary: n.failureSummary,
      })),
    }));
    console.log(`\n##### ${path} #####\n` + JSON.stringify(out, null, 2));
  });
}

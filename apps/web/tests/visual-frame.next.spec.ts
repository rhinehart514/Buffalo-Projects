import { test, expect } from "@playwright/test";

/*
 * Pixel baselines for the frame every page shares: the page bar of each
 * layout and the sidebar, at the four widths DESIGN.md names. Only the parts
 * that never change with the data: counts, times and dates are masked, so a
 * daily refresh never fails it and a font, spacing or edge change always does.
 * Whole pages are not baselined: their rows change every refresh.
 *
 * Baselines are Linux renders (CI runs ubuntu-24.04). Regenerate them with
 * the Playwright image, never from a Mac:
 *   docker run --rm --network host -v "$PWD":/w -w /w/apps/web \
 *     mcr.microsoft.com/playwright:v1.58.2-noble \
 *     npx playwright test tests/visual-frame.next.spec.ts --update-snapshots
 */

const LAYOUTS = [
  { name: "index-jobs", path: "/jobs" },
  { name: "index-events", path: "/events" },
  { name: "index-funding", path: "/funding" },
  { name: "index-organizations", path: "/organizations" },
  { name: "read-about", path: "/about" },
] as const;

const WIDTHS = [390, 1440, 1920, 2560] as const;

/** What changes with the data or the clock. */
const VOLATILE = [
  "[data-page-cover] dl",
  "[data-page-cover] [aria-live]",
  "time",
  "nav [data-count]",
];

for (const width of WIDTHS) {
  test.describe(`frame at ${width}px`, () => {
    test.skip(process.platform !== "linux", "the baselines are Linux renders");
    test.use({ viewport: { width, height: 900 } });
    test.setTimeout(120_000);

    for (const { name, path } of LAYOUTS) {
      test(`${name} page bar`, async ({ page }) => {
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.goto(path, { waitUntil: "load" });
        await page.evaluate(() => document.fonts.ready);
        const bar = page.locator("[data-page-cover]").first();
        await expect(bar).toBeVisible({ timeout: 60_000 });
        await expect(bar).toHaveScreenshot(`${name}-bar-${width}.png`, {
          animations: "disabled",
          caret: "hide",
          mask: VOLATILE.map((selector) => page.locator(selector)),
          maxDiffPixelRatio: 0.01,
        });
      });
    }
  });
}

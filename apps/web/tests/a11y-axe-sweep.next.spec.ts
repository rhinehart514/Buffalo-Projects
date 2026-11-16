import { test, expect, type Page } from "@playwright/test";
import { injectAxe, getViolations } from "axe-playwright";

/**
 * Cross-cutting accessibility sweep.
 *
 * Scans the public product surfaces with axe-core for WCAG 2.1 A + AA
 * violations and fails on any. Emulator-backed record and authenticated
 * coverage lives in the explicitly gated emulator E2E command.
 */

const WCAG_RULES = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

// Dev-server routes JIT-compile on first hit; give each surface room to
// compile, stream, settle fonts, and run axe before asserting.
test.setTimeout(90_000);

/**
 * Wait for the page to settle and the route to finish streaming, then
 * run axe scoped to WCAG A/AA. Returns a compact violation report.
 */
async function waitForSettledSurface(page: Page, path: string) {
  switch (path) {
    case "/":
      await expect(
        page.locator('[data-bp-map-shell][data-hydrated="true"]'),
      ).toBeVisible({ timeout: 15_000 });
      break;
    case "/join":
      await expect(page).toHaveURL(/\/open-cohort$/);
      await expect(
        page.locator('article[data-material="cohort"]'),
      ).toBeVisible();
      await expect(
        page.getByRole("heading", {
          name: "Find your people.",
        }),
      ).toBeVisible();
      break;
    case "/signin":
      // The door: one email field, opened and ready.
      await expect(
        page.getByRole("textbox", { name: "Email address" }),
      ).toBeVisible();
      break;
    case "/signup":
      // /signup is a streamed server redirect into the email door. Wait
      // for its canonical document and field before injecting axe; otherwise
      // the pending navigation can destroy axe's execution context.
      await expect(page).toHaveURL(/\/join\?start=account$/);
      await expect(
        page.getByRole("heading", {
          name: "Start with your email.",
          exact: true,
        }),
      ).toBeVisible();
      await expect(
        page.getByRole("textbox", { name: "Email address" }),
      ).toBeVisible();
      break;
  }

  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1000);
}

async function scan(page: Page, path: string) {
  // Audit the settled visual state. Entrance opacity can otherwise make axe
  // sample an intentionally transient, partially transparent frame.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForLoadState("load");
  await waitForSettledSurface(page, path);

  await injectAxe(page);
  const violations = await getViolations(page, undefined, {
    runOnly: WCAG_RULES,
  });
  return violations.map((v) => ({
    id: v.id,
    impact: v.impact,
    help: v.help,
    nodes: v.nodes.map((n) => ({
      target: n.target,
      html: n.html.slice(0, 240),
      failureSummary: n.failureSummary,
    })),
  }));
}

function assertClean(path: string, report: Awaited<ReturnType<typeof scan>>) {
  if (report.length > 0) {
    console.log(
      `\n##### axe violations on ${path} #####\n` +
        JSON.stringify(report, null, 2),
    );
  }
  expect(report, `axe violations on ${path}`).toEqual([]);
}

// ─── Public surfaces — no auth needed ──────────────────────────────────
const publicSurfaces = [
  "/",
  "/about",
  "/cohorts/interest",
  "/developers",
  "/early-access",
  "/events",
  "/field",
  "/guides/ai-events-buffalo",
  "/guides/buffalo-jobs",
  "/guides/learn-ai-buffalo",
  "/guides/wny-ai-resources",
  "/jobs",
  "/jobs/employer/bechamo",
  "/jobs/sector/manufacturing",
  "/join",
  "/legal/privacy",
  "/legal/terms",
  "/methodology/jobs-and-events",
  "/new-this-week",
  "/organizations",
  "/organizations/add",
  "/reports/buffalo-jobs",
  "/reports/buffalo-jobs/2026-09",
  "/signin",
  "/signup",
  "/spaces",
  "/spaces/469-franklin",
  "/spaces/register",
  "/this-route-does-not-exist",
];

for (const path of publicSurfaces) {
  test(`a11y: ${path}`, async ({ page }) => {
    await page.goto(path, { waitUntil: "domcontentloaded" });
    assertClean(path, await scan(page, path));
  });
}

// Detail pages come from the published snapshots, so pick one of each from a
// live index instead of pinning records that the daily refresh can remove.
// Organizations come from their directory: the hourly sitemap is prerendered
// at build time, where the Organization store is unreachable and the sitemap
// deliberately omits Organizations rather than guess from derived listings.
const detailPatterns = [
  {
    name: "job detail",
    index: "/sitemap.xml",
    pattern: /^\/jobs\/(?!employer\/|sector\/|location\/)[^/]+$/,
  },
  { name: "event detail", index: "/sitemap.xml", pattern: /^\/events\/[^/]+$/ },
  {
    name: "organization profile",
    index: "/organizations",
    pattern: /^\/organizations\/(?!add$)[^/]+$/,
  },
];

for (const { name, index, pattern } of detailPatterns) {
  test(`a11y: ${name}`, async ({ page, request }) => {
    const body = await (await request.get(index)).text();
    const path = [...body.matchAll(/<loc>([^<]+)<\/loc>|href="(\/[^"]+)"/g)]
      .map(([, loc, href]) => (loc ? new URL(loc).pathname : href!))
      .find((candidate) => pattern.test(candidate));
    expect(path, `${index} lists a ${name}`).toBeDefined();
    await page.goto(path!, { waitUntil: "domcontentloaded" });
    assertClean(path!, await scan(page, path!));
  });
}

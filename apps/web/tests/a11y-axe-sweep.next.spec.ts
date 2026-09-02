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
 * Wait for the dark theme to settle and the route to finish streaming, then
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
          name: "A free working room in Buffalo.",
        }),
      ).toBeVisible();
      break;
    case "/design":
      await expect(
        page.locator('[data-ui-foundation="buffalo-workbench"]'),
      ).toBeVisible();
      await expect(
        page.getByRole("heading", {
          name: "Run the journeys that define the system.",
        }),
      ).toBeVisible();
      break;
    case "/signin":
      await expect(page.locator("#email")).toBeVisible();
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
  // Public routes intentionally render in the light reading register. Wait
  // for their semantic settled state rather than a theme class or a timer.
  await page.waitForFunction(
    () =>
      getComputedStyle(document.querySelector(".bp-system") ?? document.body)
        .getPropertyValue("--bp-text")
        .trim() === "#102a36",
    undefined,
    { timeout: 15_000 },
  );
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
const publicSurfaces: Array<{ path: string; name: string }> = [
  { path: "/", name: "landing" },
  { path: "/design", name: "design showcase" },
  { path: "/join", name: "join (wow)" },
  { path: "/signin", name: "signin" },
];

for (const { path, name } of publicSurfaces) {
  test(`a11y: ${name} (${path})`, async ({ page }) => {
    await page.goto(path, { waitUntil: "domcontentloaded" });
    assertClean(path, await scan(page, path));
  });
}

test("a11y: design library conditional interaction states", async ({
  page,
}) => {
  await page.goto("/design", { waitUntil: "networkidle" });

  await page.getByRole("tab", { name: "States", exact: true }).click();
  await expect(
    page.getByRole("tab", { name: "States", exact: true }),
  ).toHaveAttribute("aria-selected", "true");

  await page
    .getByRole("button", { name: "Loading", exact: true })
    .first()
    .click();
  await expect(page.locator('[data-tone="active"]')).toBeVisible();
  assertClean("/design (loading)", await scan(page, "/design"));

  await page
    .getByRole("button", { name: "Error", exact: true })
    .first()
    .click();
  await expect(page.locator('[data-tone="danger"]')).toBeVisible();
  assertClean("/design (error)", await scan(page, "/design"));

  await page
    .getByRole("button", { name: "Permission limited", exact: true })
    .first()
    .click();
  await expect(
    page.getByText("Private project context stays private", { exact: true }),
  ).toBeVisible();
  assertClean("/design (permission limited)", await scan(page, "/design"));
});

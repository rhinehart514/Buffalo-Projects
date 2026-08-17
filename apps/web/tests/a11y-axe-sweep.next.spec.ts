import { test, expect, type Page } from "@playwright/test";
import { injectAxe, getViolations } from "axe-playwright";

/**
 * Cross-cutting accessibility sweep (TASK.md §5).
 *
 * Scans the key product surfaces with axe-core for WCAG 2.1 A + AA
 * violations and fails on any. Public surfaces run anywhere; the seeded
 * record (`/b/dev-builder`) and the authed hub (`/app`) need the emulator
 * + `pnpm seed:emulator` and are skipped otherwise so the suite still runs
 * green on a bare checkout.
 *
 * Run (full coverage):
 *   pnpm emulators (separate shell)
 *   pnpm seed:emulator
 *   NEXT_PUBLIC_FIREBASE_EMULATOR=1 pnpm dev:emulator (separate shell)
 *   pnpm exec playwright test tests/a11y-axe-sweep.next.spec.ts --project=chromium
 */

const EMULATOR_READY =
  (process.env.NEXT_PUBLIC_FIREBASE_EMULATOR || "").toString() === "1";

const SEEDED_PUBLIC_HANDLE = "dev-builder";

const WCAG_RULES = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

// Dev-server routes JIT-compile on first hit; give each surface room to
// compile, stream, settle fonts, and run axe before asserting.
test.setTimeout(90_000);

/**
 * Wait for the dark theme to settle and the route to finish streaming, then
 * run axe scoped to WCAG A/AA. Returns a compact violation report.
 */
async function scan(page: Page) {
  await page.waitForLoadState("load").catch(() => {});
  // next-themes resolves the (forced) dark class client-side; the SSR markup
  // already carries `dark`, but wait so contrast checks see final tokens.
  await page
    .waitForFunction(
      () => document.documentElement.classList.contains("dark"),
      undefined,
      { timeout: 5000 },
    )
    .catch(() => {});
  await page.evaluate(() => document.fonts.ready).catch(() => {});
  await page.waitForLoadState("networkidle").catch(() => {});
  // Conditional top-layer surfaces use a 200ms settle transition. Axe must
  // inspect the finished state rather than a partially transparent frame.
  await page.waitForTimeout(250);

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

async function signInAsDevBuilder(page: Page): Promise<void> {
  await page.goto("/signin", { waitUntil: "networkidle" });
  await page.getByLabel("Email").pressSequentially("dev@buffaloprojects.test");
  await page.getByLabel("Password").pressSequentially("BuffaloDev1");
  const signInButton = page.getByRole("button", { name: /sign in/i });
  await expect(signInButton).toBeEnabled();
  await signInButton.click();
  await expect(page).toHaveURL(/\/app/, { timeout: 20_000 });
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
    assertClean(path, await scan(page));
  });
}

test("a11y: design library conditional interaction states", async ({
  page,
}) => {
  await page.goto("/design", { waitUntil: "networkidle" });

  await page.getByRole("button", { name: "Working", exact: true }).click();
  await expect(page.locator('[data-workspace-view="working"]')).toBeVisible();
  assertClean("/design (working)", await scan(page));

  await page.getByRole("button", { name: "Result", exact: true }).click();
  await expect(page.locator('[data-workspace-view="result"]')).toBeVisible();
  assertClean("/design (result)", await scan(page));

  await page.getByRole("button", { name: "Context", exact: true }).click();
  await expect(
    page.getByRole("complementary", { name: "Relevant context" }),
  ).toBeHidden();
  assertClean("/design (context closed)", await scan(page));
});

// ─── Seeded public record — needs emulator + seed ──────────────────────
test.describe("a11y: seeded public record", () => {
  test.skip(
    !EMULATOR_READY,
    "Run with NEXT_PUBLIC_FIREBASE_EMULATOR=1 + seeded emulator (pnpm seed:emulator)",
  );

  test(`/b/${SEEDED_PUBLIC_HANDLE}`, async ({ page }) => {
    await page.goto(`/b/${SEEDED_PUBLIC_HANDLE}`, {
      waitUntil: "domcontentloaded",
    });
    assertClean(`/b/${SEEDED_PUBLIC_HANDLE}`, await scan(page));
  });
});

// ─── Authed hub — needs emulator + seeded login ────────────────────────
test.describe("a11y: authed hub", () => {
  test.skip(
    !EMULATOR_READY,
    "Run with NEXT_PUBLIC_FIREBASE_EMULATOR=1 + seeded emulator (pnpm seed:emulator)",
  );

  test("/app", async ({ page }) => {
    await signInAsDevBuilder(page);
    await page.goto("/app", { waitUntil: "domcontentloaded" });
    assertClean("/app", await scan(page));
  });
});

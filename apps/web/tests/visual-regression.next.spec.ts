/**
 * Visual-regression gate (STACK.md §5).
 *
 * Pixel-diff baselines for the /design showcase plus the three key surfaces:
 * the public record (/b/[handle]), the hub (/app), and /join. Drift fails the
 * build. The 28 behavioural specs + axe-playwright remain the floor; this is
 * the "is it still the same picture" gate on top.
 *
 * Tagged @visual so CI can run only the screenshot suite:
 *     pnpm playwright test --grep @visual
 *
 * Generate / update baselines (requires the app + emulators running):
 *     NEXT_PUBLIC_FIREBASE_EMULATOR=1 pnpm playwright test --grep @visual --update-snapshots
 *
 * Baselines are committed per-project (chromium / mobile) next to this file
 * under visual-regression.next.spec.ts-snapshots/. They must be regenerated
 * on the same OS/browser CI runs on, or the diff is meaningless — pin the
 * generating project (we standardise on the `chromium` project) in CI.
 *
 * Animations are disabled (`animations: "disabled"` finishes every CSS/Web
 * animation and freezes the rest) and reduced-motion is forced, so the calm
 * "Settle" motion never bleeds into a snapshot and causes flake. The record
 * also disables Lenis-style scroll reveals by forcing reduced motion.
 */
import { expect, test, type Page } from "@playwright/test";

const usingEmulator =
  (process.env.NEXT_PUBLIC_FIREBASE_EMULATOR || "").toString() === "1";

// The seeded dev builder published by scripts/seed-emulator.mjs:
// handle `dev-builder`, privacy `public`, with one public project + entries.
const SEEDED_PUBLIC_HANDLE = "dev-builder";

// A small, deliberate tolerance. Font hinting / sub-pixel AA differences
// across machines move a handful of pixels even with motion frozen; a true
// regression moves far more than this. Tightened per-snapshot where the
// surface is static.
const DEFAULT_DIFF_RATIO = 0.01;

/**
 * Force reduced motion and neutralise the few non-deterministic bits that
 * would otherwise make a full-page screenshot flake (caret blink, the auth
 * nav pill's hover state, any in-flight transition). `animations: "disabled"`
 * on the assertion itself handles CSS/WAAPI; this covers the rest.
 */
async function stabilize(page: Page): Promise<void> {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addStyleTag({
    content: `
      *, *::before, *::after {
        caret-color: transparent !important;
        scroll-behavior: auto !important;
      }
    `,
  });
  // Settle the layout: fonts loaded + no pending network.
  await page.evaluate(() => document.fonts.ready);
  await page.waitForLoadState("networkidle").catch(() => {});
}

/**
 * Sign in as the seeded dev builder. Mirrors the inline auth flow used by
 * mvp-proof-loop.next.spec.ts (no shared helper exists in this repo yet).
 */
async function signInAsDevBuilder(page: Page): Promise<void> {
  await page.goto("/signin", { waitUntil: "networkidle" });
  await page.getByLabel("Email").pressSequentially("dev@buffaloprojects.test");
  await page.getByLabel("Password").pressSequentially("BuffaloDev1");
  const signInButton = page.getByRole("button", { name: /sign in/i });
  await expect(signInButton).toBeEnabled();
  await signInButton.click();
  await expect(page).toHaveURL(/\/app/, { timeout: 20_000 });
}

// ─────────────────────────────────────────────────────────────────────
// Public surfaces — no auth, no emulator needed for the showcase.
// ─────────────────────────────────────────────────────────────────────

test.describe("Visual regression — public surfaces", { tag: "@visual" }, () => {
  test("/design showcase renders the documented system", async ({ page }) => {
    await page.goto("/design", { waitUntil: "networkidle" });
    await stabilize(page);
    // The showcase is fully static (token-rendered), so hold it tight.
    await expect(page).toHaveScreenshot("design-showcase.png", {
      fullPage: true,
      animations: "disabled",
      maxDiffPixelRatio: 0.005,
    });
  });

  test("/design/synthesis reveal set-piece", async ({ page }) => {
    await page.goto("/design/synthesis", { waitUntil: "networkidle" });
    await stabilize(page);
    // The reveal animates; with motion frozen it should rest at its final
    // composition (through-line + 3 true-value stats). Slightly looser to
    // absorb any settle end-state sub-pixel variance.
    await expect(page).toHaveScreenshot("design-synthesis.png", {
      fullPage: true,
      animations: "disabled",
      maxDiffPixelRatio: DEFAULT_DIFF_RATIO,
    });
  });

  test("/join — the work-paste entry", async ({ page }) => {
    await page.goto("/join", { waitUntil: "networkidle" });
    await stabilize(page);
    await expect(page).toHaveScreenshot("join.png", {
      fullPage: true,
      animations: "disabled",
      maxDiffPixelRatio: DEFAULT_DIFF_RATIO,
    });
  });
});

// ─────────────────────────────────────────────────────────────────────
// Seeded public record — needs the emulator + seeded `dev-builder`.
// ─────────────────────────────────────────────────────────────────────

test.describe(
  "Visual regression — seeded public record",
  { tag: "@visual" },
  () => {
    test.skip(
      !usingEmulator,
      "Run with NEXT_PUBLIC_FIREBASE_EMULATOR=1 + seeded emulator (pnpm seed:emulator)",
    );

    test("/b/[handle] public builder record", async ({ page }) => {
      const res = await page.goto(`/b/${SEEDED_PUBLIC_HANDLE}`, {
        waitUntil: "networkidle",
      });
      // Dynamic pages stay HTTP 200 even when not-found (Next streaming), so
      // assert real content rendered rather than trusting the status code.
      expect(res?.status()).toBeLessThan(400);
      await expect(page.locator("h1").first()).toBeVisible({ timeout: 20_000 });
      await stabilize(page);
      await expect(page).toHaveScreenshot("public-record.png", {
        fullPage: true,
        animations: "disabled",
        maxDiffPixelRatio: DEFAULT_DIFF_RATIO,
      });
    });
  },
);

// ─────────────────────────────────────────────────────────────────────
// Authed hub — needs the emulator + the seeded dev login.
// ─────────────────────────────────────────────────────────────────────

test.describe("Visual regression — authed hub", { tag: "@visual" }, () => {
  test.skip(
    !usingEmulator,
    "Run with NEXT_PUBLIC_FIREBASE_EMULATOR=1 + seeded emulator (pnpm seed:emulator)",
  );
  test.setTimeout(60_000);

  test("/app hub (project-centric workspace)", async ({ page }) => {
    await signInAsDevBuilder(page);
    await page.goto("/app", { waitUntil: "networkidle" });
    await expect(page.locator("main, h1").first()).toBeVisible({
      timeout: 20_000,
    });
    await stabilize(page);
    await expect(page).toHaveScreenshot("hub.png", {
      fullPage: true,
      animations: "disabled",
      // The hub carries the most live data (presence, timestamps); give it
      // the most headroom while still catching structural drift.
      maxDiffPixelRatio: 0.02,
    });
  });
});

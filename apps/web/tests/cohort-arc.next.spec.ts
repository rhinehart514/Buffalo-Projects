import { test, expect, type Page } from "@playwright/test";

/**
 * Cohort arc — the product's central loop, end to end.
 *
 *   apply (the /join "find your room" intake)  →  matched into a cohort  →
 *   the builder's member room (session + speaker + the room).
 *
 * The apply-entry tests are public and run anywhere. The matched member-room
 * test needs the emulator + `pnpm seed:emulator`, which now seeds an active
 * cohort with the dev builder as facilitator (see scripts/seed-emulator.mjs →
 * seedCohort), so the matched state is deterministic. Skipped on a bare
 * checkout so the suite still runs green without the emulator.
 */

const EMULATOR_READY =
  (process.env.NEXT_PUBLIC_FIREBASE_EMULATOR || "").toString() === "1";

async function signInAsDevBuilder(page: Page): Promise<void> {
  await page.goto("/signin", { waitUntil: "networkidle" });
  await page.getByLabel("Email").pressSequentially("dev@buffaloprojects.test");
  await page.getByLabel("Password").pressSequentially("BuffaloDev1");
  const signInButton = page.getByRole("button", { name: /sign in/i });
  await expect(signInButton).toBeEnabled();
  await signInButton.click();
  await expect(page).toHaveURL(/\/app/, { timeout: 20_000 });
}

// Dev-server routes JIT-compile on first hit; give the cohort surfaces room.
test.setTimeout(90_000);

// ─── 1. Apply entry: the cohort front door (public, no seed) ───────────
test.describe("Cohort arc — apply entry (/join)", () => {
  test("renders the 'Find your room' intake with the match-signal fields", async ({
    page,
  }) => {
    await page.goto("/join", { waitUntil: "domcontentloaded" });

    await expect(page.getByText(/find your room/i).first()).toBeVisible({
      timeout: 30_000,
    });
    await expect(
      page.getByPlaceholder(/an app, a hardware project/i),
    ).toBeVisible();
    await expect(
      page.getByPlaceholder(/where you'd want people building/i),
    ).toBeVisible();
    // Skill level is a real radiogroup, not a select.
    await expect(
      page.getByRole("radiogroup", { name: /skill level/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("radio", { name: "Some experience" }),
    ).toBeVisible();
    // The honest escape hatch stays present.
    await expect(page.getByText(/just build my record/i)).toBeVisible();
  });

  test("Continue is gated until the two load-bearing signals are filled", async ({
    page,
  }) => {
    await page.goto("/join", { waitUntil: "domcontentloaded" });
    await expect(page.getByText(/find your room/i).first()).toBeVisible({
      timeout: 30_000,
    });

    const cont = page.getByRole("button", { name: /^continue$/i });
    await expect(cont).toBeDisabled();

    await page
      .getByPlaceholder(/an app, a hardware project/i)
      .fill("A real-time rink-iPad heatmap app");
    // Only "building" filled — still gated on "stuck on".
    await expect(cont).toBeDisabled();

    await page
      .getByPlaceholder(/where you'd want people building/i)
      .fill("Keeping the live listeners cheap");
    await expect(cont).toBeEnabled();
  });
});

// ─── 2. Member room: the matched state (emulator + seeded cohort) ──────
test.describe("Cohort arc — member room (matched)", () => {
  test.skip(
    !EMULATOR_READY,
    "Run with NEXT_PUBLIC_FIREBASE_EMULATOR=1 + pnpm seed:emulator (seeds the dev cohort)",
  );

  test("the matched builder sees their room — cohort, next session, speaker, roommates", async ({
    page,
  }) => {
    await signInAsDevBuilder(page);
    await page.goto("/app", { waitUntil: "domcontentloaded" });

    // The cohort room loads client-side (useCohortContext), below the record.
    await expect(page.getByText("Buffalo · Summer 2026")).toBeVisible({
      timeout: 40_000,
    });
    await expect(page.getByText(/next session/i)).toBeVisible();
    // The weekly speaker who's done it — a real, named person.
    await expect(page.getByText("Dana Whitcomb")).toBeVisible();
    // The room, including the builder themselves.
    await expect(page.getByText(/the room/i).first()).toBeVisible();
    await expect(page.getByText(/\(You\)/)).toBeVisible();
  });
});

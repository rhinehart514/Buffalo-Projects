import { test, expect, type Page } from "@playwright/test";

/**
 * Cohort arc — the product's central loop, end to end.
 *
 *   apply (the /join cohort intake)  →  matched into a cohort  →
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
  // The form is server-rendered before React attaches its submit handler.
  // Waiting for network idle prevents a native GET /signin? submission on a
  // cold dev-server compile, which would bypass Firebase authentication.
  await page.goto("/signin", { waitUntil: "networkidle" });
  await page.getByLabel("Email").fill("dev@buffaloprojects.test");
  await page.getByLabel("Password").fill("BuffaloDev1");
  const signInButton = page.getByRole("button", { name: /sign in/i });
  await expect(signInButton).toBeEnabled();
  await signInButton.click();
  await expect(page).toHaveURL(/\/app/, { timeout: 90_000 });
}

// Dev-server routes JIT-compile on first hit; give the cohort surfaces room.
test.setTimeout(180_000);

// ─── 1. Apply entry: the cohort front door (public, no seed) ───────────
test.describe("Cohort arc — apply entry (/join)", () => {
  test("renders the cohort intake with the match-signal fields", async ({
    page,
  }) => {
    await page.goto("/join", { waitUntil: "domcontentloaded" });

    await expect(
      page.getByRole("heading", {
        name: /tell us what would make the room useful/i,
      }),
    ).toBeVisible({ timeout: 30_000 });
    await expect(
      page.getByPlaceholder(/a product, research project/i),
    ).toBeVisible();
    await expect(
      page.getByPlaceholder(/specific decision, skill, or next step/i),
    ).toBeVisible();
    await expect(
      page.getByRole("radiogroup", {
        name: /where are you with this build/i,
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("radio", { name: "Some experience" }),
    ).toBeVisible();
    await expect(page.getByLabel(/when can you reliably meet/i)).toBeVisible();
  });

  test("Continue is gated until the five matching signals are filled", async ({
    page,
  }) => {
    await page.goto("/join", { waitUntil: "domcontentloaded" });
    await expect(
      page.getByRole("heading", {
        name: /tell us what would make the room useful/i,
      }),
    ).toBeVisible({ timeout: 30_000 });

    const cont = page.getByRole("button", { name: /continue to contact/i });
    await expect(cont).toBeDisabled();

    await page
      .getByPlaceholder(/a product, research project/i)
      .fill("A real-time rink-iPad heatmap app");
    await expect(cont).toBeDisabled();

    await page
      .getByPlaceholder(/specific decision, skill, or next step/i)
      .fill("Keeping the live listeners cheap");
    await page
      .getByPlaceholder(/skill or direction you want to reach/i)
      .fill("Reliable realtime data modeling");
    await page
      .getByPlaceholder(/skill, experience, or perspective/i)
      .fill("Mobile interface prototyping");
    await expect(cont).toBeDisabled();

    await page
      .getByLabel(/when can you reliably meet/i)
      .fill("Weeknights after 6");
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

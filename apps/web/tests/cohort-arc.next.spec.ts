import { expect, test, type Page } from "@playwright/test";

/**
 * Compatibility coverage for the public Open Cohort interest route. Public
 * application entry is gone, while explicit invite/account handoffs remain.
 */

const EMULATOR_READY =
  (process.env.NEXT_PUBLIC_FIREBASE_EMULATOR || "").toString() === "1";

async function signInAsDevBuilder(page: Page): Promise<void> {
  await page.goto("/signin", { waitUntil: "networkidle" });
  await page.getByLabel("Email").fill("dev@buffaloprojects.test");
  await page.getByLabel("Password").fill("BuffaloDev1");
  const signInButton = page.getByRole("button", { name: /sign in/i });
  await expect(signInButton).toBeEnabled();
  await signInButton.click();
  await expect(page).toHaveURL(/\/app/, { timeout: 90_000 });
}

test.setTimeout(180_000);

test.describe("Open Cohort entry", () => {
  test("bare join and apply routes open the public interest page", async ({
    page,
  }) => {
    for (const path of ["/join", "/apply"]) {
      await page.goto(path, { waitUntil: "domcontentloaded" });
      expect(new URL(page.url()).pathname).toBe("/open-cohort");
      await expect(page.locator("#interest")).toBeVisible();
    }
  });

  test("explicit account handoffs still open account creation", async ({
    page,
  }) => {
    await page.goto("/join?start=account&redirect=%2Fapp", {
      waitUntil: "domcontentloaded",
    });

    await expect(
      page.getByRole("heading", { name: "Create your account" }),
    ).toBeVisible();
    await expect(
      page.getByText(/tell us what would make the room useful/i),
    ).toHaveCount(0);
  });
});

test.describe("Parked authenticated cohort bands", () => {
  test.skip(
    !EMULATOR_READY,
    "Run with NEXT_PUBLIC_FIREBASE_EMULATOR=1 + pnpm seed:emulator",
  );

  test("legacy cohort data is not rendered in the app home", async ({
    page,
  }) => {
    await signInAsDevBuilder(page);
    await page.goto("/app", { waitUntil: "domcontentloaded" });

    await expect(page.getByText("Where your work is at")).toBeVisible({
      timeout: 40_000,
    });
    await expect(page.getByLabel("Your cohort")).toHaveCount(0);
    await expect(page.getByText("Buffalo · Summer 2026")).toHaveCount(0);
  });
});

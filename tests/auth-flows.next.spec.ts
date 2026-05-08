import { test, expect } from "@playwright/test";

const HYDRATION_PATTERN =
  /hydration|hydrating|did not match|text content does not match|server rendered html/i;

test.describe("Auth pages (Next)", () => {
  test("Sign in screen renders form controls", async ({ page }) => {
    await page.goto("/signin");
    await expect(page.getByRole("heading", { name: /sign in/i })).toBeVisible();

    const email = page
      .getByLabel(/email/i)
      .or(page.locator('input[type="email"]'));
    const password = page
      .getByLabel(/password/i)
      .or(page.locator('input[type="password"]'));
    await expect(email).toBeVisible();
    await expect(password).toBeVisible();
  });

  test("Sign in screen does not hydrate against persisted auth nav state", async ({
    page,
  }) => {
    const hydrationMessages: string[] = [];
    page.on("console", (message) => {
      const text = message.text();
      if (HYDRATION_PATTERN.test(text)) {
        hydrationMessages.push(text);
      }
    });
    page.on("pageerror", (error) => {
      if (HYDRATION_PATTERN.test(error.message)) {
        hydrationMessages.push(error.message);
      }
    });

    await page.goto("/offline", { waitUntil: "domcontentloaded" });
    await page.evaluate(() => {
      localStorage.setItem(
        "auth-storage",
        JSON.stringify({
          state: {
            user: { uid: "test-user", email: "builder@example.com" },
            builderHandle: "test-builder",
            builderMode: "cohort",
            mentorMode: false,
          },
          version: 0,
        }),
      );
    });

    await page.goto("/signin", { waitUntil: "domcontentloaded" });

    await expect(
      page.getByRole("heading", { name: "Return to your page." }),
    ).toBeVisible();
    expect(hydrationMessages).toEqual([]);
  });

  test("Live sign in (skipped unless creds)", async ({ page }) => {
    test.skip(
      !process.env.E2E_EMAIL || !process.env.E2E_PASSWORD,
      "Requires E2E_EMAIL/E2E_PASSWORD to run live sign-in",
    );

    await page.goto("/signin");
    await page.fill('input[type="email"]', process.env.E2E_EMAIL!);
    await page.fill('input[type="password"]', process.env.E2E_PASSWORD!);
    await page.getByRole("button", { name: /sign in/i }).click();
    await expect(page).toHaveURL(/\/(studio|project)\//, { timeout: 20_000 });
  });
});

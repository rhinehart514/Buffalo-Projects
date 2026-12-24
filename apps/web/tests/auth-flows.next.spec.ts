import { test, expect } from "@playwright/test";

const HYDRATION_PATTERN =
  /hydration|hydrating|did not match|text content does not match|server rendered html/i;

test.describe("Auth pages (Next)", () => {
  test("LinkedIn sign-in carries the requested work destination", async ({
    page,
  }) => {
    let requestedPath = "";
    await page.route("**/api/auth/linkedin?*", async (route) => {
      requestedPath =
        new URL(route.request().url()).searchParams.get("redirect") ?? "";
      await route.fulfill({
        status: 200,
        body: "OAuth start intercepted for local verification.",
      });
    });
    await page.goto("/signin?redirect=%2Fapp", {
      waitUntil: "domcontentloaded",
    });
    await expect(
      page.getByRole("link", { name: "Continue with GitHub" }),
    ).toBeVisible();
    await page.getByRole("link", { name: "Continue with LinkedIn" }).click();
    await expect.poll(() => requestedPath).toBe("/app");
  });

  test("Sign in screen is the GitHub door with email, LinkedIn and password options", async ({
    page,
  }) => {
    await page.goto("/signin");
    await expect(
      page.getByRole("heading", { name: "Sign in or start a project." }),
    ).toBeVisible();

    // GitHub is the door: a plain link to the OAuth start.
    await expect(
      page.getByRole("link", { name: "Continue with GitHub" }),
    ).toHaveAttribute("href", "/api/auth/github");

    // Email is one click away: the action opens the field and its send button.
    await page.getByRole("button", { name: "Continue with email" }).click();
    const email = page.getByRole("textbox", { name: "Email address" });
    await expect(email).toBeVisible();
    await expect(email).toHaveAttribute("type", "email");
    await expect(page.getByRole("button", { name: "Send link" })).toBeEnabled();

    // A bad address is refused in place, before any link is requested.
    await email.fill("not-an-email");
    await page.getByRole("button", { name: "Send link" }).click();
    await expect(page.locator("form p[role='alert']")).toHaveText(
      "That doesn't look like an email.",
    );

    // LinkedIn is a plain link to the OAuth start.
    await expect(
      page.getByRole("link", { name: "Continue with LinkedIn" }),
    ).toHaveAttribute("href", "/api/auth/linkedin");

    // The password form stays closed until asked for.
    const usePassword = page.getByRole("button", { name: "Use a password" });
    await expect(usePassword).toHaveAttribute("aria-expanded", "false");
    await expect(page.getByLabel("Password", { exact: true })).toHaveCount(0);
    await usePassword.click();
    // The same toggle now offers the way back, still marked open.
    const emailInstead = page.getByRole("button", {
      name: "Email me a link instead",
    });
    await expect(emailInstead).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
    // One email field, never a second one under the first.
    await expect(page.locator('input[type="email"]')).toHaveCount(1);
    await expect(
      page
        .locator("#main-content")
        .getByRole("button", { name: "Sign in", exact: true }),
    ).toBeVisible();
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

    await page.goto("/signin", { waitUntil: "domcontentloaded" });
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
      page.getByRole("heading", { name: "Sign in or start a project." }),
    ).toBeVisible();
    expect(hydrationMessages).toEqual([]);
  });
});

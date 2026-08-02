import { expect, test } from "@playwright/test";

const HYDRATION_PATTERN =
  /hydration|hydrating|did not match|text content does not match|server rendered html/i;

test.describe("Public Pages — Home", () => {
  test("loads without errors and leads with the Buffalo Projects mission", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.goto("/", { waitUntil: "domcontentloaded" });

    const h1 = page.locator("h1").first();
    await expect(h1).toBeVisible({ timeout: 15000 });
    await expect(h1).toContainText("Build in Buffalo. Find your people.");
    await expect(
      page.getByText(/469 Franklin Makerspace/i).first(),
    ).toBeVisible();
    await expect(
      page
        .getByRole("link", { name: "Register interest", exact: true })
        .first(),
    ).toBeVisible();
    await expect(page.getByText(/active cohort/i)).toHaveCount(0);
    await expect(page.getByText(/selected/i)).toHaveCount(0);
    await expect(page.getByText(/virtual/i)).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("does not blank or hydrate mismatch with persisted auth state", async ({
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

    await page.goto("/", { waitUntil: "domcontentloaded" });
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

    await page.goto("/", { waitUntil: "domcontentloaded" });

    await expect(page.locator("h1").first()).toContainText(
      "Build in Buffalo. Find your people.",
    );
    expect(hydrationMessages).toEqual([]);
  });
});

test.describe("Public Pages — Developers", () => {
  test("labels tooling as an existing-account reference", async ({ page }) => {
    await page.goto("/developers", { waitUntil: "domcontentloaded" });

    await expect(page.locator("h1")).toContainText("existing accounts");
    await expect(page.getByText("On this page")).toBeVisible();
    await expect(page.locator("#mcp-tools")).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      /noindex/,
    );
  });
});

test.describe("Public Pages — Join", () => {
  test("parks the bare route at the homepage interest intake", async ({
    page,
  }) => {
    await page.goto("/join", { waitUntil: "domcontentloaded" });

    expect(new URL(page.url()).pathname).toBe("/");
    await expect(page.locator("#interest")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Register interest" }),
    ).toBeVisible();
    await expect(
      page.getByText(/tell us what would make the room useful/i),
    ).toHaveCount(0);
  });
});

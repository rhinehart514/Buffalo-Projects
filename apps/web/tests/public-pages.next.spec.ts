import { expect, test } from "@playwright/test";

const HYDRATION_PATTERN =
  /hydration|hydrating|did not match|text content does not match|server rendered html/i;

test.describe("Public Pages — Home", () => {
  test("loads without errors and leads with the work-velocity headline", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.goto("/", { waitUntil: "domcontentloaded" });

    const h1 = page.locator("h1").first();
    await expect(h1).toBeVisible({ timeout: 15000 });
    await expect(h1).toContainText("Show what you ship.");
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

    await page.goto("/", { waitUntil: "domcontentloaded" });

    await expect(page.locator("h1").first()).toContainText(
      "Show what you ship.",
    );
    expect(hydrationMessages).toEqual([]);
  });
});

test.describe("Public Pages — Agents (AEO docs)", () => {
  test("renders the side-rail docs with question-shaped sections", async ({
    page,
  }) => {
    await page.goto("/agents", { waitUntil: "domcontentloaded" });

    await expect(page.locator("h1")).toContainText(
      "Built to be read by your assistant.",
    );
    await expect(page.getByText("On this page")).toBeVisible();
    await expect(
      page.getByRole("heading", {
        name: /what is buffalo projects, for an agent/i,
      }),
    ).toBeVisible();
  });
});

test.describe("Public Pages — Join", () => {
  test("loads the two-step account creation path", async ({ page }) => {
    await page.goto("/join", { waitUntil: "domcontentloaded" });

    await expect(page.locator("h1").first()).toBeVisible();
    await expect(
      page.getByRole("heading", {
        name: "What did you build?",
      }),
    ).toBeVisible();
    await expect(
      page.getByPlaceholder(
        "Paste a repo, live URL, doc, or describe the project...",
      ),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Continue" })).toBeDisabled();
  });
});

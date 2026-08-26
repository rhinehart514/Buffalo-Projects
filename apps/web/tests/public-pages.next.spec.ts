import { expect, test } from "@playwright/test";

const HYDRATION_PATTERN =
  /hydration|hydrating|did not match|text content does not match|server rendered html/i;

test.describe("Public Pages — Home", () => {
  test("loads without errors and leads with the current Buffalo map", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.goto("/", { waitUntil: "domcontentloaded" });

    const h1 = page.locator("h1").first();
    await expect(h1).toBeVisible({ timeout: 15000 });
    await expect(h1).toContainText("Buffalo right now");
    const askButton = page.getByRole("button", {
      name: "Ask the Buffalo map",
    });
    await expect(askButton).toBeVisible();
    await askButton.click();
    await expect(
      page.getByRole("button", { name: "Ask the Buffalo map" }),
    ).toBeVisible();
    await page.waitForLoadState("load");
    await page.getByRole("button", { name: "Ask the Buffalo map" }).click();
    await expect(
      page.getByRole("searchbox", { name: "Search the Buffalo map" }),
    ).toBeVisible();
    await expect(
      page.getByText(
        "Buffalo Projects summarizes published sources. Open the source before acting.",
      ),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Bring what you are trying to do" }),
    ).toHaveAttribute("href", "/open-cohort");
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

    await expect(page.locator("h1").first()).toContainText("Buffalo right now");
    expect(hydrationMessages).toEqual([]);
  });
});

test.describe("Public Pages — Developers", () => {
  test("labels tooling as an existing-account reference", async ({ page }) => {
    await page.goto("/developers", { waitUntil: "domcontentloaded" });

    await expect(page.locator("h1")).toContainText("existing accounts");
    await expect(page.locator("#mcp-tools")).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Explore Buffalo Projects" }),
    ).toHaveAttribute("href", "/");
    await expect(
      page.getByRole("link", { name: "Design library" }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("heading", {
        name: "Structured JSON for shared builder records.",
      }),
    ).toBeVisible();
    await expect(page.getByText(/every public page/i)).toHaveCount(0);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      /noindex/,
    );
  });
});

test.describe("Public Pages — About", () => {
  test("states the current promise and separates plans from what exists", async ({
    page,
  }) => {
    await page.goto("/about");

    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Make it easier to make things happen in Buffalo.",
      }),
    ).toBeVisible();
    await expect(page.getByText("What exists today")).toBeVisible();
    await expect(
      page.getByText(/The first planned room is for people/),
    ).toBeVisible();
    await expect(
      page.getByText(/The Map is free.*rooms are free/),
    ).toBeVisible();
  });
});

test.describe("Public Pages — Events", () => {
  test("opens Events as one Map view without duplicate route chrome", async ({
    page,
  }) => {
    await page.goto("/events", { waitUntil: "domcontentloaded" });

    const eventsHeading = page.getByRole("heading", {
      level: 1,
      name: "What’s happening",
      exact: true,
    });
    await expect(eventsHeading).toBeVisible();
    await expect(
      page.getByRole("navigation", { name: "Buffalo Projects public tools" }),
    ).toHaveCount(0);
    await expect(
      page
        .locator('button[aria-pressed="true"]:visible')
        .filter({ hasText: "Events" })
        .first(),
    ).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload({ waitUntil: "domcontentloaded" });
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    await expect(eventsHeading).toBeVisible();
  });
});

test.describe("Public Pages — Jobs", () => {
  test("opens Jobs as one Map view without duplicate route chrome", async ({
    page,
  }) => {
    await page.goto("/jobs", { waitUntil: "domcontentloaded" });

    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Buffalo is hiring",
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("navigation", { name: "Buffalo Projects public tools" }),
    ).toHaveCount(0);
    await expect(
      page
        .locator('button[aria-pressed="true"]:visible')
        .filter({ hasText: "Jobs" })
        .first(),
    ).toBeVisible();
  });
});

test.describe("Public Pages — Join", () => {
  test("parks the bare route at the Open Cohort interest intake", async ({
    page,
  }) => {
    await page.goto("/join", { waitUntil: "domcontentloaded" });

    expect(new URL(page.url()).pathname).toBe("/open-cohort");
    await expect(page.locator("#interest")).toBeVisible();
    await expect(
      page.getByText(/tell us what would make the room useful/i),
    ).toHaveCount(0);
  });
});

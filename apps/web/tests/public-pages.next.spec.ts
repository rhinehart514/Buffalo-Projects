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
    await expect(h1).toContainText("Move a real project forward, in Buffalo.");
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
      "Move a real project forward, in Buffalo.",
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

test.describe("Public Pages — Events", () => {
  test("keeps the calendar independent from Buffalo Projects promotion", async ({
    page,
  }) => {
    await page.goto("/events", { waitUntil: "domcontentloaded" });

    await expect(page.locator("h1")).toHaveText("Events in Buffalo");
    await expect(
      page.getByRole("navigation", { name: "Buffalo Projects public tools" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Jobs", exact: true }),
    ).toHaveAttribute("href", "/jobs");
    await expect(page.getByText("Open Cohorts", { exact: false })).toHaveCount(
      0,
    );
    await expect(
      page.getByRole("link", { name: "Subscribe to calendar" }),
    ).toHaveAttribute(
      "href",
      "webcal://buffaloprojects.com/events/calendar.ics",
    );
    await expect(
      page.getByRole("link", { name: "Download .ics" }),
    ).toHaveAttribute("href", "/events/calendar.ics");
    await expect(
      page.getByText("Women in Tech Meetup | AI Guardrails").first(),
    ).toBeVisible();
    await expect(
      page
        .getByAltText(
          "Women in Tech Western New York event flyer showing attendees at Seneca One",
        )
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
    await expect(page.locator("h1")).toBeVisible();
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
      page.getByText(/tell us what would make the room useful/i),
    ).toHaveCount(0);
  });
});

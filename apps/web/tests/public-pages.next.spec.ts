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
    await expect(h1).toHaveText("Map results");
    const askButton = page.getByRole("button", {
      name: "Ask the Buffalo map",
    });
    await expect(askButton).toHaveCount(0);
    await page.waitForLoadState("load");
    await expect(
      page.getByRole("searchbox", { name: "Search the Buffalo map" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", {
        name: "Bring real work to the free working room",
      }),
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

    await expect(page.locator("h1").first()).toHaveText("Map results");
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
        name: "People should be able to build more in Buffalo.",
      }),
    ).toBeVisible();
    await expect(page.getByText("What exists today")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "The working room is still a plan" }),
    ).toBeVisible();
    await expect(
      page.getByText(
        /Everything Buffalo Projects provides to an individual is free/,
      ),
    ).toBeVisible();
    await expect(
      page.getByText(/does not accept arbitrary project work/),
    ).toBeVisible();
  });
});

test.describe("Public Pages — Spaces", () => {
  test("publishes the planned Spaces model without implying an active room", async ({
    page,
  }) => {
    await page.goto("/spaces", { waitUntil: "domcontentloaded" });

    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Places to build with Buffalo Projects.",
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Visit 469 Franklin" }),
    ).toHaveAttribute("href", "/spaces/469-franklin");
    await expect(page.getByText(/There is no active Space/)).toBeVisible();

    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload({ waitUntil: "domcontentloaded" });
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("makes Buffalo Projects technology and independent operation explicit at 469", async ({
    page,
  }) => {
    await page.goto("/spaces/469-franklin", {
      waitUntil: "domcontentloaded",
    });

    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Buffalo Projects at 469 Franklin",
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        name: "The building stays theirs. The technology stays ours.",
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "No active Sessions yet." }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", {
        name: "Register interest in the working room",
      }),
    ).toHaveAttribute("href", "/open-cohort");
  });
});

test.describe("Public Pages — Events", () => {
  test("opens Events as one Map view without duplicate route chrome", async ({
    page,
  }) => {
    await page.goto("/events", { waitUntil: "domcontentloaded" });

    const eventsHeading = page.getByRole("heading", {
      level: 1,
      name: "Map results",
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
        name: "Map results",
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("navigation", { name: "Buffalo Projects public tools" }),
    ).toHaveCount(0);
    await expect(
      page
        .locator('button[aria-pressed="true"]:visible')
        .filter({ hasText: "Work" })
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

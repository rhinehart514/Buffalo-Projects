import { expect, test } from "@playwright/test";

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const HYDRATION_PATTERN =
  /hydration|hydrating|did not match|text content does not match|server rendered html/i;

test.describe("Public Pages — Home", () => {
  test("loads without errors and leads with the home page", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.goto("/", { waitUntil: "domcontentloaded" });

    const h1 = page.locator("h1").first();
    await expect(h1).toBeVisible({ timeout: 15000 });
    await expect(h1).toHaveText("Build it in Buffalo.");
    await page.waitForLoadState("load");
    await expect(
      page.locator('a[href="/organizations"]').first(),
    ).toBeAttached();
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

    await expect(page.locator("h1").first()).toHaveText("Build it in Buffalo.");
    expect(hydrationMessages).toEqual([]);
  });
});

test.describe("Public Pages — Developers", () => {
  test("documents the public API and the signed-in tools on one indexable page", async ({
    page,
  }) => {
    await page.goto("/developers", { waitUntil: "domcontentloaded" });

    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Build with Buffalo jobs and events.",
    );
    await expect(
      page.getByRole("heading", { name: "Your projects, from your agent." }),
    ).toBeVisible();
    await expect(page.locator("#mcp-tools")).toBeVisible();
    // The API docs are public and indexable.
    await expect(
      page.locator('meta[name="robots"][content*="noindex"]'),
    ).toHaveCount(0);
  });
});

test.describe("Public Pages — About", () => {
  test("states the current promise and separates plans from what exists", async ({
    page,
  }) => {
    await page.goto("/about");

    await expect(
      page.getByRole("heading", { level: 1, name: "About Buffalo Projects" }),
    ).toBeVisible();
    await expect(
      page.getByText(/Every listing links to its source/),
    ).toBeVisible();
    await expect(
      page.getByText(/469 Franklin, which is independently operated/),
    ).toBeVisible();
    await expect(
      page
        .getByText(
          /Everything Buffalo Projects provides to an individual is free/,
        )
        .first(),
    ).toBeVisible();
  });
});

test.describe("Public Pages — Organizations", () => {
  test("keeps discovery, the living record, and stewardship in one routed journey", async ({
    page,
  }) => {
    await page.goto("/organizations", { waitUntil: "domcontentloaded" });

    const search = page.getByRole("searchbox", {
      name: "Filter organizations",
    });
    await expect(search).toBeVisible();
    // The directory is rebuilt from the daily jobs and events refresh, so
    // follow whichever Organization it lists first instead of pinning a name.
    const listed = page
      .locator(
        '#directory a[href^="/organizations/"]:not([href="/organizations/add"])',
      )
      .first();
    await expect(listed).toBeVisible();
    const href = await listed.getAttribute("href");
    const name = (await listed.innerText()).trim();
    expect(href).toMatch(/^\/organizations\/[^/]+$/);
    expect(name.length).toBeGreaterThan(0);

    await search.fill(name);
    const organization = page
      .getByRole("link", { name: new RegExp(escapeRegExp(name)) })
      .first();
    await expect(organization).toHaveAttribute("href", href!);
    // A row opens the Organization beside the directory, at its own address.
    await Promise.all([page.waitForURL(`**${href}`), organization.click()]);
    await expect(page.getByText(name, { exact: true }).last()).toBeVisible();

    // The same address opened fresh is the Organization's own page.
    await page.goto(href!, { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
    await expect(
      page.getByRole("link", { name: "Is this yours?" }),
    ).toHaveAttribute("href", `${href}/claim`);

    await page.goto(`${href}/claim`, { waitUntil: "domcontentloaded" });

    // Keeping a page leads into the organization's Team, which is in a
    // private beta: the claim route shows the beta screen and open doors.
    await expect(
      page.getByRole("heading", {
        name: "Profiles and organizations are still being built.",
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Browse jobs" }),
    ).toHaveAttribute("href", "/jobs");

    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload({ waitUntil: "domcontentloaded" });
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});

test.describe("Public Pages — Events", () => {
  test("opens Events as the week, with the map one link away", async ({
    page,
  }) => {
    await page.goto("/events", { waitUntil: "domcontentloaded" });

    const eventsHeading = page.getByRole("heading", {
      level: 1,
      name: "Events in Buffalo",
      exact: true,
    });
    await expect(eventsHeading).toBeVisible();
    await expect(page.getByRole("radio", { name: "Events" })).toHaveCount(0);
    await expect(
      page.locator("#main-content").getByRole("link", { name: "Map" }),
    ).toHaveAttribute("href", "/map?layers=event");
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
  test("opens Jobs as a list, with the map one link away", async ({ page }) => {
    await page.goto("/jobs", { waitUntil: "domcontentloaded" });

    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Jobs",
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      page.locator("#main-content").getByRole("link", { name: "Map" }),
    ).toHaveAttribute("href", "/map?layers=job");
    await expect(page.getByRole("table", { name: "Jobs" })).toBeVisible();
  });
});

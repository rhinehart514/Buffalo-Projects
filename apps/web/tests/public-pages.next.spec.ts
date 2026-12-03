import { expect, test } from "@playwright/test";

import { WEEKLY_COHORT_NIGHT } from "../src/incubator/weeklyNight";

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const HYDRATION_PATTERN =
  /hydration|hydrating|did not match|text content does not match|server rendered html/i;

test.describe("Public Pages — Home", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem(
        "buffalo-projects:new-chapter-introduction:v1",
        "dismissed",
      );
    });
  });
  test("loads without errors and leads with the current Buffalo map", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.goto("/", { waitUntil: "domcontentloaded" });

    const h1 = page.locator("h1").first();
    await expect(h1).toBeVisible({ timeout: 15000 });
    await expect(h1).toHaveText("Explore Buffalo");
    const askButton = page.getByRole("button", {
      name: "Ask the Buffalo map",
    });
    await expect(askButton).toHaveCount(0);
    await page.waitForLoadState("load");
    await expect(
      page.getByRole("combobox", { name: "Search the Buffalo map" }),
    ).toBeVisible();
    await expect(page.locator('a[href="/spaces"]').first()).toBeAttached();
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

    await expect(page.locator("h1").first()).toHaveText("Explore Buffalo");
    expect(hydrationMessages).toEqual([]);
  });
});

test.describe("Public Pages — Developers", () => {
  test("offers public developer entry and preserves the existing-account reference", async ({
    page,
  }) => {
    await page.goto("/developers", { waitUntil: "domcontentloaded" });

    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Build with Buffalo jobs and events.",
    );
    await expect(
      page.getByRole("heading", { name: "Tools for existing accounts." }),
    ).toBeVisible();
    await expect(page.locator("#mcp-tools")).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Design library" }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("heading", {
        name: "Structured JSON for shared builder records.",
      }),
    ).toBeVisible();
    await expect(page.getByText(/every public page/i)).toHaveCount(0);
    // The API docs are public and indexable since 2026-10-26.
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
      page.getByRole("heading", {
        level: 1,
        name: "People should be able to build more in Buffalo.",
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        name: "A new chapter for Buffalo Projects.",
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        name: "469 Franklin, our initial flagship Space",
      }),
    ).toBeVisible();
    await expect(
      page
        .getByText(
          /Everything Buffalo Projects provides to an individual is free/,
        )
        .first(),
    ).toBeVisible();
    await expect(
      page.getByText(
        `Startup and business leader cohorts meet there every ${WEEKLY_COHORT_NIGHT.day}, ${WEEKLY_COHORT_NIGHT.hours}`,
      ),
    ).toBeVisible();
  });
});

test.describe("Public Pages — Spaces", () => {
  test("shows only operator-approved active Spaces", async ({ page }) => {
    await page.goto("/spaces", { waitUntil: "domcontentloaded" });

    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Spaces in Buffalo",
      }),
    ).toBeVisible();
    const currentSpaces = page.locator(
      'section[aria-labelledby="current-spaces"], section[aria-labelledby="planned-space"]',
    );
    await expect(currentSpaces.first()).toBeVisible();
    await expect(
      currentSpaces.getByText("Planning reference", { exact: false }),
    ).toHaveCount(0);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload({ waitUntil: "domcontentloaded" });
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("makes proposed technology and independent operation explicit for 469", async ({
    page,
  }) => {
    await page.goto("/spaces/469-franklin", {
      waitUntil: "domcontentloaded",
    });

    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "469 Franklin",
      }),
    ).toBeVisible();
    await expect(
      page.getByText("Spaces · Beta", { exact: true }),
    ).toBeVisible();
    await expect(
      page
        .getByText("Planned Buffalo Projects cohorts · In person", {
          exact: true,
        })
        .first(),
    ).toBeVisible();
    await expect(
      page.getByRole("link", {
        name: "Cohort interest",
        exact: true,
      }),
    ).toHaveAttribute("href", "/cohorts/interest");
    await expect(
      page
        .getByRole("link", { name: "Visit 469 Franklin ↗", exact: true })
        .first(),
    ).toHaveAttribute("href", "https://469franklin.com/");
  });
});

test.describe("Public Pages — Organizations", () => {
  test("keeps discovery, the living record, and stewardship in one routed journey", async ({
    page,
  }) => {
    await page.goto("/organizations", { waitUntil: "domcontentloaded" });

    const search = page.getByRole("searchbox", {
      name: "Find an organization",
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
    // Keeping the page is asked in place: a work email, and a person reviews
    // it unless the address is on the Organization's own site.
    await expect(
      page.getByText(/hasn.t confirmed it yet\. Use your work email/u),
    ).toBeVisible();
    await expect(
      page.getByRole("textbox", { name: "Email address" }),
    ).toBeAttached();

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
  test("opens Events as one Map view without duplicate route chrome", async ({
    page,
  }) => {
    await page.goto("/events", { waitUntil: "domcontentloaded" });

    const eventsHeading = page.getByRole("heading", {
      level: 1,
      name: "Events in Buffalo",
      exact: true,
    });
    await expect(eventsHeading).toBeVisible();
    await expect(
      page.getByRole("navigation", { name: "Buffalo Projects public tools" }),
    ).toHaveCount(0);
    await expect(page.getByRole("radio", { name: "Events" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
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
        name: "Jobs in Buffalo",
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("navigation", { name: "Buffalo Projects public tools" }),
    ).toHaveCount(0);
    await expect(page.getByRole("radio", { name: "Jobs" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
  });
});

test.describe("Public Pages — Join", () => {
  test("sends the bare route to the builder door", async ({ page }) => {
    await page.goto("/join", { waitUntil: "domcontentloaded" });

    expect(new URL(page.url()).pathname).toBe("/beta");
    await expect(
      page.getByRole("textbox", { name: "Email address" }),
    ).toBeVisible();
  });
});

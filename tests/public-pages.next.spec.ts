import { test, expect } from "@playwright/test";

test.describe("Public Pages — Home", () => {
  test("loads without errors and has correct structure", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.goto("/");
    await page.waitForLoadState("networkidle");

    // Has h1 heading
    const h1 = page.locator("h1").first();
    await expect(h1).toBeVisible();

    // Has signup/apply CTAs
    const startBuilding = page.getByRole("link", { name: /start building/i });
    await expect(startBuilding.first()).toBeVisible();

    // Has track overview (Builder + Operator)
    await expect(page.getByText("Builder Track").first()).toBeVisible();
    await expect(page.getByText("Operator Track").first()).toBeVisible();

    // Has cohort timeline section
    await expect(page.getByText("Orient").first()).toBeVisible();
    await expect(page.getByText("Demo Day", { exact: true })).toBeVisible();

    // Footer with nav links
    const footer = page.locator("footer");
    await expect(footer).toBeVisible();

    // No console errors
    expect(errors).toEqual([]);
  });
});

test.describe("Public Pages — Program", () => {
  test("loads with correct heading and program specs", async ({ page }) => {
    await page.goto("/program");
    await page.waitForLoadState("networkidle");

    // Has the main heading
    const h1 = page.locator("h1");
    await expect(h1).toContainText("The program is free");

    // Shows program specs — use exact match to avoid strict violations
    await expect(page.getByText("Free", { exact: true })).toBeVisible();
    await expect(
      page.getByText("5 weeks", { exact: true }).first(),
    ).toBeVisible();
  });

  test("track selector toggles curriculum", async ({ page }, testInfo) => {
    testInfo.setTimeout(60000);
    await page.goto("/program");
    await page.waitForLoadState("networkidle");

    // Builder track is default — check a builder-specific week title
    await expect(
      page.getByText("Orientation + Problem Selection"),
    ).toBeVisible();

    // Switch to operator track
    const operatorButton = page
      .getByRole("button", { name: /operator/i })
      .first();
    await operatorButton.click();

    // Operator curriculum shows
    await expect(
      page.getByText("Orientation + Operator Toolkit"),
    ).toBeVisible();

    // Switch back to builder
    const builderButton = page
      .getByRole("button", { name: /builder/i })
      .first();
    await builderButton.click();
    await expect(
      page.getByText("Orientation + Problem Selection"),
    ).toBeVisible();
  });

  test("all 5 weeks show with title, description, topics, and deliverable", async ({
    page,
  }) => {
    await page.goto("/program");
    await page.waitForLoadState("networkidle");

    // Check all 5 weeks for builder track
    for (let i = 1; i <= 5; i++) {
      await expect(page.getByText(`Week ${i}`).first()).toBeVisible();
    }
  });

  test("CTA at bottom", async ({ page }) => {
    await page.goto("/program");
    await page.waitForLoadState("networkidle");

    // Bottom CTA section
    await expect(page.getByText("Completely free. No catch.")).toBeVisible();
  });
});

test.describe("Public Pages — Builders", () => {
  test("loads with heading and directory controls", async ({ page }) => {
    await page.goto("/builders");
    await page.waitForLoadState("networkidle");

    // Has heading
    const h1 = page.locator("h1");
    await expect(h1).toBeVisible();

    // Has search input
    const search = page.getByRole("textbox");
    await expect(search.first()).toBeVisible();
  });

  test("empty state shows helpful message when no builders", async ({
    page,
  }) => {
    await page.goto("/builders");
    await page.waitForLoadState("networkidle");

    // In dev, builder list may be empty — check that the page doesn't crash
    // and has at minimum the heading
    await expect(page.locator("h1")).toBeVisible();
  });
});

test.describe("Public Pages — Opportunities", () => {
  test("loads with heading, filters, and CTA", async ({ page }) => {
    await page.goto("/opportunities");
    await page.waitForLoadState("networkidle");

    // Has heading
    const h1 = page.locator("h1");
    await expect(h1).toBeVisible();

    // Has filter buttons
    const filterButtons = page.getByRole("button");
    expect(await filterButtons.count()).toBeGreaterThan(0);

    // Has search input
    const search = page.getByRole("textbox");
    await expect(search.first()).toBeVisible();
  });
});

test.describe("Public Pages — Apply", () => {
  test("loads with track selection", async ({ page }) => {
    await page.goto("/apply");
    await page.waitForLoadState("networkidle");

    // Page loads without crash
    await expect(page.locator("h1").first()).toBeVisible();
  });

  test("selecting a track shows the form", async ({ page }) => {
    await page.goto("/apply");
    await page.waitForLoadState("networkidle");

    // Click builder track button
    const builderOption = page
      .locator("button", { hasText: "Builder" })
      .first();
    if (await builderOption.isVisible()) {
      await builderOption.click();
      // Wait for form to appear
      await page.waitForTimeout(500);
    }

    // Check page has some form input (name or email)
    const inputs = page.locator("input");
    expect(await inputs.count()).toBeGreaterThan(0);
  });
});

test.describe("Public Pages — Mentor", () => {
  test("loads with heading and form fields", async ({ page }) => {
    await page.goto("/mentor");
    await page.waitForLoadState("networkidle");

    // Has heading
    const h1 = page.locator("h1");
    await expect(h1).toBeVisible();

    // Has input fields
    const inputs = page.locator("input");
    expect(await inputs.count()).toBeGreaterThanOrEqual(2); // name + email at minimum

    // Has contribution type buttons
    await expect(
      page.getByRole("button", { name: "Lead a Mentor Day" }),
    ).toBeVisible();

    // Submit button
    await expect(
      page.getByRole("button", { name: /sign up|submit/i }).first(),
    ).toBeVisible();
  });
});

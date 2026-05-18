import { test, expect } from "@playwright/test";

test.describe("Landing Page", () => {
  test.setTimeout(60_000);

  test.beforeEach(async ({ page }) => {
    await page.goto("/", { waitUntil: "load", timeout: 45_000 });
    await expect(page.locator("h1")).toContainText(
      "Drop the work. Buffalo turns it into a project people can inspect.",
      { timeout: 15_000 },
    );
    await expect(
      page.locator("section[data-landing-ready='true']"),
    ).toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(750);
  });

  test("renders the chat-input-first landing screen", async ({ page }) => {
    await expect(page.locator("h1")).toContainText(
      "Drop the work. Buffalo turns it into a project people can inspect.",
    );
    await expect(page.getByLabel("Project intake composer")).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Start page/i }),
    ).toBeVisible();
  });

  test("shows source commands for project intake", async ({ page }) => {
    await expect(
      page.getByRole("button", { name: "GitHub", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Resume", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "LinkedIn", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Project link", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Work note", exact: true }),
    ).toBeVisible();
  });

  test("command chip seeds the composer", async ({ page }) => {
    await page.getByRole("button", { name: "GitHub", exact: true }).click();
    await expect(page.getByLabel("Project intake composer")).toHaveValue(
      "/github ",
    );
  });

  test("slash command palette is keyboard accessible", async ({ page }) => {
    const composer = page.getByLabel("Project intake composer");
    await composer.fill("/");
    await expect(page.getByText("/github")).toBeVisible();
    await composer.press("ArrowDown");
    await composer.press("Enter");
    await expect(composer).toHaveValue("/resume ");
  });

  test("start page routes to signup for public visitors", async ({ page }) => {
    await page.getByRole("button", { name: /Start page/i }).click();
    await expect(page).toHaveURL(/\/signup\?intent=project-page$/, {
      timeout: 15_000,
    });
  });

  test("desktop landing is a no-scroll first screen", async ({ page }) => {
    const dimensions = await page.evaluate(() => ({
      scrollHeight: document.documentElement.scrollHeight,
      clientHeight: document.documentElement.clientHeight,
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));

    expect(dimensions.scrollHeight).toBeLessThanOrEqual(
      dimensions.clientHeight + 1,
    );
    expect(dimensions.scrollWidth).toBeLessThanOrEqual(
      dimensions.clientWidth + 1,
    );
  });

  test("old stacked marketing sections are removed", async ({ page }) => {
    await expect(page.getByText("From scattered work")).toHaveCount(0);
    await expect(page.getByText("Capture the work")).toHaveCount(0);
    await expect(page.getByText("Example project paths")).toHaveCount(0);
  });

  test("no console errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator("h1")).toBeVisible();

    expect(errors).toEqual([]);
  });
});

test.describe("Landing Page — Mobile (390px)", () => {
  test.setTimeout(60_000);
  test.use({ viewport: { width: 390, height: 844 } });

  test("composer visible, no viewport overflow", async ({ page }) => {
    await page.goto("/", { waitUntil: "load", timeout: 45_000 });

    await expect(page.locator("h1")).toBeVisible({ timeout: 15_000 });
    await expect(
      page.locator("section[data-landing-ready='true']"),
    ).toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(750);
    await expect(page.getByLabel("Project intake composer")).toBeVisible();
    await expect(page.getByRole("button", { name: "Open menu" })).toBeHidden();

    const dimensions = await page.evaluate(() => ({
      scrollHeight: document.documentElement.scrollHeight,
      clientHeight: document.documentElement.clientHeight,
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(dimensions.scrollHeight).toBeLessThanOrEqual(
      dimensions.clientHeight + 1,
    );
    expect(dimensions.scrollWidth).toBeLessThanOrEqual(
      dimensions.clientWidth + 1,
    );
  });
});

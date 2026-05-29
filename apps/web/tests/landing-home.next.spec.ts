import { test, expect } from "@playwright/test";

test.describe("Landing Page", () => {
  test.setTimeout(60_000);

  test.beforeEach(async ({ page }) => {
    await page.goto("/", { waitUntil: "load", timeout: 45_000 });
    await expect(
      page.getByRole("heading", { level: 1, name: "Show your work." }),
    ).toBeVisible({ timeout: 15_000 });
    await page.waitForTimeout(750);
  });

  test("renders the work-first landing screen", async ({ page }) => {
    await expect(
      page.getByRole("heading", { level: 1, name: "Show your work." }),
    ).toBeVisible();
    await expect(
      page.getByText("For college builders who ship"),
    ).toBeVisible();
    await expect(page.getByPlaceholder(/paste a repo/i)).toBeVisible();
    await expect(page.getByRole("button", { name: "Start" })).toBeVisible();
    await expect(page.locator('header a[href="/join"]:visible')).toBeVisible();
    await expect(page.locator('main a[href="/join"]').first()).toBeVisible();
    await expect(page.locator('main a[href="/mentors"]').first()).toBeVisible();
  });

  test("shows the current public doors", async ({ page }) => {
    await expect(
      page.getByRole("heading", { name: "Students publish. Mentors vouch." }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Publish what you shipped." }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        name: "Find Buffalo builders worth backing.",
      }),
    ).toBeVisible();
  });

  test("hero start routes into the project-first join flow", async ({
    page,
  }) => {
    await page.getByRole("button", { name: "Start" }).click();

    await expect(page).toHaveURL(/\/join$/, { timeout: 15_000 });
    await expect(
      page.getByRole("heading", { name: "What did you build?" }),
    ).toBeVisible();
  });

  test("desktop landing has no horizontal overflow", async ({ page }) => {
    const dimensions = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));

    expect(dimensions.scrollWidth).toBeLessThanOrEqual(
      dimensions.clientWidth + 1,
    );
  });

  test("old stacked marketing sections are removed", async ({ page }) => {
    await expect(page.getByText("From scattered work")).toHaveCount(0);
    await expect(page.getByText("Capture the work")).toHaveCount(0);
    await expect(page.getByText("Example project paths")).toHaveCount(0);
    await expect(page.getByText(/see an example/i)).toHaveCount(0);
  });

  test("no console errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(
      page.getByRole("heading", { level: 1, name: "Show your work." }),
    ).toBeVisible();

    expect(errors).toEqual([]);
  });
});

test.describe("Landing Page — Mobile (390px)", () => {
  test.setTimeout(60_000);
  test.use({ viewport: { width: 390, height: 844 } });

  test("composer visible, no viewport overflow", async ({ page }) => {
    await page.goto("/", { waitUntil: "load", timeout: 45_000 });

    await expect(
      page.getByRole("heading", { level: 1, name: "Show your work." }),
    ).toBeVisible({ timeout: 15_000 });
    await expect(page.getByPlaceholder(/paste a repo/i)).toBeVisible();
    await expect(page.getByRole("button", { name: "Start" })).toBeVisible();
    await page.waitForTimeout(750);

    const dimensions = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(dimensions.scrollWidth).toBeLessThanOrEqual(
      dimensions.clientWidth + 1,
    );
  });
});

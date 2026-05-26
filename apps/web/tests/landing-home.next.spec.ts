import { test, expect } from "@playwright/test";

test.describe("Landing Page", () => {
  test.setTimeout(60_000);

  test.beforeEach(async ({ page }) => {
    await page.goto("/", { waitUntil: "load", timeout: 45_000 });
    await expect(page.locator("h1")).toContainText("Show your work.", {
      timeout: 15_000,
    });
    await page.waitForTimeout(750);
  });

  test("renders the proof-page-first landing screen", async ({ page }) => {
    await expect(page.locator("h1")).toContainText("Show your work.");
    await expect(page.getByText("Built to be found.")).toBeVisible();
    await expect(page.getByText(/free forever/i).first()).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Make yours" }).first(),
    ).toHaveAttribute("href", "/join");
    await expect(
      page.getByRole("link", { name: /see an example/i }).first(),
    ).toHaveAttribute("href", "/example");
  });

  test("shows the three public doors", async ({ page }) => {
    await expect(
      page.getByRole("heading", { name: "Publish your shipped work." }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        name: "Vouch for the people you watched ship.",
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Find builders by proof." }),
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
      page.getByRole("link", { name: "Make yours" }).first(),
    ).toHaveAttribute("href", "/join");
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

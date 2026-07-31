import { expect, test } from "@playwright/test";

test.describe("In-person cohort landing", () => {
  test.setTimeout(60_000);

  test.beforeEach(async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded", timeout: 45_000 });
  });

  test("states the planned room and offers one interest path", async ({
    page,
  }) => {
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Build in Buffalo. Find your people.",
      }),
    ).toBeVisible();
    await expect(
      page.getByText("makerspaces in Allentown", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("Shaped around the group", { exact: true }),
    ).toBeVisible();
    await expect(page.getByText(/5–8 PM/)).toHaveCount(0);
    await expect(page.locator("#interest")).toBeVisible();
    await expect(
      page.getByRole("textbox", { name: "Email", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Share my availability" }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: /apply/i })).toHaveCount(0);
  });

  test("does not restore record-first acquisition", async ({ page }) => {
    await expect(page.getByText("Start my record")).toHaveCount(0);
    await expect(page.getByText("Agent-readable")).toHaveCount(0);
    await expect(
      page.getByText("It writes itself from your tools."),
    ).toHaveCount(0);
  });

  test("has no horizontal overflow", async ({ page }) => {
    const dimensions = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(dimensions.scrollWidth).toBeLessThanOrEqual(
      dimensions.clientWidth + 1,
    );
  });

  test("has no page errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(
      page.getByRole("heading", {
        name: "Build in Buffalo. Find your people.",
      }),
    ).toBeVisible();
    expect(errors).toEqual([]);
  });
});

test.describe("In-person cohort landing on mobile", () => {
  test.setTimeout(60_000);
  test.use({ viewport: { width: 390, height: 844 } });

  test("keeps the interest action visible without overflow", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "domcontentloaded", timeout: 45_000 });
    await expect(page.locator("#interest")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Share my availability" }),
    ).toBeVisible();
    const dimensions = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(dimensions.scrollWidth).toBeLessThanOrEqual(
      dimensions.clientWidth + 1,
    );
  });
});

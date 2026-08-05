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
        name: "Move a real project forward, in Buffalo.",
      }),
    ).toBeVisible();
    await expect(
      page.getByText("469 Franklin Makerspace", { exact: true }).first(),
    ).toBeVisible();
    await expect(page.getByText("First dates in planning.")).toBeVisible();
    await expect(
      page.getByText("Beginners and unfinished ideas are welcome.", {
        exact: false,
      }),
    ).toBeVisible();
    await expect(page.getByText(/5–8 PM/).first()).toBeVisible();
    await expect(page.getByText(/No pitches\. No paid funnel/)).toBeVisible();
    await expect(page.locator("#interest")).toBeVisible();
    await expect(
      page.getByRole("textbox", { name: "Email", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Register interest" }),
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
        name: "Move a real project forward, in Buffalo.",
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
      page.getByRole("button", { name: "Register interest" }),
    ).toBeVisible();
    const primaryAction = page
      .getByRole("link", { name: "Register interest" })
      .first();
    const actionBox = await primaryAction.boundingBox();
    expect(actionBox?.y).toBeLessThan(844);
    const dimensions = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(dimensions.scrollWidth).toBeLessThanOrEqual(
      dimensions.clientWidth + 1,
    );
  });
});

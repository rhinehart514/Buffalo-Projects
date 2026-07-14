import { expect, test } from "@playwright/test";

test.describe("cohort-first landing", () => {
  test.setTimeout(60_000);

  test.beforeEach(async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded", timeout: 45_000 });
  });

  test("states the room promise and offers one application path", async ({
    page,
  }) => {
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Build here, with people who help.",
      }),
    ).toBeVisible();
    await expect(
      page.getByText("The first Buffalo cohort is forming"),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Apply to the first cohort" }),
    ).toHaveAttribute("href", "/join");
    await expect(
      page.getByText("Bring one thing you are building."),
    ).toBeVisible();
    await expect(
      page.getByText("Name the blocker slowing you down."),
    ).toBeVisible();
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
      page.getByRole("heading", { name: "Build here, with people who help." }),
    ).toBeVisible();
    expect(errors).toEqual([]);
  });
});

test.describe("cohort-first landing on mobile", () => {
  test.setTimeout(60_000);
  test.use({ viewport: { width: 390, height: 844 } });

  test("keeps the application action visible without overflow", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "domcontentloaded", timeout: 45_000 });
    await expect(
      page.getByRole("link", { name: "Apply to the first cohort" }),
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

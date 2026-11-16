import { expect, test } from "@playwright/test";

/**
 * Coverage for the public Open Cohort interest route. Public
 * application entry is gone, while explicit invite/account handoffs remain.
 */

test.setTimeout(180_000);

test.describe("Open Cohort entry", () => {
  test("bare join opens the public interest page", async ({ page }) => {
    for (const path of ["/join"]) {
      await page.goto(path, { waitUntil: "domcontentloaded" });
      expect(new URL(page.url()).pathname).toBe("/open-cohort");
      await expect(page.locator("#interest")).toBeVisible();
    }
  });

  test("explicit account handoffs still open account creation", async ({
    page,
  }) => {
    await page.goto("/join?start=account&redirect=%2Fapp", {
      waitUntil: "domcontentloaded",
    });

    await expect(
      page.getByRole("heading", { name: "Start with your email." }),
    ).toBeVisible();
    await expect(
      page.getByRole("textbox", { name: "Email address" }),
    ).toBeVisible();
    await expect(
      page.getByText(/tell us what would make the room useful/i),
    ).toHaveCount(0);
  });
});

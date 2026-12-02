import { expect, test } from "@playwright/test";

/**
 * /join is no longer a door of its own: it sends people to /beta, the one way
 * in for builders, keeping where they were going.
 */

test.setTimeout(180_000);

test.describe("Join", () => {
  test("bare join opens the builder door", async ({ page }) => {
    await page.goto("/join", { waitUntil: "domcontentloaded" });
    expect(new URL(page.url()).pathname).toBe("/beta");
    await expect(
      page.getByRole("textbox", { name: "Email address" }),
    ).toBeVisible();
  });

  test("an old account handoff keeps where it was going", async ({ page }) => {
    await page.goto("/join?start=account&redirect=%2Fapp", {
      waitUntil: "domcontentloaded",
    });
    const url = new URL(page.url());
    expect(url.pathname).toBe("/beta");
    expect(url.searchParams.get("redirect")).toBe("/app");
    await expect(
      page.getByRole("textbox", { name: "Email address" }),
    ).toBeVisible();
  });
});

import { expect, test } from "@playwright/test";

/**
 * /join is no longer a door of its own: there is no separate sign-up, so it
 * lands on /builders, which explains what a builder gets and how to start.
 */

test.setTimeout(180_000);

test.describe("Join", () => {
  test("bare join lands on /builders", async ({ page }) => {
    await page.goto("/join", { waitUntil: "domcontentloaded" });
    expect(new URL(page.url()).pathname).toBe("/builders");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  test("an old account handoff lands on /builders too", async ({ page }) => {
    await page.goto("/join?start=account&redirect=%2Fapp", {
      waitUntil: "domcontentloaded",
    });
    const url = new URL(page.url());
    expect(url.pathname).toBe("/builders");
    expect(url.search).toBe("");
  });
});

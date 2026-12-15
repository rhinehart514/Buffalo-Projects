import { expect, test } from "@playwright/test";

/**
 * /join is no longer a door of its own: there is no separate sign-up, so it
 * lands on /projects, where one sentence or a repository starts a project.
 */

test.setTimeout(180_000);

test.describe("Join", () => {
  test("bare join lands on /projects", async ({ page }) => {
    await page.goto("/join", { waitUntil: "domcontentloaded" });
    expect(new URL(page.url()).pathname).toBe("/projects");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  test("an old account handoff lands on /projects too", async ({ page }) => {
    await page.goto("/join?start=account&redirect=%2Fapp", {
      waitUntil: "domcontentloaded",
    });
    const url = new URL(page.url());
    expect(url.pathname).toBe("/projects");
    expect(url.search).toBe("");
  });
});

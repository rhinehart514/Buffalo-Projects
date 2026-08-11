import { expect, test } from "@playwright/test";

test.describe("Public Pages — Events", () => {
  test("publishes a standalone Buffalo events calendar", async ({ page }) => {
    await page.goto("/events", { waitUntil: "domcontentloaded" });

    await expect(page.locator("h1")).toHaveText("Events in Buffalo");
    await expect(
      page.getByRole("navigation", { name: "Buffalo Projects public tools" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Jobs", exact: true }),
    ).toHaveAttribute("href", "/jobs");
    await expect(page.getByText("Open Cohorts", { exact: false })).toHaveCount(
      0,
    );
    await expect(
      page.getByRole("link", { name: "Subscribe to calendar" }),
    ).toHaveAttribute(
      "href",
      "webcal://buffaloprojects.com/events/calendar.ics",
    );
    await expect(
      page.getByRole("link", { name: "Download .ics" }),
    ).toHaveAttribute("href", "/events/calendar.ics");
    await expect(
      page.getByText("Women in Tech Meetup | AI Guardrails").first(),
    ).toBeVisible();
    await expect(
      page
        .getByAltText(
          "Women in Tech Western New York event flyer showing attendees at Seneca One",
        )
        .first(),
    ).toBeVisible();

    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload({ waitUntil: "domcontentloaded" });
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    await expect(page.locator("h1")).toBeVisible();
  });
});

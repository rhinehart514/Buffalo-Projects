import { expect, test } from "@playwright/test";

test.describe("Public Pages — Events", () => {
  test("lays the week out by day and opens a pick beside it", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/events", { waitUntil: "networkidle" });

    await expect(
      page.getByRole("heading", { level: 1, name: "Events in Buffalo" }),
    ).toBeVisible();
    const week = page.getByRole("region", {
      name: "Events this week, by day and hour",
    });
    await expect(week).toBeVisible();
    await expect(
      week.getByText("Today", { exact: true }).first(),
    ).toBeVisible();

    // The corpus changes daily; the pick is checked only when one is listed.
    const card = week.locator("[data-week-card]").first();
    if ((await card.count()) > 0) {
      const name = (await card.locator("b").first().innerText()).trim();
      await card.click();
      await expect(page).toHaveURL(/[?&]e=/);
      const inspector = page.getByRole("complementary", {
        name: "Selected event",
      });
      await expect(
        inspector.getByRole("heading", { name, exact: true }),
      ).toBeVisible();
      await expect(
        inspector.getByRole("link", { name: "Open the event page" }),
      ).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(inspector).toHaveCount(0);
      await expect(page).not.toHaveURL(/[?&]e=/);
    }

    await page.getByRole("button", { name: "Free" }).click();
    await expect(page).toHaveURL(/only=free/);
    await expect(page.getByRole("button", { name: "Free" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  test("shows one day at a time on a phone, with no sideways scroll", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/events", { waitUntil: "networkidle" });

    const days = page.getByRole("navigation", { name: "Days this week" });
    await expect(days).toBeVisible();
    const tomorrow = days.getByRole("button").nth(1);
    await tomorrow.click();
    await expect(tomorrow).toHaveAttribute("aria-pressed", "true");
    await expect(page).toHaveURL(/[?&]day=\d{4}-\d{2}-\d{2}/);

    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
});

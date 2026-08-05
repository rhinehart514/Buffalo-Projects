import { expect, test } from "@playwright/test";

test.describe("Public Pages — Events", () => {
  test("publishes hosted events and calendar distribution", async ({
    page,
  }) => {
    await page.goto("/events", { waitUntil: "domcontentloaded" });

    await expect(page.locator("h1")).toContainText(
      "Build at Franklin. See what’s happening around Buffalo.",
    );
    await expect(
      page.getByRole("heading", { name: "Buffalo Projects work nights" }),
    ).toBeVisible();
    await expect(
      page.getByText(/planning now · free · 12 people/i),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Other people can host here, too" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Ask about hosting an event" }),
    ).toHaveAttribute(
      "href",
      "mailto:rhinehart514@gmail.com?subject=Hosting%20an%20event%20at%20469%20Franklin",
    );
    await expect(
      page.getByText("Around Buffalo", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Subscribe to calendar" }),
    ).toHaveAttribute(
      "href",
      "webcal://buffaloprojects.com/events/calendar.ics",
    );
    await expect(
      page.getByRole("link", { name: "Download .ics" }),
    ).toHaveAttribute("href", "/events/calendar.ics");
    await expect(page.getByText("KAV Factory Tour").first()).toBeVisible();
    await expect(
      page
        .getByAltText("KAV bike helmets and Factory Tour event artwork")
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
    await expect(
      page.getByRole("link", { name: "Ask about hosting an event" }),
    ).toBeVisible();
  });
});

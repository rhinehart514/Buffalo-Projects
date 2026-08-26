import { expect, test } from "@playwright/test";

test("jobs opens as an accountless filtered map and keeps source actions reachable", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") {
      const source = message.location().url;
      consoleErrors.push(source ? `${message.text()} (${source})` : message.text());
    }
  });

  await page.goto("/jobs", { waitUntil: "domcontentloaded" });
  await expect(
    page.locator('[data-bp-map-shell][data-hydrated="true"]'),
  ).toBeVisible();

  await expect(
    page.getByRole("link", { name: "Buffalo Projects map home" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Ask the Buffalo map" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", {
      name: /^(?:Hide Jobs|Jobs is the only visible layer)$/,
    }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByRole("button", { name: /^Show Events$/ }),
  ).toHaveAttribute("aria-pressed", "false");
  await expect(
    page.getByText(/\d+ openings · \d+ organizations/),
  ).toBeVisible();
  await expect(
    page
      .locator(".maplibregl-canvas")
      .or(page.getByText("The map could not load.")),
  ).toBeVisible();

  await page.getByRole("button", { name: "Ask the Buffalo map" }).click();
  await page
    .getByRole("searchbox", { name: "Search the Buffalo map" })
    .fill("production supervisor");
  await page.getByRole("button", { name: "Find matching results" }).click();
  await expect(page).toHaveURL(/q=production\+supervisor/);
  const firstResult = page
    .locator("[data-map-item-id]", { hasText: "Moog" })
    .first();
  await expect(firstResult).toBeVisible();
  await firstResult.click();
  await expect(
    page.getByRole("complementary", { name: "Moog details" }),
  ).toBeVisible();
  await page
    .getByRole("link", {
      name: /Manufacturing Production Supervisor - Military Aircraft Group - 2nd Shift/,
    })
    .click();
  await expect(
    page.getByRole("link", { name: /Apply at the official source/ }),
  ).toBeVisible();

  expect(await page.locator("[data-nextjs-dialog]").count()).toBe(0);
  expect(consoleErrors).toEqual([]);
});

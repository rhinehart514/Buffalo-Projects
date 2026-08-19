import { expect, test } from "@playwright/test";

test("jobs opens as an accountless filtered map and keeps source actions reachable", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });

  await page.goto("/jobs", { waitUntil: "domcontentloaded" });

  await expect(
    page.getByRole("link", { name: "Buffalo Projects map home" }),
  ).toBeVisible();
  await expect(
    page.getByRole("main").getByText("No account required"),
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

  await page
    .getByRole("searchbox", { name: "Search the Buffalo map" })
    .fill("production supervisor");
  await expect(page).toHaveURL(/q=production\+supervisor/);
  const firstResult = page
    .locator("[data-map-item-id]", { hasText: "Tapecon" })
    .first();
  await expect(firstResult).toBeVisible();
  await firstResult.click();
  await expect(
    page.getByRole("complementary", { name: "Tapecon details" }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: /1st Shift Production Supervisor/ })
    .click();
  await expect(
    page.getByRole("link", { name: /Apply at the official source/ }),
  ).toBeVisible();

  expect(await page.locator("[data-nextjs-dialog]").count()).toBe(0);
  expect(consoleErrors).toEqual([]);
});

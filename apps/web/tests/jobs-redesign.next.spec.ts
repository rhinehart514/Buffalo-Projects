import { expect, test } from "@playwright/test";

import { openMap } from "./support/openMap";

test("the Map opens on jobs without an account and keeps source actions reachable", async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") {
      const source = message.location().url;
      consoleErrors.push(
        source ? `${message.text()} (${source})` : message.text(),
      );
    }
  });

  await openMap(page, "/map?layers=job");

  await expect(
    page.getByRole("link", { name: "Buffalo Projects home" }),
  ).toBeVisible();
  await expect(page.getByRole("radio", { name: "Jobs" })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await expect(page.getByRole("radio", { name: "Events" })).toHaveAttribute(
    "aria-checked",
    "false",
  );
  await expect(page.getByText(/^[\d,]+ openings/).first()).toBeVisible();
  await expect(
    page
      .locator(".maplibregl-canvas")
      .or(page.getByText("The map could not load.")),
  ).toBeVisible();

  const firstResult = page
    .locator("[data-map-item-id]", { hasText: "Moog" })
    .first();
  await expect(firstResult).toBeVisible();
  await firstResult.click();
  const details = page.getByRole("complementary", { name: "Moog details" });
  await expect(details).toBeVisible();
  // The inspector previews the first few openings; any of them leads to its posting.
  await details
    .getByRole("list", { name: "Current openings" })
    .getByRole("link")
    .first()
    .click();
  await expect(page.getByRole("link", { name: /^Apply\b/ })).toBeVisible();

  expect(await page.locator("[data-nextjs-dialog]").count()).toBe(0);
  expect(consoleErrors).toEqual([]);
});

import { expect, test } from "@playwright/test";

test("sends the retired Project Field entry point to the public Map", async ({
  page,
}) => {
  await page.goto("/field");

  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByLabel("Buffalo area map")).toBeVisible();
  await expect(
    page.getByLabel("Buffalo map controls and results"),
  ).toBeVisible();
});

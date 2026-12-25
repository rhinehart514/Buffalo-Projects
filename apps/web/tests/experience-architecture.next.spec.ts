import { expect, test } from "@playwright/test";

import { openMap } from "./support/openMap";

test.describe("Buffalo Projects experience architecture", () => {
  test("the sign-in menu opens and closes without losing discovery", async ({
    page,
  }) => {
    await openMap(page, "/map?q=designer");

    const search = page.getByRole("searchbox", {
      name: "Search the map of Buffalo",
    });
    await expect(search).toHaveValue("designer");
    const account = page.getByRole("button", { name: "Sign in", exact: true });
    await account.focus();
    await page.keyboard.press("Enter");
    await expect(account).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Escape");
    await expect(account).toHaveAttribute("aria-expanded", "false");
    await expect(search).toHaveValue("designer");
    await expect(page).toHaveURL(/q=designer/);
  });
});

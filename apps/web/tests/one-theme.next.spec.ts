import { expect, test } from "@playwright/test";

// A dark OS once turned the sign-in card dark on a light page, its headline
// unreadable. The product themes through one axis (data-theme), not the OS.
test.use({ colorScheme: "dark" });

for (const width of [390, 1440]) {
  test(`sign-in stays one theme on a dark OS at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/signin", { waitUntil: "domcontentloaded" });
    const title = page.getByRole("heading", { level: 1 });
    await expect(title).toBeVisible();
    const look = await page.evaluate(() => {
      const instrument = document.querySelector("[data-instrument]");
      return {
        scheme: instrument ? getComputedStyle(instrument).colorScheme : null,
        plate: instrument
          ? getComputedStyle(instrument).getPropertyValue("--fi-plate").trim()
          : null,
      };
    });
    expect(look.scheme).toBe("light");
    expect(look.plate).toBe(
      await page.evaluate(() =>
        getComputedStyle(document.querySelector(".bp-system") ?? document.body)
          .getPropertyValue("--surface-plate")
          .trim(),
      ),
    );
  });
}

import { expect, test } from "@playwright/test";

test.describe("Buffalo Projects design library", () => {
  test.setTimeout(60_000);
  test.use({ viewport: { width: 1440, height: 900 } });

  test.beforeEach(async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle", timeout: 45_000 });
  });

  test("makes the design library the public entry point", async ({ page }) => {
    await expect(page).toHaveURL(/\/design$/);
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "One system. Real components.",
      }),
    ).toBeVisible();
    await expect(page.locator("[data-design-library]")).toBeVisible();
    await expect(
      page.getByRole("navigation", { name: "Design library sections" }),
    ).toBeVisible();
    await expect(page.getByText("Design Stack", { exact: true })).toHaveCount(
      0,
    );
  });

  test("keeps the source-linked library navigable", async ({ page }) => {
    for (const label of [
      "Color",
      "Typography",
      "States",
      "Inputs",
      "Rows + lists",
      "Record card",
      "Feedback",
      "Navigation",
      "Inventory",
    ]) {
      await expect(
        page
          .getByRole("navigation", { name: "Design library sections" })
          .getByRole("link", { name: label, exact: true }),
      ).toBeVisible();
    }

    await page
      .getByRole("navigation", { name: "Design library sections" })
      .getByRole("link", { name: "Inputs", exact: true })
      .click();
    await expect(page).toHaveURL(/#inputs$/);
    await expect(page.locator("#inputs")).toBeInViewport();
  });

  test("uses Buffalo blue for the library signal", async ({ page }) => {
    const ribbon = page.getByText("Design library · active").locator("..");
    await expect(ribbon).toHaveCSS("background-color", "rgb(47, 115, 240)");
    await expect(page.getByText(/purple|violet/i)).toHaveCount(0);
    await expect(page.getByText("Brand blue scale")).toBeVisible();

    const purplePaint = await page.locator("body *").evaluateAll((elements) => {
      const painted: Array<{
        element: string;
        property: string;
        value: string;
      }> = [];
      const properties = [
        "color",
        "backgroundColor",
        "borderTopColor",
        "borderRightColor",
        "borderBottomColor",
        "borderLeftColor",
        "fill",
        "stroke",
      ] as const;

      const hueFor = (value: string) => {
        const match = value.match(
          /rgba?\(\s*(\d+(?:\.\d+)?)\D+(\d+(?:\.\d+)?)\D+(\d+(?:\.\d+)?)(?:\D+(\d+(?:\.\d+)?))?\s*\)/,
        );
        if (!match || Number(match[4] ?? 1) === 0) return null;
        const [r, g, b] = match
          .slice(1, 4)
          .map(Number)
          .map((n) => n / 255);
        const max = Math.max(r!, g!, b!);
        const min = Math.min(r!, g!, b!);
        const delta = max - min;
        if (delta < 0.08) return null;
        let hue = 0;
        if (max === r) hue = 60 * (((g! - b!) / delta) % 6);
        else if (max === g) hue = 60 * ((b! - r!) / delta + 2);
        else hue = 60 * ((r! - g!) / delta + 4);
        return hue < 0 ? hue + 360 : hue;
      };

      for (const element of elements) {
        const style = getComputedStyle(element);
        for (const property of properties) {
          const value = style[property];
          const hue = hueFor(value);
          if (hue !== null && hue >= 245 && hue <= 320) {
            painted.push({
              element: element.tagName.toLowerCase(),
              property,
              value,
            });
          }
        }
      }
      return painted.slice(0, 20);
    });

    expect(purplePaint).toEqual([]);
  });

  test("operates the real component states", async ({ page }) => {
    const liveSwitch = page.getByRole("switch", { name: "Live state" });
    await liveSwitch.scrollIntoViewIfNeeded();
    await expect(liveSwitch).not.toBeChecked();
    await liveSwitch.click();
    await expect(liveSwitch).toBeChecked();

    await page.getByRole("button", { name: "Show popover demo" }).click();
    await expect(
      page.locator("#design-popover-demo").getByText("typescript"),
    ).toBeVisible();
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: /Open command menu/ }).click();
    await expect(
      page.getByPlaceholder("Type a command or search…"),
    ).toBeFocused();
    await page.getByPlaceholder("Type a command or search…").fill("send");
    await expect(
      page.getByText("Send the record", { exact: true }),
    ).toBeVisible();
    await page.keyboard.press("Escape");

    await expect(page.locator('[data-slot="button"]')).not.toHaveCount(0);
    await expect(page.locator('[data-slot="input"]')).not.toHaveCount(0);
    await expect(page.locator('[data-slot="row"]')).not.toHaveCount(0);
    await expect(
      page.getByText("RecordCard", { exact: false }),
    ).not.toHaveCount(0);
  });

  test("has no page errors or horizontal overflow", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.reload({ waitUntil: "domcontentloaded" });

    const dimensions = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(dimensions.scrollWidth).toBeLessThanOrEqual(
      dimensions.clientWidth + 1,
    );
    expect(errors).toEqual([]);
  });
});

test.describe("Buffalo Projects design library on mobile", () => {
  test.setTimeout(60_000);
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });

  test("keeps the library usable without overflow", async ({ page }) => {
    await page.goto("/", { waitUntil: "networkidle", timeout: 45_000 });
    await expect(page).toHaveURL(/\/design$/);
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "One system. Real components.",
      }),
    ).toBeVisible();
    await expect(
      page
        .getByRole("navigation", { name: "Design library sections" })
        .getByRole("link", { name: "Color", exact: true }),
    ).toBeVisible();

    const dimensions = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(dimensions.scrollWidth).toBeLessThanOrEqual(
      dimensions.clientWidth + 1,
    );
  });
});

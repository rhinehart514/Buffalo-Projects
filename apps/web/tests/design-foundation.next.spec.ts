import { expect, test, type Page } from "@playwright/test";

async function openWorkbench(page: Page) {
  await page.goto("/design", { waitUntil: "domcontentloaded" });
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Inspect the system while it works.",
    }),
  ).toBeVisible();
}

test.describe("Buffalo Projects system workbench", () => {
  test("opens with an operable specimen instead of a marketing hero", async ({
    page,
  }) => {
    await openWorkbench(page);

    await expect(
      page.locator('[data-ui-foundation="buffalo-workbench"]'),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Local capacity, visibly connected." }),
    ).toBeVisible();
    await expect(
      page.getByText("Direction study · not a public claim"),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        name: "Pill controls. Glass layers. Work in motion.",
      }),
    ).toHaveCount(0);

    await page.getByRole("tab", { name: "Tokens" }).click();
    await expect(page.getByText("--bp-signal-active")).toBeVisible();
    await page.getByRole("tab", { name: "Composition" }).click();
    await expect(page.getByText("7 stable primitives")).toBeVisible();
  });

  test("states expose honest status and recovery", async ({ page }) => {
    await openWorkbench(page);

    await page.getByRole("button", { name: "Loading", exact: true }).click();
    await expect(
      page.getByText("Checking the current public facts", { exact: true }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Empty", exact: true }).click();
    await expect(
      page.getByText("No Open Cohort session is scheduled"),
    ).toBeVisible();

    await page.getByRole("button", { name: "Error", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Try the check again" }),
    ).toBeVisible();

    await page
      .getByRole("button", { name: "Permission limited", exact: true })
      .click();
    await expect(
      page.getByText("Private project context stays private"),
    ).toBeVisible();
  });

  test("viewport, material, and source controls change real state", async ({
    page,
  }) => {
    await openWorkbench(page);

    await page.getByRole("radio", { name: "Mobile preview" }).click();
    await expect(page.locator('[data-preview-size="mobile"]')).toBeVisible();

    await page.getByRole("radio", { name: "Workspace register" }).click();
    await expect(
      page.locator('[data-ui-foundation="buffalo-workbench"]'),
    ).toHaveAttribute("data-material", "workspace");

    await page.getByRole("tab", { name: "References" }).click();
    await page.getByRole("textbox", { name: "Filter references" }).fill("Felt");
    await expect(page.getByRole("link", { name: /Felt/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /Glide/ })).toHaveCount(0);
  });

  test("mobile inspector is a focus-restoring overlay and layout does not overflow", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openWorkbench(page);

    const inspector = page.getByRole("button", {
      name: "Inspect selected object",
    });
    await inspector.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByText("Object inspector")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(inspector).toBeFocused();

    const dimensions = await page.evaluate(() => ({
      clientWidth: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
    }));
    expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.clientWidth);
  });

  test("keyboard focus and reduced motion remain explicit", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openWorkbench(page);

    await page.keyboard.press("Tab");
    const focused = page.locator(":focus");
    await expect(focused).toBeVisible();
    const focusStyle = await focused.evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        outlineStyle: style.outlineStyle,
        outlineWidth: style.outlineWidth,
      };
    });
    expect(focusStyle.outlineStyle).not.toBe("none");
    expect(Number.parseFloat(focusStyle.outlineWidth)).toBeGreaterThanOrEqual(
      2,
    );

    const duration = await page
      .locator('[data-ui-foundation="buffalo-workbench"]')
      .evaluate((element) =>
        getComputedStyle(element).getPropertyValue("--bp-motion-layer").trim(),
      );
    expect(duration).toBe("0ms");
  });
});

import { expect, test } from "@playwright/test";
import { getViolations, injectAxe } from "axe-playwright";

test.describe("Design Library — selection and disclosure", () => {
  test("runs the source-backed Jobs composition and remains accessible", async ({
    page,
  }) => {
    await page.goto("/design/components#selection-disclosure", {
      waitUntil: "networkidle",
    });

    const section = page.locator("#selection-disclosure");
    await expect(section).toContainText("Source-backed Jobs");
    await expect(
      section.getByText("Prototype Fixtures", { exact: false }),
    ).toBeVisible();

    await section
      .getByRole("button", { name: "Keep privately" })
      .first()
      .click();
    await expect(section.getByRole("tab", { name: /Saved 2/ })).toBeVisible();

    await section.getByRole("button", { name: /Why shown/ }).click();
    await expect(section.getByText("Confirmed facts used")).toBeVisible();
    await section.getByRole("button", { name: "Useful", exact: true }).click();
    await expect(
      section.getByRole("button", { name: "Useful", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");

    const location = section.getByRole("combobox", { name: "Location" });
    await location.fill("Buffalo");
    await page.getByRole("option", { name: /Buffalo · in person/ }).click();
    await expect(location).toHaveValue("Buffalo · in person");

    await injectAxe(page);
    const violations = await getViolations(page, "#selection-disclosure", {
      runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"],
    });
    expect(violations).toEqual([]);
  });

  test("keeps the composition usable at 390px", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/design/components#selection-disclosure", {
      waitUntil: "networkidle",
    });

    const section = page.locator("#selection-disclosure");
    await expect(section.getByRole("tab", { name: "All jobs" })).toBeVisible();
    await section.getByRole("button", { name: /Why shown/ }).click();
    await expect(section.getByText("Still unknown")).toBeVisible();

    const overflow = await section.evaluate(
      (element) => element.scrollWidth - element.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(1);
  });
});

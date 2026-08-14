import { expect, test } from "@playwright/test";
import { getViolations, injectAxe } from "axe-playwright";

test.describe("Design Directions laboratory", () => {
  test("reproduces a Jobs judgment state from the URL and keeps interactions in place", async ({
    page,
  }) => {
    await page.goto(
      "/design?direction=ledger&journey=jobs&state=source-unknown",
      { waitUntil: "networkidle" },
    );

    await expect(
      page.getByRole("heading", { name: "Civic Ledger" }),
    ).toBeVisible();
    await expect(page.getByText("Source status unknown").first()).toBeVisible();

    await page.getByRole("button", { name: "Why shown" }).first().click();
    await expect(page.getByText("Confirmed facts")).toBeVisible();
    await expect(page.getByText("Originating source")).toBeVisible();

    await page.getByRole("button", { name: "Keep privately" }).first().click();
    await expect(
      page.getByRole("button", { name: "Saved privately" }).first(),
    ).toBeVisible();

    await page.getByRole("button", { name: "Workshop Canvas" }).click();
    await expect(page).toHaveURL(/direction=canvas/);
    await expect(
      page.getByRole("heading", { name: "Workshop Canvas" }),
    ).toBeVisible();
  });

  test("completes accountless Open Cohort interest without turning it into signup", async ({
    page,
  }) => {
    await page.goto("/design?direction=ribbon&journey=cohort&state=ready", {
      waitUntil: "networkidle",
    });

    await page
      .getByRole("textbox", { name: "Email" })
      .fill("local@example.com");
    await page
      .getByRole("checkbox", { name: /email me when dates are ready/i })
      .click();
    await page.getByRole("button", { name: "Register interest" }).click();

    await expect(page.getByRole("status")).toContainText("Interest saved");
    await expect(page.getByText(/no account was created/i)).toBeVisible();
  });

  test("tends a Project through status, Update, and next step", async ({
    page,
  }) => {
    await page.goto("/design?direction=canvas&journey=workspace&state=ready", {
      waitUntil: "networkidle",
    });

    await page.getByRole("button", { name: "Paused" }).click();
    await expect(page.getByRole("button", { name: "Paused" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await page
      .getByRole("textbox", { name: "What changed?" })
      .fill("Mapped the first public Jobs source.");
    await page.getByRole("button", { name: "Add Update" }).click();

    await expect(
      page.getByText("Mapped the first public Jobs source."),
    ).toBeVisible();
    await expect(page.getByText("Next step")).toBeVisible();
  });

  for (const direction of ["ledger", "canvas", "ribbon"] as const) {
    test(`${direction} remains usable at a narrow width`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(
        `/design?direction=${direction}&journey=jobs&state=ready`,
        { waitUntil: "networkidle" },
      );

      await expect(page.locator("main h1")).toBeVisible();
      const width = await page.evaluate(() => ({
        scroll: document.documentElement.scrollWidth,
        client: document.documentElement.clientWidth,
      }));
      expect(width.scroll).toBe(width.client);
    });
  }

  test("keeps every judgment state URL-addressable", async ({ page }) => {
    await page.goto("/design?direction=ledger&journey=jobs&state=ready", {
      waitUntil: "networkidle",
    });
    const state = page.getByLabel("State");

    for (const value of [
      "loading",
      "empty",
      "active",
      "selected",
      "disabled",
      "error",
      "success",
      "saved",
      "source-unknown",
      "disclosure-open",
      "unavailable",
    ]) {
      await state.selectOption(value);
      await expect(page).toHaveURL(new RegExp(`state=${value}`));
      await expect(
        page.getByRole("heading", { name: "Civic Ledger" }),
      ).toBeVisible();
    }
  });

  test("honors reduced motion and has no serious accessibility violations", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/design?direction=ribbon&journey=cohort&state=selected", {
      waitUntil: "networkidle",
    });

    await injectAxe(page);
    const violations = await getViolations(page, undefined, {
      runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"],
    });
    expect(
      violations.filter(
        (violation) =>
          violation.impact === "serious" || violation.impact === "critical",
      ),
    ).toEqual([]);
  });

  test("keeps the lab operable at 200 percent zoom", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/design?direction=canvas&journey=workspace&state=ready", {
      waitUntil: "networkidle",
    });
    await page.evaluate(() => {
      document.documentElement.style.zoom = "2";
    });

    await expect(
      page.getByRole("heading", { name: "Workshop Canvas" }),
    ).toBeVisible();
    const width = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
    }));
    expect(width.scroll).toBeLessThanOrEqual(width.client);
  });
});

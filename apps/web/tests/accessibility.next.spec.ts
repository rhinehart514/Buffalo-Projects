import { test, expect } from "@playwright/test";

import { openMap } from "./support/openMap";

// axe runs over every public page in a11y-axe-sweep.next.spec.ts.

test.describe("Accessibility — Keyboard Navigation", () => {
  test("Tab moves from the brand along the bar into the page, each with a visible focus", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const bar = page.locator("[data-public-bar]");
    await bar.getByRole("link", { name: "Buffalo Projects home" }).focus();

    for (const control of [
      bar.getByRole("button", { name: "Sign in" }),
      page.locator("[data-asks]").getByRole("textbox"),
    ]) {
      await page.keyboard.press("Tab");
      await expect(control).toBeFocused();
      const shown = await control.evaluate((element) => {
        // The question's ring is drawn round the whole field, its form.
        return [element, element.closest("form")].some((each) => {
          const styles = each && getComputedStyle(each);
          return (
            styles &&
            (styles.outlineStyle !== "none" || styles.boxShadow !== "none")
          );
        });
      });
      expect(shown).toBe(true);
    }
  });
});

test.describe("Accessibility — Heading Hierarchy", () => {
  const pages = [
    { path: "/", name: "Home" },
    { path: "/projects", name: "Projects" },
    { path: "/developers", name: "Developers" },
  ];

  for (const { path, name } of pages) {
    test(`${name} page has correct heading hierarchy`, async ({ page }) => {
      await page.goto(path, { waitUntil: "networkidle" });
      await expect(page.locator("h1").first()).toBeVisible({
        timeout: 15000,
      });

      // Get all headings and their levels
      const headings = await page.evaluate(() => {
        const result: { level: number; text: string }[] = [];
        document.querySelectorAll("h1, h2, h3, h4, h5, h6").forEach((el) => {
          result.push({
            level: parseInt(el.tagName[1]),
            text: el.textContent?.trim().slice(0, 50) || "",
          });
        });
        return result;
      });

      // Should have exactly one h1
      const h1s = headings.filter((h) => h.level === 1);
      expect(h1s.length).toBe(1);

      // No heading should skip levels (e.g., h1 -> h3 without h2)
      for (let i = 1; i < headings.length; i++) {
        const prev = headings[i - 1].level;
        const curr = headings[i].level;
        // Can go deeper by 1, stay same, or go back to any level
        if (curr > prev) {
          expect(curr - prev).toBeLessThanOrEqual(1);
        }
      }
    });
  }
});

test.describe("Accessibility — Form Labels", () => {
  test("signin form inputs have ARIA labels", async ({ page }) => {
    await page.goto("/signin", { waitUntil: "domcontentloaded" });

    // The door field opens from "Continue with email" and is named by its label.
    await page.getByRole("button", { name: "Continue with email" }).click();
    const doorEmail = page.getByRole("textbox", { name: "Email address" });
    await expect(doorEmail).toBeVisible();
    await expect(doorEmail).toHaveAttribute("type", "email");
    await expect(doorEmail).toHaveAttribute("autocomplete", "email");

    // The password form opens on request and labels both of its fields.
    await page.getByRole("button", { name: "Use a password" }).click();
    await expect(page.getByLabel("Email", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
  });
});

test.describe("Accessibility — Skip Link", () => {
  test("the Map skip link reveals on focus and moves focus to results", async ({
    page,
  }) => {
    await openMap(page);

    const skipLink = page.locator('a[href="#map-results"]');
    const results = page.locator("#map-results");
    await expect(skipLink).toHaveCount(1);
    await expect(results).toHaveCount(1);

    await skipLink.focus();
    await expect(skipLink).toBeFocused();
    await expect(skipLink).toBeVisible();
    await page.keyboard.press("Enter");

    await expect(page).toHaveURL(/#map-results$/);
    await expect(results).toBeFocused();
  });
});

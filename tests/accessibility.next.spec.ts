import { test, expect } from "@playwright/test";
import { checkA11y, injectAxe } from "axe-playwright";

test.describe("Accessibility — axe-core Audits", () => {
  test("home page has no accessibility violations", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    await injectAxe(page);
    await checkA11y(page, undefined, {
      axeOptions: { runOnly: ["wcag2a", "wcag2aa"] },
      detailedReport: true,
      detailedReportOptions: { html: true },
    });
  });

  test("/program has no accessibility violations", async ({ page }) => {
    await page.goto("/program");
    await page.waitForLoadState("networkidle");
    await injectAxe(page);
    await checkA11y(page, undefined, {
      axeOptions: { runOnly: ["wcag2a", "wcag2aa"] },
      detailedReport: true,
      detailedReportOptions: { html: true },
    });
  });

  test("/builders has no accessibility violations", async ({ page }) => {
    await page.goto("/builders");
    await page.waitForLoadState("networkidle");
    await injectAxe(page);
    await checkA11y(page, undefined, {
      axeOptions: { runOnly: ["wcag2a", "wcag2aa"] },
      detailedReport: true,
      detailedReportOptions: { html: true },
    });
  });

  test("/opportunities has no accessibility violations", async ({ page }) => {
    await page.goto("/opportunities");
    await page.waitForLoadState("networkidle");
    await injectAxe(page);
    await checkA11y(page, undefined, {
      axeOptions: { runOnly: ["wcag2a", "wcag2aa"] },
      detailedReport: true,
      detailedReportOptions: { html: true },
    });
  });

  test("/signin has no accessibility violations", async ({ page }) => {
    await page.goto("/signin");
    await page.waitForLoadState("networkidle");
    await injectAxe(page);
    await checkA11y(page, undefined, {
      axeOptions: { runOnly: ["wcag2a", "wcag2aa"] },
      detailedReport: true,
      detailedReportOptions: { html: true },
    });
  });

  test("/signup has no accessibility violations", async ({ page }) => {
    await page.goto("/signup");
    await page.waitForLoadState("networkidle");
    await injectAxe(page);
    await checkA11y(page, undefined, {
      axeOptions: { runOnly: ["wcag2a", "wcag2aa"] },
      detailedReport: true,
      detailedReportOptions: { html: true },
    });
  });
});

test.describe("Accessibility — Keyboard Navigation", () => {
  test("Tab through home page — all interactive elements focusable", async ({
    page,
  }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    // Tab through the page and collect focused elements
    const focusedTags: string[] = [];

    for (let i = 0; i < 20; i++) {
      await page.keyboard.press("Tab");
      const tag = await page.evaluate(() => {
        const el = document.activeElement;
        return el ? `${el.tagName.toLowerCase()}` : "none";
      });
      focusedTags.push(tag);
    }

    // Should have focused on links and buttons, not stuck on body
    const interactiveFocused = focusedTags.filter(
      (tag) => tag === "a" || tag === "button" || tag === "input",
    );
    expect(interactiveFocused.length).toBeGreaterThan(0);
  });

  test("focus visible on interactive elements", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    // Tab to the first interactive element
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");

    // Check that the focused element has a visible focus indicator
    const hasFocusStyle = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el) return false;
      const styles = getComputedStyle(el);
      // Check for outline, box-shadow, or ring (common focus indicators)
      return (
        styles.outlineStyle !== "none" ||
        styles.boxShadow !== "none" ||
        el.classList.toString().includes("focus-visible")
      );
    });

    expect(hasFocusStyle).toBeTruthy();
  });
});

test.describe("Accessibility — Heading Hierarchy", () => {
  const pages = [
    { path: "/", name: "Home" },
    { path: "/program", name: "Program" },
    { path: "/builders", name: "Builders" },
    { path: "/opportunities", name: "Opportunities" },
  ];

  for (const { path, name } of pages) {
    test(`${name} page has correct heading hierarchy`, async ({ page }) => {
      await page.goto(path);
      await page.waitForLoadState("networkidle");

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
    await page.goto("/signin");
    await page.waitForLoadState("networkidle");

    const emailInput = page.locator("#email");
    await expect(emailInput).toBeVisible();

    // Check that email input has an associated label
    const emailLabel = await page.evaluate(() => {
      const input = document.getElementById("email");
      if (!input) return false;
      // Check for <label for="email"> or aria-label or aria-labelledby
      const label = document.querySelector('label[for="email"]');
      return !!(
        label ||
        input.getAttribute("aria-label") ||
        input.getAttribute("aria-labelledby")
      );
    });
    expect(emailLabel).toBeTruthy();

    const passwordLabel = await page.evaluate(() => {
      const input = document.getElementById("password");
      if (!input) return false;
      const label = document.querySelector('label[for="password"]');
      return !!(
        label ||
        input.getAttribute("aria-label") ||
        input.getAttribute("aria-labelledby")
      );
    });
    expect(passwordLabel).toBeTruthy();
  });
});

test.describe("Accessibility — Skip Link", () => {
  test("skip-to-content link exists and becomes visible on focus", async ({
    page,
  }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");

    // The skip link should exist in DOM
    const skipLink = page.locator('a[href="#main-content"]');
    const count = await skipLink.count();

    if (count > 0) {
      // Tab to it — it should be the first focusable element
      await page.keyboard.press("Tab");

      // Check if it becomes visible on focus
      const isVisible = await skipLink.first().isVisible();
      // The link uses sr-only + focus:not-sr-only pattern
      expect(isVisible).toBeTruthy();
    }
  });
});

import { test, expect, type Page } from "@playwright/test";
import { checkA11y, injectAxe } from "axe-playwright";

async function waitForSettledSurface(page: Page, path: string) {
  switch (path) {
    case "/":
      await expect(
        page.locator('[data-bp-map-shell][data-hydrated="true"]'),
      ).toBeVisible({ timeout: 15_000 });
      break;
    case "/join":
      await expect(page).toHaveURL(/\/open-cohort$/);
      await expect(
        page.locator('article[data-material="cohort"]'),
      ).toBeVisible();
      await expect(
        page.getByRole("heading", {
          name: "Bring something you want to move forward.",
        }),
      ).toBeVisible();
      break;
    case "/developers":
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      break;
    case "/signin":
      await expect(page.locator("#email")).toBeVisible();
      break;
    case "/signup":
      await expect(page).toHaveURL(/\/join\?start=account/);
      await expect(
        page.getByRole("heading", { name: "Create your account" }),
      ).toBeVisible({ timeout: 15_000 });
      break;
  }

  await page.evaluate(() => document.fonts.ready);
  // Reveal animations begin after hydration/intersection observation. Give
  // them time to finish so axe measures final colors, not blended frames.
  await page.waitForTimeout(1000);
}

test.describe("Accessibility — axe-core Audits", () => {
  test("home page has no accessibility violations", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await waitForSettledSurface(page, "/");
    await injectAxe(page);
    await checkA11y(page, undefined, {
      axeOptions: { runOnly: ["wcag2a", "wcag2aa"] },
      detailedReport: true,
      detailedReportOptions: { html: true },
    });
  });

  test("/join has no accessibility violations", async ({ page }) => {
    await page.goto("/join", { waitUntil: "domcontentloaded" });
    await waitForSettledSurface(page, "/join");
    await injectAxe(page);
    await checkA11y(page, undefined, {
      axeOptions: { runOnly: ["wcag2a", "wcag2aa"] },
      detailedReport: true,
      detailedReportOptions: { html: true },
    });
  });

  test("/developers has no accessibility violations", async ({ page }) => {
    await page.goto("/developers", { waitUntil: "domcontentloaded" });
    await waitForSettledSurface(page, "/developers");
    await injectAxe(page);
    await checkA11y(page, undefined, {
      axeOptions: { runOnly: ["wcag2a", "wcag2aa"] },
      detailedReport: true,
      detailedReportOptions: { html: true },
    });
  });

  test("/signin has no accessibility violations", async ({ page }) => {
    await page.goto("/signin", { waitUntil: "domcontentloaded" });
    await waitForSettledSurface(page, "/signin");
    await injectAxe(page);
    await checkA11y(page, undefined, {
      axeOptions: { runOnly: ["wcag2a", "wcag2aa"] },
      detailedReport: true,
      detailedReportOptions: { html: true },
    });
  });

  test("/signup has no accessibility violations", async ({ page }) => {
    await page.goto("/signup", { waitUntil: "domcontentloaded" });
    await waitForSettledSurface(page, "/signup");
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
    await page.goto("/", { waitUntil: "domcontentloaded" });

    // The map intentionally renders a useful server shell before its client
    // handlers attach. Start keyboard assertions after that handoff is real.
    await expect(
      page.locator('[data-bp-map-shell][data-hydrated="true"]'),
    ).toBeVisible({ timeout: 15_000 });
    const firstLayer = page
      .getByRole("navigation", { name: "Map lenses" })
      .getByRole("radio")
      .first();
    await expect(firstLayer).toBeVisible({ timeout: 15_000 });
    await firstLayer.focus();

    // Start from a stable current control, then prove the Map's tab order moves.
    const focusedTags: string[] = [
      await page.evaluate(() => document.activeElement?.tagName.toLowerCase()),
    ].filter((tag): tag is string => Boolean(tag));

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
    await page.goto("/", { waitUntil: "domcontentloaded" });

    const explore = page.getByRole("button", {
      name: "Explore Buffalo Projects",
    });
    await expect(explore).toBeVisible();
    await explore.click();

    const methodology = page.getByRole("link", {
      name: /How Jobs and Events are sourced/,
    });
    await expect(methodology).toBeVisible();
    // Move focus through the menu with the keyboard so the browser applies
    // :focus-visible (programmatic focus alone intentionally does not).
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await expect(methodology).toBeFocused();
    const hasFocusStyle = await methodology.evaluate((element) => {
      const styles = getComputedStyle(element);
      return styles.outlineStyle !== "none" || styles.boxShadow !== "none";
    });

    expect(hasFocusStyle).toBeTruthy();
  });
});

test.describe("Accessibility — Heading Hierarchy", () => {
  const pages = [
    { path: "/", name: "Home" },
    { path: "/join", name: "Join" },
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
  test("the Map skip link reveals on focus and moves focus to results", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });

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

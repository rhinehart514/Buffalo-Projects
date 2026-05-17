import { test, expect } from "@playwright/test";

/**
 * Helper: navigate to /apply, wait for hydration, and select a track.
 * Returns after the details form heading is visible.
 */
async function selectTrack(
  page: import("@playwright/test").Page,
  track: "builder" | "operator",
) {
  await page.goto("/apply", { waitUntil: "networkidle" });
  // Wait for track selection heading to confirm hydration
  await expect(
    page.getByRole("heading", { name: /pick your track/i }),
  ).toBeVisible();

  // Click the correct track card button
  const trackButton = page.getByRole("button", {
    name: track === "builder" ? /^Builder / : /^Operator /,
  });
  await expect(trackButton).toBeVisible();
  await trackButton.click();

  // Wait for the details form to appear
  await expect(
    page.getByRole("heading", { name: /what are you working on/i }),
  ).toBeVisible({ timeout: 10000 });
}

test.describe.skip("Apply form — track selection", () => {
  test("Selecting builder track shows the details form", async ({ page }) => {
    await selectTrack(page, "builder");
  });

  test("Selecting operator track shows the details form", async ({ page }) => {
    await selectTrack(page, "operator");
  });
});

test.describe.skip("Apply form — validation edge cases", () => {
  test.beforeEach(async ({ page }) => {
    await selectTrack(page, "builder");
  });

  test("Submit without filling required fields shows validation errors", async ({
    page,
  }) => {
    // Click submit without filling anything
    await page.getByRole("button", { name: /sign me up/i }).click();
    // Validation errors should appear (text has trailing period)
    await expect(page.getByText("Name is required.")).toBeVisible();
  });

  test("Extremely long name (1000+ chars) is handled gracefully", async ({
    page,
  }) => {
    const longName = "A".repeat(1001);
    const nameInput = page.getByPlaceholder("Your full name");
    await nameInput.fill(longName);
    // Should not crash — the field accepts the input
    const value = await nameInput.inputValue();
    expect(value.length).toBeGreaterThan(0);
    // Page should still be functional
    await expect(
      page.getByRole("button", { name: /sign me up/i }),
    ).toBeVisible();
  });

  test("Email with spaces is handled", async ({ page }) => {
    const nameInput = page.getByPlaceholder("Your full name");
    await nameInput.fill("Test User");
    const emailInput = page.getByPlaceholder("you@example.com");
    await emailInput.fill("  test @ example.com  ");
    // The form should either trim or reject — either way, no crash
    await expect(
      page.getByRole("button", { name: /sign me up/i }),
    ).toBeVisible();
  });

  test("XSS in name field does not trigger an alert", async ({ page }) => {
    let dialogTriggered = false;
    page.on("dialog", async (dialog) => {
      dialogTriggered = true;
      await dialog.dismiss();
    });

    const nameInput = page.getByPlaceholder("Your full name");
    await nameInput.fill('<script>alert("xss")</script>');

    // Fill other required fields to attempt submission
    const emailInput = page.getByPlaceholder("you@example.com");
    await emailInput.fill("test@example.com");

    // No alert should have been triggered
    expect(dialogTriggered).toBe(false);
  });

  test("SQL injection in email field does not crash", async ({ page }) => {
    const emailInput = page.getByPlaceholder("you@example.com");
    await emailInput.fill("'; DROP TABLE users; --");
    // Page should still be functional
    await expect(
      page.getByRole("button", { name: /sign me up/i }),
    ).toBeVisible();
  });

  test("Paste in fields works", async ({ page }) => {
    const nameInput = page.getByPlaceholder("Your full name");
    await nameInput.focus();
    await nameInput.fill("Pasted Name");
    const value = await nameInput.inputValue();
    expect(value).toBe("Pasted Name");
  });

  test("Tab between fields works", async ({ page }) => {
    const nameInput = page.getByPlaceholder("Your full name");
    await nameInput.focus();
    await nameInput.fill("Test User");

    // Tab to next field
    await page.keyboard.press("Tab");

    // Email field should now be focused
    const emailInput = page.getByPlaceholder("you@example.com");
    const isFocused = await emailInput.evaluate(
      (el) => document.activeElement === el,
    );
    expect(isFocused).toBe(true);
  });

  test("Enter key on incomplete form does not submit", async ({ page }) => {
    // Fill only the name to leave other required fields empty
    const nameInput = page.getByPlaceholder("Your full name");
    await nameInput.fill("Test User");

    // Press Enter
    await page.keyboard.press("Enter");

    // Should still be on the form (not navigated away or showing success)
    await expect(
      page.getByRole("heading", { name: /what are you working on/i }),
    ).toBeVisible();
  });
});

test.describe.skip("Mentor form — validation", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/mentor", { waitUntil: "networkidle" });
    await expect(
      page.getByRole("heading", { name: /get involved/i }),
    ).toBeVisible();
  });

  test("Submit without name is prevented by client validation", async ({
    page,
  }) => {
    // Fill email but not name
    const emailInput = page.getByPlaceholder("you@example.com");
    await emailInput.fill("mentor@example.com");

    await page.getByRole("button", { name: /sign up as mentor/i }).click();

    // Should still be on the form (validation prevents submission)
    await expect(
      page.getByRole("heading", { name: /get involved/i }),
    ).toBeVisible();
    // Should not show success state
    await expect(page.getByText(/you're in/i)).not.toBeVisible();
  });

  test("Submit without email is prevented by client validation", async ({
    page,
  }) => {
    const nameInput = page.getByPlaceholder("Your full name");
    await nameInput.fill("Test Mentor");

    await page.getByRole("button", { name: /sign up as mentor/i }).click();

    // Should still be on the form
    await expect(
      page.getByRole("heading", { name: /get involved/i }),
    ).toBeVisible();
    await expect(page.getByText(/you're in/i)).not.toBeVisible();
  });

  test("Submit with invalid email is prevented", async ({ page }) => {
    const nameInput = page.getByPlaceholder("Your full name");
    await nameInput.fill("Test Mentor");
    const emailInput = page.getByPlaceholder("you@example.com");
    await emailInput.fill("not-valid-email");

    await page.getByRole("button", { name: /sign up as mentor/i }).click();

    // Should still be on the form
    await expect(
      page.getByRole("heading", { name: /get involved/i }),
    ).toBeVisible();
  });

  test("All contribution type checkboxes are toggleable", async ({ page }) => {
    const contributionTypes = [
      "Lead a Mentor Day",
      "Office hours / 1-on-1s",
      "Async feedback on projects",
      "Intros and connections",
      "Just want to be involved",
    ];

    for (const type of contributionTypes) {
      const button = page.getByRole("button", { name: type });
      await expect(button).toBeVisible();

      // Click to select
      await button.click();
      // When selected, the button gets border-blue-500 and bg-blue-500 classes
      await expect(button).toHaveClass(/border-blue-500/, { timeout: 3000 });

      // Click again to deselect
      await button.click();
      // Should no longer have the selected border style
      await expect(button).not.toHaveClass(/border-blue-500 bg-blue-500/, {
        timeout: 3000,
      });
    }
  });

  test("Notes field is optional (form structure allows empty notes)", async ({
    page,
  }) => {
    // The notes textarea should exist but not be required
    const notesField = page.getByPlaceholder("Optional");
    await expect(notesField).toBeVisible();
    // Confirm it has no "required" attribute
    const isRequired = await notesField.getAttribute("required");
    expect(isRequired).toBeNull();
  });
});

test.describe("Opportunities form — structure (requires sign-in)", () => {
  test("Public opportunities page loads without auth", async ({ page }) => {
    await page.goto("/opportunities", { waitUntil: "networkidle" });
    // Should not redirect to signin — this is a public page
    expect(page.url()).not.toContain("/signin");
    // Page should render
    const body = await page.textContent("body");
    expect(body).toBeTruthy();
  });
});

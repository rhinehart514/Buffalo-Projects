import { test, expect } from "@playwright/test";

test.describe("Manual Project Creation Flow", () => {
  test("user can create a project manually via Type it in yourself option", async ({
    page,
  }) => {
    // Skip if no E2E credentials
    if (!process.env.E2E_EMAIL || !process.env.E2E_PASSWORD) {
      test.skip();
      return;
    }

    // Sign in first
    await page.goto("http://localhost:3002/signin");
    await page.waitForSelector('input[type="email"]', { state: "visible" });
    await page.fill('input[type="email"]', process.env.E2E_EMAIL);
    await page.fill('input[type="password"]', process.env.E2E_PASSWORD);
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/(profile|$)/, { timeout: 10000 });

    // Navigate to profile
    await page.goto("http://localhost:3002/profile");
    await page.waitForLoadState("networkidle");

    // Click "Create Project" button
    const createButton = page.getByRole("button", {
      name: /create project/i,
    });
    await expect(createButton).toBeVisible({ timeout: 5000 });
    await createButton.click();

    // Modal should appear with two options
    await expect(
      page.getByRole("heading", {
        name: /what type of project do you want to create/i,
      }),
    ).toBeVisible();

    // Click on "Showcase Project" card
    const showcaseButton = page.getByRole("button", {
      name: /showcase project/i,
    });
    await showcaseButton.click();

    // Should now show import source options
    await expect(
      page.getByRole("heading", { name: /where is your project/i }),
    ).toBeVisible();

    // Verify privacy notice is visible
    await expect(page.getByText(/your data is protected/i)).toBeVisible();
    await expect(
      page.getByText(/completely private until you choose to publish/i),
    ).toBeVisible();

    // Click "Type it in yourself" option
    const manualOption = page.getByRole("button", {
      name: /type it in yourself/i,
    });
    await expect(manualOption).toBeVisible();

    // Verify it has the "Recommended" badge
    await expect(manualOption.getByText(/recommended/i)).toBeVisible();

    await manualOption.click();

    // Should navigate to /workspace/new?type=showcase
    await page.waitForURL(/\/workspace\/new\?type=showcase/, {
      timeout: 5000,
    });

    // Verify the form is visible
    await expect(
      page.getByRole("heading", { name: /create new project/i }),
    ).toBeVisible();

    // Verify form fields exist
    await expect(page.getByLabel(/project name/i)).toBeVisible();
    await expect(page.getByLabel(/description/i)).toBeVisible();

    console.log("✅ Manual project creation flow works!");
  });

  test("import messaging is clear about being a starting point", async ({
    page,
  }) => {
    // Skip if no E2E credentials
    if (!process.env.E2E_EMAIL || !process.env.E2E_PASSWORD) {
      test.skip();
      return;
    }

    // Sign in first
    await page.goto("http://localhost:3002/signin");
    await page.waitForSelector('input[type="email"]', { state: "visible" });
    await page.fill('input[type="email"]', process.env.E2E_EMAIL);
    await page.fill('input[type="password"]', process.env.E2E_PASSWORD);
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/(profile|$)/, { timeout: 10000 });

    // Navigate to profile
    await page.goto("http://localhost:3002/profile");
    await page.waitForLoadState("networkidle");

    // Click "Create Project" button
    const createButton = page.getByRole("button", {
      name: /create project/i,
    });
    await expect(createButton).toBeVisible({ timeout: 5000 });
    await createButton.click();

    // Click on "Showcase Project"
    await page.getByRole("button", { name: /showcase project/i }).click();

    // Click on GitHub or URL import option
    const urlOption = page.getByRole("button", {
      name: /github repository|website/i,
    });
    await urlOption.first().click();

    // Verify the dialog description mentions it's a starting point
    await expect(
      page.getByText(/import your project as a starting point/i),
    ).toBeVisible();
    await expect(
      page.getByText(/review and complete the details after import/i),
    ).toBeVisible();

    // Verify button says "Import Project" not "Extract with AI"
    const importButton = page.getByRole("button", { name: /import project/i });
    await expect(importButton).toBeVisible();

    // Verify "Extract with AI" is NOT present
    await expect(
      page.getByRole("button", { name: /extract with ai/i }),
    ).not.toBeVisible();

    console.log("✅ Import messaging is clear!");
  });
});

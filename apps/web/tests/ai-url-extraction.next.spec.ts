import { expect, test } from "@playwright/test";

test.describe("AI URL Extraction Feature", () => {
  test.skip(
    !process.env.E2E_EMAIL || !process.env.E2E_PASSWORD,
    "AI extraction E2E requires live E2E_EMAIL and E2E_PASSWORD credentials.",
  );

  test.beforeEach(async ({ page }) => {
    await page.goto("/signin");
  });

  test("extracts GitHub project data automatically", async ({ page }) => {
    const email = process.env.E2E_EMAIL || "test@example.com";
    const password = process.env.E2E_PASSWORD || "testpassword";

    await page.fill('input[type="email"]', email);
    await page.fill('input[type="password"]', password);
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/profile/, { timeout: 10000 });

    const createButton = page.getByRole("button", {
      name: /create project|add project|new project/i,
    });
    if (await createButton.isVisible({ timeout: 2000 }).catch(() => false)) {
      await createButton.click();
    }

    const urlInput = page.locator(
      'input#external-link, input[placeholder*="github"]',
    );
    await expect(urlInput).toBeVisible({ timeout: 5000 });

    await urlInput.fill("https://github.com/google/adk-go");

    const aiIndicator = page.getByText(/AI will auto-fill|Extracting/i);
    await expect(aiIndicator).toBeVisible({ timeout: 2000 });

    await page.waitForTimeout(1000);

    const extractingText = page.getByText(/Extracting\.\.\./i);
    if (await extractingText.isVisible({ timeout: 2000 }).catch(() => false)) {
      await extractingText.waitFor({ state: "hidden", timeout: 15000 });
    }

    const successToast = page.getByText(/Project details extracted/i);
    const extractedDataBox = page.getByText(/AI extracted project details/i);

    await Promise.race([
      successToast.waitFor({ state: "visible", timeout: 15000 }),
      extractedDataBox.waitFor({ state: "visible", timeout: 15000 }),
    ]).catch(() => undefined);

    await page.screenshot({
      path: ".playwright-mcp/ai-extraction-test-01-form-filled.png",
      fullPage: true,
    });

    const projectNameValue = await page
      .locator("input#project-name")
      .inputValue();
    const descriptionValue = await page
      .locator("textarea#description")
      .inputValue();

    expect(projectNameValue.length).toBeGreaterThan(0);
    expect(descriptionValue.length).toBeGreaterThan(20);
  });

  test("handles invalid URLs gracefully", async ({ page }) => {
    await page.goto("/app");

    const createButton = page.getByRole("button", {
      name: /create project|add project|new project/i,
    });
    if (await createButton.isVisible({ timeout: 2000 }).catch(() => false)) {
      await createButton.click();
    }

    const urlInput = page.locator(
      'input#external-link, input[placeholder*="github"]',
    );
    await expect(urlInput).toBeVisible({ timeout: 5000 });

    await urlInput.fill("not-a-valid-url");
    await page.waitForTimeout(1000);

    const validationMsg = page.getByText(/Enter a valid URL/i);
    if (await validationMsg.isVisible({ timeout: 1000 }).catch(() => false)) {
      await expect(validationMsg).toBeVisible();
    }

    const aiIndicator = page.getByText(/AI will auto-fill|Extracting/i);
    const isAITriggered = await aiIndicator
      .isVisible({ timeout: 2000 })
      .catch(() => false);

    expect(isAITriggered).toBe(false);
  });

  test("shows an error toast for a non-existent repository", async ({
    page,
  }) => {
    await page.goto("/app");

    const createButton = page.getByRole("button", {
      name: /create project|add project|new project/i,
    });
    if (await createButton.isVisible({ timeout: 2000 }).catch(() => false)) {
      await createButton.click();
    }

    const urlInput = page.locator(
      'input#external-link, input[placeholder*="github"]',
    );
    await expect(urlInput).toBeVisible({ timeout: 5000 });

    await urlInput.fill(
      "https://github.com/this-user-definitely-does-not-exist-12345/fake-repo-67890",
    );
    await page.waitForTimeout(2000);

    const errorToast = page.getByText(/not found|failed|error/i);
    await expect(errorToast).toBeVisible({ timeout: 15000 });

    await page.screenshot({
      path: ".playwright-mcp/ai-extraction-test-02-error-handling.png",
      fullPage: true,
    });
  });
});

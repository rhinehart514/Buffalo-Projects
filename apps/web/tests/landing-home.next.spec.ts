import { expect, test } from "@playwright/test";

test.describe("In-person cohort landing", () => {
  test.setTimeout(60_000);

  test.beforeEach(async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded", timeout: 45_000 });
  });

  test("states the planned room and offers one interest path", async ({
    page,
  }) => {
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Learn and build with AI, in Buffalo.",
      }),
    ).toBeVisible();
    await expect(
      page.getByText("469 Franklin Makerspace", { exact: true }).first(),
    ).toBeVisible();
    await expect(page.getByText("First dates in planning.")).toBeVisible();
    await expect(
      page.getByText("Beginners and unfinished ideas are welcome.", {
        exact: false,
      }),
    ).toBeVisible();
    await expect(page.getByText(/5–8 PM/).first()).toBeVisible();
    await expect(page.getByText(/No pitches\. No paid funnel/)).toBeVisible();
    await expect(
      page.getByRole("heading", {
        level: 2,
        name: "Questions about the planned Open Cohort.",
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        level: 3,
        name: "What is Buffalo Projects?",
      }),
    ).toBeVisible();
    await expect(
      page.getByText(/learning or building with AI can register interest/i),
    ).toBeVisible();
    await expect(page.locator("#interest")).toBeVisible();
    await expect(
      page.getByRole("textbox", { name: "Email", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Register interest" }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: /apply/i })).toHaveCount(0);
  });

  test("keeps visible FAQ answers aligned with structured data", async ({
    page,
  }) => {
    const structuredData = await page
      .locator('script[type="application/ld+json"]')
      .textContent();

    expect(structuredData).toContain("FAQPage");
    expect(structuredData).toContain("What is Buffalo Projects?");
    expect(structuredData).toContain(
      "learn and build with AI alongside one another",
    );
  });

  test("serves current machine-readable discovery and social metadata", async ({
    page,
  }) => {
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      "content",
      "https://buffaloprojects.com/og-image.png",
    );

    const socialImage = await page.request.get("/og-image.png");
    expect(socialImage.ok()).toBe(true);

    const llmsResponse = await page.request.get("/llms.txt");
    expect(llmsResponse.ok()).toBe(true);
    const llmsBody = await llmsResponse.text();
    expect(llmsBody).toContain("no cohort is active");
    expect(llmsBody).toContain("https://buffaloprojects.com/jobs");
    expect(llmsBody).toContain("https://buffaloprojects.com/jobs/hiring-beta");
  });

  test("does not restore record-first acquisition", async ({ page }) => {
    await expect(page.getByText("Start my record")).toHaveCount(0);
    await expect(page.getByText("Agent-readable")).toHaveCount(0);
    await expect(
      page.getByText("It writes itself from your tools."),
    ).toHaveCount(0);
  });

  test("has no horizontal overflow", async ({ page }) => {
    const dimensions = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(dimensions.scrollWidth).toBeLessThanOrEqual(
      dimensions.clientWidth + 1,
    );
  });

  test("has no page errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(
      page.getByRole("heading", {
        name: "Learn and build with AI, in Buffalo.",
      }),
    ).toBeVisible();
    expect(errors).toEqual([]);
  });
});

test.describe("In-person cohort landing on mobile", () => {
  test.setTimeout(60_000);
  test.use({ viewport: { width: 390, height: 844 } });

  test("keeps the interest action visible without overflow", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "domcontentloaded", timeout: 45_000 });
    await expect(page.locator("#interest")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Register interest" }),
    ).toBeVisible();
    const primaryAction = page
      .getByRole("link", { name: "Register interest" })
      .first();
    const actionBox = await primaryAction.boundingBox();
    expect(actionBox?.y).toBeLessThan(844);
    const dimensions = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(dimensions.scrollWidth).toBeLessThanOrEqual(
      dimensions.clientWidth + 1,
    );
  });
});

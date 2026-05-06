import { expect, test } from "@playwright/test";

test.describe("Public Pages — Home", () => {
  test("loads without errors and has current proof-first structure", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.goto("/", { waitUntil: "networkidle" });

    const h1 = page.locator("h1").first();
    await expect(h1).toBeVisible({ timeout: 15000 });
    await expect(h1).toContainText("Your work is the resume");

    await expect(
      page.getByRole("link", { name: /start your project page/i }).first(),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /see a project page/i }).first(),
    ).toBeVisible();
    expect(errors).toEqual([]);
  });
});

test.describe("Public Pages — How It Works", () => {
  test("loads with proof system content and CTAs", async ({ page }) => {
    await page.goto("/how-it-works", { waitUntil: "domcontentloaded" });

    await expect(page.locator("h1")).toContainText("Start with one project");
    await expect(page.getByText("Create proof")).toBeVisible();
    await expect(page.getByText("Strengthen proof")).toBeVisible();
    await expect(page.getByText("Use proof")).toBeVisible();
    await expect(
      page.getByRole("link", { name: /create page/i }),
    ).toHaveAttribute("href", "/join");
  });
});

test.describe("Public Pages — Cohorts", () => {
  test("loads with cohort proof acceleration model", async ({ page }) => {
    await page.goto("/cohorts", { waitUntil: "domcontentloaded" });

    await expect(page.locator("h1")).toContainText("Cohorts turn building");
    await expect(page.getByText("Milestones over meetings")).toBeVisible();
    await expect(page.getByText("Accountability without noise")).toBeVisible();
    await expect(page.getByText("Demo day becomes proof")).toBeVisible();
  });
});

test.describe("Public Pages — Example", () => {
  test("loads with proof page anatomy and live example link", async ({
    page,
  }) => {
    await page.goto("/example", { waitUntil: "domcontentloaded" });

    await expect(page.locator("h1")).toContainText("proof page");
    await expect(
      page.getByRole("heading", { name: "Builder proof home" }),
    ).toBeVisible();
    await expect(page.getByText("Canonical project proof")).toBeVisible();
    await expect(
      page.getByRole("link", { name: /open live example/i }),
    ).toHaveAttribute("href", "/b/jacob-rhinehart");
  });
});

test.describe("Public Pages — Opportunities", () => {
  test("loads with heading, filters, search, and sort controls", async ({
    page,
  }) => {
    await page.goto("/opportunities", { waitUntil: "domcontentloaded" });

    await expect(page.locator("h1")).toContainText("Opportunities");
    await expect(
      page.getByRole("group", { name: /opportunity type/i }),
    ).toBeVisible();
    await expect(page.getByLabel("Search opportunities")).toBeVisible();
    await expect(page.getByLabel("Sort opportunities")).toBeVisible();
  });
});

test.describe("Public Pages — Join", () => {
  test("loads the account creation path", async ({ page }) => {
    await page.goto("/join", { waitUntil: "domcontentloaded" });

    await expect(page.locator("h1").first()).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Start with one credible artifact." }),
    ).toBeVisible();
    await expect(
      page.getByPlaceholder("Paste a repo, live URL, or describe the work..."),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Continue" })).toBeDisabled();
  });
});

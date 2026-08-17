import { expect, test } from "@playwright/test";

test.describe("Navigation", () => {
  test("brand links to home", async ({ page }) => {
    await page.goto("/developers", { waitUntil: "domcontentloaded" });

    const brand = page.locator('header a[href="/"]').first();
    await expect(brand).toBeVisible();
    await expect(brand).toHaveAccessibleName(/buffalo projects/i);
  });

  test("current public nav links are present", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const nav = page.getByRole("navigation", { name: "Main navigation" });

    await expect(
      nav.getByRole("link", { name: "Buffalo calendar", exact: true }),
    ).toBeVisible();
    await expect(
      nav.getByRole("link", { name: "Jobs", exact: true }),
    ).toBeVisible();
    await expect(
      nav.getByRole("link", { name: "Register interest", exact: true }),
    ).toBeVisible();
  });
});

test.describe("Legacy Redirects", () => {
  test("removed dashboard route redirects into the active app hub", async ({
    page,
  }) => {
    await page.goto("/dashboard", { waitUntil: "domcontentloaded" });

    await expect(page).toHaveURL(/\/signin/);
    expect(new URL(page.url()).searchParams.get("redirect")).toBe("/app");
  });

  test("/curriculum redirects to the landing explanation", async ({ page }) => {
    await page.goto("/curriculum", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/#room$/);
  });

  test("/program redirects to the landing explanation", async ({ page }) => {
    await page.goto("/program", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/#room$/);
  });

  test("/builders redirects home", async ({ page }) => {
    await page.goto("/builders", { waitUntil: "domcontentloaded" });
    expect(new URL(page.url()).pathname).toBe("/");
  });

  test("/mentor redirects home", async ({ page }) => {
    await page.goto("/mentor", { waitUntil: "domcontentloaded" });
    expect(new URL(page.url()).pathname).toBe("/");
  });

  test("/targets redirects to the current jobs utility", async ({ page }) => {
    await page.goto("/targets", { waitUntil: "domcontentloaded" });
    expect(new URL(page.url()).pathname).toBe("/jobs");
  });

  test("retired information pages preserve compatible destinations", async ({
    page,
  }) => {
    await page.goto("/how-it-works", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/#room$/);

    await page.goto("/agents", { waitUntil: "domcontentloaded" });
    expect(new URL(page.url()).pathname).toBe("/");
  });

  test("parks deferred authenticated and public product routes", async ({
    page,
  }) => {
    await page.goto("/opportunities", { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/signin|\/app/);

    await page.goto("/cohorts", { waitUntil: "domcontentloaded" });
    expect(new URL(page.url()).pathname).toBe("/");
  });

  test("parks public application routes but keeps account handoffs", async ({
    page,
  }) => {
    for (const path of ["/apply", "/join"]) {
      await page.goto(path, { waitUntil: "domcontentloaded" });
      expect(new URL(page.url()).pathname).toBe("/");
    }

    await page.goto("/join?start=account&redirect=%2Fapp", {
      waitUntil: "domcontentloaded",
    });
    await expect(
      page.getByRole("heading", { name: "Create your account" }),
    ).toBeVisible();
  });

  test("/profile and /gallery end at sign in for anonymous visitors", async ({
    request,
  }) => {
    const profileResponse = await request.get("/profile");
    const profileUrl = new URL(profileResponse.url());
    expect(profileUrl.pathname).toBe("/signin");
    expect(profileUrl.searchParams.get("redirect")).toBe("/app");

    const galleryResponse = await request.get("/gallery");
    const galleryUrl = new URL(galleryResponse.url());
    expect(galleryUrl.pathname).toBe("/signin");
    expect(galleryUrl.searchParams.get("redirect")).toBe("/app");
  });
});

test.describe("Protected Route Redirects", () => {
  test("/app redirects through auth guard", async ({ page }) => {
    await page.goto("/app", { waitUntil: "domcontentloaded" });

    await expect(page).toHaveURL(/\/signin/);
    expect(new URL(page.url()).searchParams.get("redirect")).toBe("/app");
  });

  test("/admin redirects to /signin with redirect param", async ({ page }) => {
    await page.goto("/admin", { waitUntil: "domcontentloaded" });

    await expect(page).toHaveURL(/\/signin/);
    expect(new URL(page.url()).searchParams.get("redirect")).toBe("/admin");
  });

  test("/edit redirects to /signin with redirect param", async ({ page }) => {
    await page.goto("/edit/something", { waitUntil: "domcontentloaded" });

    await expect(page).toHaveURL(/\/signin/);
    expect(new URL(page.url()).searchParams.get("redirect")).toBe(
      "/edit/something",
    );
  });
});

test.describe("Auth Pages", () => {
  test("/signin page has email + password fields", async ({ page }) => {
    await page.goto("/signin", { waitUntil: "domcontentloaded" });

    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.locator("#password")).toBeVisible();
    await expect(page.getByRole("button", { name: /sign in/i })).toBeVisible();
  });

  test("/signup preserves the existing-account creation handoff", async ({
    page,
  }) => {
    await page.goto("/signup", { waitUntil: "domcontentloaded" });

    await expect(
      page.getByRole("heading", { name: "Create your account" }),
    ).toBeVisible({ timeout: 15_000 });
    await expect(
      page.getByRole("textbox", { name: "Email", exact: true }),
    ).toBeVisible();
    await expect(page.locator("#join-password")).toBeVisible();
    await expect(page.getByText("Choose your handle")).toBeVisible();
  });
});

test.describe("Mobile Navigation", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("keeps the brand, public utilities, and interest action reachable", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const nav = page.getByRole("navigation", { name: "Main navigation" });

    await expect(
      nav.getByRole("link", { name: "Buffalo Projects", exact: true }),
    ).toBeVisible();
    await expect(
      nav.getByRole("link", { name: "Register interest", exact: true }),
    ).toBeVisible();
    await expect(
      nav.getByRole("link", { name: "Buffalo calendar", exact: true }),
    ).toBeVisible();
    await expect(
      nav.getByRole("link", { name: "Jobs", exact: true }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /menu/i })).toHaveCount(0);
  });

  test("interest action reaches the accountless form", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const nav = page.getByRole("navigation", { name: "Main navigation" });

    await nav
      .getByRole("link", { name: "Register interest", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Register interest" }),
    ).toBeVisible();
  });
});

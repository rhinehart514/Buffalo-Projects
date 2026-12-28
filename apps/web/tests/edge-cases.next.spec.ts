import { test, expect } from "@playwright/test";

test.describe("Edge Cases — 404", () => {
  test("the retired design and datatest surfaces are absent", async ({
    request,
  }) => {
    for (const path of [
      "/design",
      "/design/example",
      "/design/frontier-lab",
      "/datatest",
      "/datatest/api/people",
    ]) {
      const response = await request.get(path, { maxRedirects: 0 });
      expect(response.status()).toBe(404);
    }
  });

  for (const path of ["/no-such-page", "/a/b/c/d/e/f/g/h/i/j", "/about//x"]) {
    test(`${path} says the page isn't here`, async ({ page }) => {
      const response = await page.goto(path, { waitUntil: "domcontentloaded" });
      expect(response?.status()).toBe(404);
      await expect(
        page.getByRole("heading", { name: "This page isn’t here." }),
      ).toBeVisible();
      await expect(
        page.getByRole("link", { name: "Back to home" }),
      ).toHaveAttribute("href", "/");
    });
  }
});

test.describe("Edge Cases — uncaught errors", () => {
  for (const path of [
    "/",
    "/map",
    "/projects",
    "/jobs",
    "/events",
    "/organizations",
    "/funding",
    "/signin",
    "/developers",
  ]) {
    test(`no uncaught error on ${path}`, async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (err) => errors.push(err.message));

      await page.goto(path);
      await page.waitForLoadState("networkidle");

      expect(errors).toEqual([]);
    });
  }
});

test.describe("Edge Cases — images and links", () => {
  test("every logo and picture on a list has alternative text", async ({
    page,
  }) => {
    await page.goto("/jobs");
    await page.waitForLoadState("networkidle");

    const images = await page.locator("img").all();
    expect(images.length).toBeGreaterThan(0);
    for (const image of images) {
      expect(await image.getAttribute("alt")).not.toBeNull();
    }
  });

  test("every link on the home page opens something", async ({
    page,
    request,
  }) => {
    test.setTimeout(120_000);
    await page.goto("/", { waitUntil: "domcontentloaded" });

    const hrefs = await page
      .locator('a[href^="/"]')
      .evaluateAll((links) => links.map((link) => link.getAttribute("href")));
    const paths = [
      ...new Set(hrefs.flatMap((href) => (href ? [href.split("#")[0]!] : []))),
    ];
    expect(paths.length).toBeGreaterThan(20);
    const broken: string[] = [];
    for (const path of paths) {
      const response = await request.get(path);
      if (!response.ok()) {
        broken.push(`${path} (${response.status()})`);
      }
    }
    expect(broken).toEqual([]);
  });
});

test.describe("Edge Cases — without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the home page and a list still say what they hold", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(
      page.getByRole("heading", { level: 1, name: "Build it in Buffalo" }),
    ).toBeVisible();
    await page.goto("/jobs", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator('main a[href^="/jobs/"]').first()).toBeVisible();
  });
});

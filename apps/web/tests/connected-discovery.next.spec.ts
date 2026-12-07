import { expect, test } from "@playwright/test";
import { checkA11y, injectAxe } from "axe-playwright";

// Run seed:design against demo-buffalo before this fixture-backed journey.
test.describe("Connected discovery", { tag: "@emulator" }, () => {
  test.describe.configure({ mode: "serial" });
  test.setTimeout(120_000);

  test("published records can be discovered from both indexes", async ({
    page,
    request,
  }) => {
    expect(await (await request.get("/sitemap.xml")).text()).toContain(
      "/organizations/integration-review-organization",
    );
    await page.goto("/organizations", { waitUntil: "domcontentloaded" });
    await page
      .getByRole("searchbox", { name: "Find an organization" })
      .fill("Integration Review Organization");
    await page
      .getByRole("link", {
        name: /Integration Review Organization \(local only\)/,
      })
      .click();
    await expect(page).toHaveURL(
      /\/organizations\/integration-review-organization$/,
    );
  });

  for (const width of [1440, 390]) {
    test(`a published Organization remains usable at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      for (const [path, title] of [
        [
          "/organizations/integration-review-organization",
          "Integration Review Organization (local only)",
        ],
      ] as const) {
        const response = await page.goto(path, {
          waitUntil: "domcontentloaded",
        });
        expect(response?.status()).toBe(200);
        await expect(
          page.getByRole("heading", { level: 1, name: title }),
        ).toBeVisible();
        await expect(
          page.locator('main a[href="https://example.org"]').first(),
        ).toBeVisible();
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= window.innerWidth,
          ),
        ).toBe(true);
        await page.evaluate(() => document.fonts.ready);
        await injectAxe(page);
        await checkA11y(page, "main", {
          axeOptions: { runOnly: ["wcag2a", "wcag2aa"] },
          detailedReport: true,
          detailedReportOptions: { html: true },
        });
      }
    });
  }

  test("private fixtures stay unavailable publicly and retired management addresses reach the team page", async ({
    page,
    request,
  }) => {
    for (const path of ["/organizations/jacob-design-sandbox"]) {
      const response = await request.get(path);
      const body = await response.text();
      if (response.status() === 200) {
        // Production can flush the loading shell before notFound resolves.
        // Require the actual not-found result, not merely a successful shell.
        expect(body).toContain("NEXT_HTTP_ERROR_FALLBACK;404");
        expect(body).toContain('content="noindex"');
      } else {
        expect(response.status()).toBe(404);
      }
      expect(body).not.toContain("Design Sandbox Organization (local only)");
      expect(body).not.toContain("Design Sandbox Space (local only)");
    }
    // The old /manage workspace is retired; its addresses land on the team
    // page, which asks for sign-in and remembers where the person was going.
    await page.goto("/manage/organizations/organization%3Aintegration-review", {
      waitUntil: "domcontentloaded",
    });
    await expect(page).toHaveURL(/\/signin\?redirect=/);
    expect(new URL(page.url()).searchParams.get("redirect")).toBe("/app/team");
  });
});

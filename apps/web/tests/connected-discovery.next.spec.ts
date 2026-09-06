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
    await page.goto("/organizations");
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
    await page.goto("/spaces");
    await page
      .getByRole("listitem")
      .filter({ hasText: "Integration Review Space (local only)" })
      .getByRole("link", { name: "Explore space →" })
      .click();
    await expect(page).toHaveURL(/\/spaces\/integration-review-space$/);
  });

  for (const width of [1440, 390]) {
    test(`published Organization and Space remain usable at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      for (const [path, title] of [
        [
          "/spaces/integration-review-space",
          "Integration Review Space (local only)",
        ],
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

  test("private fixtures stay unavailable publicly and management preserves sign-in intent", async ({
    page,
    request,
  }) => {
    for (const path of [
      "/spaces/jacob-design-sandbox-space",
      "/organizations/jacob-design-sandbox",
    ]) {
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
    const managementPath =
      "/manage/organizations/organization%3Aintegration-review";
    await page.goto(managementPath, { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/signin\?redirect=/);
    expect(new URL(page.url()).searchParams.get("redirect")).toBe(
      managementPath,
    );
    await page.getByLabel("Email").fill("rhinehart514@gmail.com");
    await page.getByLabel("Password").fill("BuffaloDesign1");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page).toHaveURL(/\/manage\/organizations\//, {
      timeout: 20_000,
    });
    await expect(page.getByLabel("Authored description")).toBeVisible({
      timeout: 20_000,
    });
    await page.goto("/manage", { waitUntil: "domcontentloaded" });
    await expect(
      page.getByRole("link", {
        name: /Integration Review Organization \(local only\)/,
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", {
        name: /Integration Review Space \(local only\)/,
      }),
    ).toBeVisible();
  });

  test("an owner's reviewed revision reaches the public page", async ({
    page,
  }) => {
    const managementPath =
      "/manage/organizations/organization%3Aintegration-review";
    await page.goto(`/signin?redirect=${encodeURIComponent(managementPath)}`);
    await page.getByLabel("Email").fill("rhinehart514@gmail.com");
    await page.getByLabel("Password").fill("BuffaloDesign1");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    const description = page.getByLabel("Authored description");
    await expect(description).toBeVisible({ timeout: 20_000 });
    const original = await description.inputValue();
    const revision = `${original}\nLocal browser publication check.`;
    let published = false;
    async function publishDescription(value: string) {
      await description.fill(value);
      await page
        .getByLabel("Change note")
        .fill("Local integration verification");
      await page
        .getByRole("button", { name: "Preview public revision" })
        .click();
      const publish = page.getByRole("button", {
        name: "Publish reviewed revision",
      });
      await expect(publish).toBeEnabled();
      await publish.click();
      await expect(
        page.getByText(
          "Public revision saved. The live record now reflects it.",
        ),
      ).toBeVisible();
    }
    try {
      await publishDescription(revision);
      published = true;
      await page.goto("/organizations/integration-review-organization");
      await expect(page.getByText(revision, { exact: true })).toBeVisible();
    } finally {
      if (published) {
        await page.goto(managementPath);
        await expect(description).toBeVisible();
        await publishDescription(original);
      }
    }
  });

  test("the owner enables a website embed and revokes it", async ({
    page,
    request,
  }) => {
    await page.goto(
      "/signin?redirect=%2Fmanage%2Forganizations%2Forganization%253Aintegration-review",
    );
    await page.getByLabel("Email").fill("rhinehart514@gmail.com");
    await page.getByLabel("Password").fill("BuffaloDesign1");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    const code = page.getByLabel("Website embed code");
    const embedPath = "/embed/organizations/organization%3Aintegration-review";
    try {
      await page
        .getByLabel("Websites that can display this embed")
        .fill("https://example.org");
      await page
        .getByRole("button", {
          name: /^(?:Enable website embed|Update websites)$/,
        })
        .click();
      await expect(code).toBeVisible();
      const allowed = await request.get(embedPath, {
        headers: { Origin: "https://example.org" },
      });
      expect(allowed.status()).toBe(200);
      expect(allowed.headers()["cache-control"]).toBe("no-store");
      expect(allowed.headers()["content-security-policy"]).toContain(
        "frame-ancestors https://example.org",
      );
      expect(
        (
          await request.get(embedPath, {
            headers: { Origin: "https://unrelated.example" },
          })
        ).status(),
      ).toBe(403);
    } finally {
      const disable = page.getByRole("button", { name: "Disable embed" });
      if (await disable.isVisible().catch(() => false)) {
        await disable.click();
        await expect(code).toHaveCount(0);
      }
    }
    expect((await request.get(embedPath)).status()).toBe(410);
  });

  test("withdrawal removes discovery and a reviewed activation restores it", async ({
    page,
    request,
  }) => {
    await page.goto(
      "/signin?redirect=%2Fmanage%2Forganizations%2Forganization%253Aintegration-review",
    );
    await page.getByLabel("Email").fill("rhinehart514@gmail.com");
    await page.getByLabel("Password").fill("BuffaloDesign1");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await page
      .getByRole("button", { name: "Withdraw Organization", exact: true })
      .click();
    await page
      .getByRole("dialog", { name: "Withdraw this Organization?" })
      .getByRole("button", { name: "Withdraw Organization", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Preview activation" }),
    ).toBeVisible();
    try {
      expect(
        (
          await request.get("/organizations/integration-review-organization")
        ).status(),
      ).toBe(404);
      expect(await (await request.get("/sitemap.xml")).text()).not.toContain(
        "/organizations/integration-review-organization",
      );
      const index = await request.get("/organizations");
      expect(await index.text()).not.toContain(
        'href="/organizations/integration-review-organization"',
      );
    } finally {
      await page
        .getByLabel("Change note")
        .fill("Restore local published audit fixture");
      await page.getByRole("button", { name: "Preview activation" }).click();
      const activate = page.getByRole("button", {
        name: "Activate reviewed revision",
      });
      await expect(activate).toBeEnabled();
      await activate.click();
      await expect(
        page.getByRole("button", { name: "Preview public revision" }),
      ).toBeVisible();
    }
    expect(
      (
        await request.get("/organizations/integration-review-organization")
      ).status(),
    ).toBe(200);
    expect(await (await request.get("/sitemap.xml")).text()).toContain(
      "/organizations/integration-review-organization",
    );
  });
});

import { expect, test } from "@playwright/test";

const HYDRATION_PATTERN =
  /hydration|hydrating|did not match|text content does not match|server rendered html/i;

test.describe("Public Pages — Home", () => {
  test("loads without errors and has current visibility-first structure", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));

    await page.goto("/", { waitUntil: "networkidle" });

    const h1 = page.locator("h1").first();
    await expect(h1).toBeVisible({ timeout: 15000 });
    await expect(h1).toContainText("Show your work.");

    await expect(
      page.getByRole("link", { name: "Make yours" }).first(),
    ).toHaveAttribute("href", "/join");
    await expect(
      page.getByRole("link", { name: /see an example/i }).first(),
    ).toHaveAttribute("href", "/example");
    expect(errors).toEqual([]);
  });

  test("does not blank or hydrate mismatch with persisted auth state", async ({
    page,
  }) => {
    const hydrationMessages: string[] = [];
    page.on("console", (message) => {
      const text = message.text();
      if (HYDRATION_PATTERN.test(text)) {
        hydrationMessages.push(text);
      }
    });
    page.on("pageerror", (error) => {
      if (HYDRATION_PATTERN.test(error.message)) {
        hydrationMessages.push(error.message);
      }
    });

    await page.goto("/offline", { waitUntil: "domcontentloaded" });
    await page.evaluate(() => {
      localStorage.setItem(
        "auth-storage",
        JSON.stringify({
          state: {
            user: { uid: "test-user", email: "builder@example.com" },
            builderHandle: "test-builder",
            builderMode: "cohort",
            mentorMode: false,
          },
          version: 0,
        }),
      );
    });

    await page.goto("/", { waitUntil: "domcontentloaded" });

    await expect(page.locator("h1").first()).toContainText("Show your work.");
    await expect(
      page.getByRole("link", { name: "Make yours" }).first(),
    ).toHaveAttribute("href", "/join");
    expect(hydrationMessages).toEqual([]);
  });
});

test.describe("Public Pages — How It Works", () => {
  test("loads with visibility system content and CTAs", async ({ page }) => {
    await page.goto("/how-it-works", { waitUntil: "domcontentloaded" });

    await expect(page.locator("h1")).toContainText(
      "Start with what you built. Make it findable.",
    );
    await expect(page.getByText("Start with something real")).toBeVisible();
    await expect(page.getByText("Add what a bullet can't carry")).toBeVisible();
    await expect(page.getByText("Get found")).toBeVisible();
    await expect(
      page.getByRole("link", { name: /show your work/i }).first(),
    ).toHaveAttribute("href", "/join");
    await expect(
      page.getByRole("link", { name: /see an example/i }),
    ).toHaveAttribute("href", "/example");
  });
});

test.describe("Public Pages — Example", () => {
  test("loads with page anatomy and live example link", async ({ page }) => {
    await page.goto("/example", { waitUntil: "domcontentloaded" });

    await expect(page.locator("h1")).toContainText("Maya Chen");
    await expect(
      page.getByRole("heading", { name: "AI Study Night" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "What this profile proves" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /open project/i }),
    ).toHaveAttribute("href", "/example/community");
  });

  test("renders a live non-tech community project example", async ({
    page,
  }) => {
    await page.goto("/example/community", { waitUntil: "domcontentloaded" });

    await expect(page.getByText("AI Study Night").first()).toBeVisible();
    await expect(page.getByText("37 students attended")).toBeVisible();
    await expect(page.getByText("Community building").first()).toBeVisible();
    await expect(
      page.getByText("/examples/ai-study-night-resource-deck.html").first(),
    ).toBeVisible();
  });

  for (const viewport of [
    { name: "desktop", width: 1440, height: 1100 },
    { name: "mobile", width: 390, height: 1000 },
  ] as const) {
    test(`community project proof has reviewer action and no overflow on ${viewport.name}`, async ({
      page,
    }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("console", (message) => {
        if (message.type() === "error") {
          errors.push(message.text());
        }
      });

      await page.setViewportSize({
        width: viewport.width,
        height: viewport.height,
      });
      await page.goto("/example/community", {
        waitUntil: "domcontentloaded",
      });

      await expect(page.getByText("PUBLIC PROOF")).toBeVisible();
      await expect(page.getByText("Evidence visible").first()).toBeVisible();
      await expect(
        page.getByRole("link", { name: /inspect proof/i }).first(),
      ).toBeVisible();
      await expect(page.getByText("Proof timeline")).toBeVisible();
      await expect(page.getByText("Reviewer order")).toBeVisible();

      const metrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));

      expect(metrics.scrollWidth).toBe(metrics.clientWidth);
      expect(errors).toEqual([]);
    });
  }
});

test.describe("Public Pages — Join", () => {
  test("loads the account creation path", async ({ page }) => {
    await page.goto("/join", { waitUntil: "domcontentloaded" });

    await expect(page.locator("h1").first()).toBeVisible();
    await expect(
      page.getByRole("heading", {
        name: "What did you build?",
      }),
    ).toBeVisible();
    await expect(page.getByText(/free-forever project page/i)).toBeVisible();
    await expect(
      page.getByPlaceholder(
        "Paste a repo, live URL, doc, or describe the project...",
      ),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Preview project" }),
    ).toBeDisabled();
  });
});

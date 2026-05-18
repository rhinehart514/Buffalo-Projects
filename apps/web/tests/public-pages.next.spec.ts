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
    await expect(h1).toContainText(
      "Drop the work. Buffalo turns it into a project people can inspect.",
    );

    await expect(
      page.getByRole("link", { name: /drop a project/i }).first(),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /^example$/i }).first(),
    ).toBeVisible();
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

    await expect(page.locator("h1").first()).toContainText(
      "Drop the work. Buffalo turns it into a project people can inspect.",
    );
    await expect(
      page.getByRole("link", { name: /drop a project/i }).first(),
    ).toBeVisible();
    expect(hydrationMessages).toEqual([]);
  });
});

test.describe("Public Pages — How It Works", () => {
  test("loads with visibility system content and CTAs", async ({ page }) => {
    await page.goto("/how-it-works", { waitUntil: "domcontentloaded" });

    await expect(page.locator("h1")).toContainText(
      "Drop a project. Make it dense.",
    );
    await expect(page.getByText("Capture one real project")).toBeVisible();
    await expect(page.getByText("Structure the project")).toBeVisible();
    await expect(page.getByText("Send and improve")).toBeVisible();
    await expect(
      page.getByRole("link", { name: /drop a project/i }).first(),
    ).toHaveAttribute("href", "/signup?intent=project-page");
    await expect(
      page.getByRole("link", { name: /see an example/i }),
    ).toHaveAttribute("href", "/example");
  });
});

test.describe("Public Pages — Cohorts", () => {
  test("loads with cohort launch acceleration model", async ({ page }) => {
    await page.goto("/cohorts", { waitUntil: "domcontentloaded" });

    await expect(page.locator("h1")).toContainText("Five weeks");
    await expect(
      page.getByText("Pick the work that should travel."),
    ).toBeVisible();
    await expect(
      page.getByText("Ship, update, and make it dense."),
    ).toBeVisible();
    await expect(
      page.getByText("Leave with projects worth sending."),
    ).toBeVisible();
  });
});

test.describe("Public Pages — Example", () => {
  test("loads with page anatomy and live example link", async ({ page }) => {
    await page.goto("/example", { waitUntil: "domcontentloaded" });

    await expect(page.locator("h1")).toContainText(
      "A project page should make real work inspectable.",
    );
    await expect(
      page.getByRole("heading", { name: "Project-backed profile" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Project page", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /open community example/i }),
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

test.describe("Public Pages — Opportunities", () => {
  test("loads with heading, filters, search, and sort controls", async ({
    page,
  }) => {
    await page.goto("/opportunities", { waitUntil: "domcontentloaded" });

    await expect(page.locator("h1")).toContainText(
      "Use your project where it matters.",
    );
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
      page.getByRole("heading", {
        name: "What did you build?",
      }),
    ).toBeVisible();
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

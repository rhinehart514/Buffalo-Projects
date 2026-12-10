import { expect, test } from "@playwright/test";

/*
 * A stranger's first run: /builders says what happens after the paste, the
 * check is one step away, and a signed-in builder's own page leads with the
 * one address their agent signs in with.
 */

test.describe("First run — /builders", () => {
  test("says what happens after the paste, and the paste opens the check", async ({
    page,
  }) => {
    await page.goto("/builders", { waitUntil: "domcontentloaded" });
    const steps = page.getByRole("list", { name: "What you get" });
    await expect(steps).toContainText("See it checked.");
    await expect(steps).toContainText("Continue with GitHub.");
    await expect(steps).toContainText("Connect your agent.");
    await expect(page.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/signin",
    );
    const box = page.getByRole("textbox", {
      name: "A repository or site you made",
    });
    await box.fill("example.com");
    await page.getByRole("button", { name: "Check it" }).click();
    await expect(page).toHaveURL(/\/check\?address=example\.com/u);
  });

  test("/developers connects an agent by signing in, with a key only as the fallback", async ({
    page,
  }) => {
    await page.goto("/developers#builder-mcp", {
      waitUntil: "domcontentloaded",
    });
    const section = page.locator("#builder-mcp");
    await expect(section).toContainText("sign in when it asks");
    await expect(section).toContainText(
      "claude mcp add --transport http buffalo",
    );
    await expect(section).toContainText("Cursor (mcp.json), with a key");
    await expect(section).not.toContainText("made under Sources");
  });
});

test.describe(
  "First run — a new account's own page",
  { tag: "@emulator" },
  () => {
    test("a fresh account lands on its own page with the add box and its agent's address", async ({
      page,
      request,
    }) => {
      test.setTimeout(120_000);
      const email = `first-run-${Date.now()}@example.test`;
      const password = "FirstRun123!";
      const made = await request.post(
        "http://localhost:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo",
        { data: { email, password, returnSecureToken: true } },
      );
      expect(made.ok()).toBe(true);

      await page.goto("/signin", { waitUntil: "domcontentloaded" });
      const passwordBox = page.getByLabel("Password", { exact: true });
      // The switch works once the form has hydrated; try until it does.
      await expect(async () => {
        await page.getByText("Use a password").click();
        await expect(passwordBox).toBeVisible({ timeout: 2_000 });
      }).toPass({ timeout: 60_000 });
      await page.getByLabel("Email").fill(email);
      await passwordBox.fill(password);
      await page.getByRole("button", { name: "Sign in" }).click();

      await expect(page).toHaveURL(/\/b\/[^/]+$/u, { timeout: 60_000 });
      await expect(
        page.getByRole("textbox", { name: "Add a repository or site" }),
      ).toBeVisible({ timeout: 30_000 });
      await expect(
        page.getByRole("heading", { name: "Your agent" }),
      ).toBeVisible();
      await expect(page.getByLabel("Your agent’s address")).toContainText(
        "/api/agent/mcp",
      );
      await expect(
        page.getByRole("button", { name: "Copy address" }),
      ).toBeVisible();
      // Which agents are connected needs the record open (PROJECT_RECORD_OPEN);
      // without it the line is left out, never an error.
      await expect(page.getByText(/didn’t load|went wrong/iu)).toHaveCount(0);
    });
  },
);

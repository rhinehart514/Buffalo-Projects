import { expect, test } from "@playwright/test";

import { AUTH_EMULATOR, signInWithPassword } from "./support/signIn";

test("/developers connects an agent by signing in, with a key only as the fallback", async ({
  page,
}) => {
  await page.goto("/developers#builder-mcp", { waitUntil: "domcontentloaded" });
  const section = page.locator("#builder-mcp");
  await expect(section).toContainText("sign in when it asks");
  await expect(section).toContainText(
    "claude mcp add --transport http buffalo",
  );
  await expect(section).toContainText("Cursor (mcp.json), with a key");
});

test("a site typed into the home page's box opens the working screens", async ({
  page,
}) => {
  // Sent before or after the page wakes, the words land in the same place.
  await expect(async () => {
    await page.goto("/");
    await page
      .getByRole("textbox", { name: /^What you are making/u })
      .fill("example.com");
    await page
      .locator("#main-content")
      .getByRole("button", { name: "Go", exact: true })
      .click();
    await expect(page).toHaveURL(/\/\?on=/u, {
      timeout: 5_000,
    });
  }).toPass({ timeout: 25_000 });
});

test.describe("First run — a new account", { tag: "@emulator" }, () => {
  test("a fresh account lands on Projects with the first box and its agent's line", async ({
    page,
    request,
  }) => {
    test.setTimeout(120_000);
    const email = `first-run-${Date.now()}@example.test`;
    const password = "FirstRun123!";
    const made = await request.post(
      `${AUTH_EMULATOR}/accounts:signUp?key=demo`,
      { data: { email, password, returnSecureToken: true } },
    );
    expect(made.ok()).toBe(true);

    await signInWithPassword(page, { email, password });

    await expect(page).toHaveURL(/\/projects$/u, { timeout: 60_000 });
    await expect(
      page.getByRole("heading", { level: 1, name: "What are you building?" }),
    ).toBeVisible({ timeout: 30_000 });
    await expect(
      page.getByRole("textbox", { name: /repository or site address/u }),
    ).toBeVisible();
    await expect(
      page.getByRole("region", { name: "Or hand this to your agent" }),
    ).toContainText("/projects?bring=");
    await expect(page.getByText(/didn’t load|went wrong/iu)).toHaveCount(0);
  });
});

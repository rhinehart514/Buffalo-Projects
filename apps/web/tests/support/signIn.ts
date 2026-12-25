import { expect, type Page } from "@playwright/test";

/** The auth emulator's own API, where a spec signs new people up. */
export const AUTH_EMULATOR =
  "http://localhost:9099/identitytoolkit.googleapis.com/v1";

/** Sign in with a password on the real page, and wait to leave it. */
export async function signInWithPassword(
  page: Page,
  who: { readonly email: string; readonly password: string },
  from = "/signin",
): Promise<void> {
  // The sidebar has a Sign in button of its own.
  const door = page.locator("#main-content");
  const password = door.getByLabel("Password", { exact: true });
  // The switch works once the form has hydrated, and a page opened while the
  // dev server is still compiling may never hydrate: open it again until it does.
  await expect(async () => {
    await page.goto(from);
    await door.getByRole("button", { name: "Use a password" }).click();
    await expect(password).toBeVisible({ timeout: 5_000 });
  }).toPass({ timeout: 90_000 });
  await door.getByLabel("Email", { exact: true }).fill(who.email);
  await password.fill(who.password);
  await door.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL((url) => url.pathname !== "/signin", {
    timeout: 90_000,
  });
}

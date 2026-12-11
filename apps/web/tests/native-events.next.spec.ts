import { expect, test, type Browser, type Page } from "@playwright/test";
import { getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

/**
 * Hosted events end to end on the emulators: a person's request to host,
 * with the link people sign up on, waits for review until an admin approves
 * it. Every record is new and suffixed, so nothing another run left behind is
 * touched, and everything goes through the app's own routes, so its caches
 * see each write.
 */

const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "demo-buffalo";
process.env.FIRESTORE_EMULATOR_HOST ||= "localhost:8180";
process.env.FIREBASE_AUTH_EMULATOR_HOST ||= "localhost:9099";
const SHOTS = process.env.NATIVE_EVENTS_SHOTS_DIR ?? "test-results";
const PASSWORD = "NativeNight123!";
const run = Date.now().toString(36);

function emulator() {
  if (getApps().length === 0) {
    initializeApp({ projectId });
  }
  return { auth: getAuth() };
}

async function person(email: string, name: string, admin = false) {
  const { auth } = emulator();
  const user = await auth.createUser({
    email,
    password: PASSWORD,
    displayName: name,
    emailVerified: true,
  });
  if (admin) {
    await auth.setCustomUserClaims(user.uid, { admin: true });
  }
  return user.uid;
}

async function signIn(browser: Browser, email: string): Promise<Page> {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto("/signin");
  await page.getByRole("button", { name: "Use a password" }).click();
  await page.getByRole("textbox", { name: "Email", exact: true }).fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: /^sign in$/i }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/signin"), {
    timeout: 30_000,
  });
  return page;
}

test.describe("native events", { tag: "@emulator" }, () => {
  test.describe.configure({ mode: "serial" });
  test.setTimeout(240_000);

  test("a person asks to host an event and an admin approves it", async ({
    browser,
  }) => {
    const visitorEmail = `visitor-${run}@example.com`;
    const adminEmail = `admin-${run}@example.com`;
    await person(visitorEmail, "Vic Visitor");
    await person(adminEmail, "Ada Admin", true);

    // A person asks to host; it waits for review, then an admin approves it.
    const asker = await signIn(browser, visitorEmail);
    await asker.goto("/events/host");
    const form = asker.getByRole("form", { name: "Host an event" });
    await form.getByLabel("Event", { exact: true }).fill(`Hack night ${run}`);
    await form.getByLabel("What it is").fill("Bring something half-broken.");
    await form.getByLabel("Hosted by").fill("Vic Visitor");
    await form
      .getByRole("group", { name: "Day" })
      .getByRole("button")
      .nth(2)
      .click();
    await form.getByRole("button", { name: "6:00 pm" }).click();
    await form.getByLabel("Where it happens").fill("A garage on Elmwood");
    // Every event links to the page people sign up on.
    await form.getByRole("button", { name: "Ask to host it" }).click();
    await expect(
      form.getByText("Paste the link to the page people sign up on."),
    ).toBeVisible();
    await expect(form.getByLabel("Sign-up link")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    await form.getByLabel("Sign-up link").fill(`hack-night-${run}.example`);
    await form.getByRole("button", { name: "Ask to host it" }).click();
    const mine = asker
      .getByRole("listitem")
      .filter({ hasText: `Hack night ${run}` });
    await expect(mine).toContainText("Waiting for review today", {
      timeout: 20_000,
    });
    await asker.screenshot({
      path: `${SHOTS}/native-event-host-request-waiting.png`,
      fullPage: true,
    });

    const admin = await signIn(browser, adminEmail);
    await admin.goto("/admin");
    await admin
      .getByRole("tab", { name: "Events" })
      .or(admin.getByRole("button", { name: "Events", exact: true }))
      .first()
      .click();
    const queued = admin
      .locator("article, li, section")
      .filter({ hasText: "Vic Visitor asks to host" })
      .filter({ hasText: `Hack night ${run}` })
      .last();
    await expect(queued).toBeVisible({ timeout: 20_000 });
    await queued
      .getByPlaceholder("What you checked: public, date, link")
      .fill("A public build night; date and place checked.");
    await queued.getByRole("button", { name: "Review and approve" }).click();
    await queued.getByRole("button", { name: "Approve event" }).click();
    await expect(queued).toHaveCount(0, { timeout: 60_000 });

    await asker.reload();
    await expect(
      asker.getByRole("listitem").filter({ hasText: `Hack night ${run}` }),
    ).toContainText("Live", { timeout: 20_000 });
    await asker.screenshot({
      path: `${SHOTS}/native-event-host-request-live.png`,
      fullPage: true,
    });
  });
});

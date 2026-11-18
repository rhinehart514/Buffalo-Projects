import {
  expect,
  test,
  type APIRequestContext,
  type Browser,
  type Page,
} from "@playwright/test";
import { getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { z } from "zod";

/**
 * Native events end to end on the emulators: a Team posts an event with a
 * lineup, a visitor takes and gives back a spot, the host runs the night and
 * the stage follows, and a person's request to host waits for review until
 * an admin approves it. Every record is new and suffixed, so nothing another
 * run left behind is touched, and everything goes through the app's own
 * routes, so its caches see each write.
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

const tokenSchema = z.object({ idToken: z.string() });
const requestSchema = z.object({ requestId: z.string() });

async function idToken(request: APIRequestContext, email: string) {
  const authHost = `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}`;
  const response = await request.post(
    `${authHost}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake-key`,
    { data: { email, password: PASSWORD, returnSecureToken: true } },
  );
  return tokenSchema.parse(await response.json()).idToken;
}

/**
 * The host asks for a new Organization and the admin approves it, the way a
 * real one starts (ADR 0006): approval makes it public and starts the Team
 * that speaks for it, with the host on it.
 */
async function startOrganization(
  request: APIRequestContext,
  hostEmail: string,
  adminEmail: string,
) {
  const asked = await request.post("/api/organizations/requests", {
    headers: { authorization: `Bearer ${await idToken(request, hostEmail)}` },
    data: {
      name: `Native Night ${run}`,
      website: `https://native-night-${run}.example`,
      reason: "We run a weekly build night and post it here.",
    },
  });
  expect(asked.ok()).toBeTruthy();
  const { requestId } = requestSchema.parse(await asked.json());
  const approved = await request.post(
    `/api/admin/organization-claims/${encodeURIComponent(requestId)}`,
    {
      headers: {
        authorization: `Bearer ${await idToken(request, adminEmail)}`,
      },
      data: { decision: "approve", reason: "Checked the build night." },
    },
  );
  expect(approved.ok()).toBeTruthy();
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

/** The page at desktop and phone width, full length, then back to desktop. */
async function shoot(page: Page, name: string) {
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 800 });
    await page.screenshot({
      path: `${SHOTS}/${name}-${width}.png`,
      fullPage: true,
    });
  }
  await page.setViewportSize({ width: 1280, height: 800 });
}

const offeringSchema = z.object({ offering: z.object({ id: z.string() }) });

test.describe("native events", { tag: "@emulator" }, () => {
  test.describe.configure({ mode: "serial" });
  test.setTimeout(240_000);

  test("a Team runs a night from its page and a person asks to host one", async ({
    browser,
    request,
  }) => {
    const hostEmail = `host-${run}@example.com`;
    const visitorEmail = `visitor-${run}@example.com`;
    const adminEmail = `admin-${run}@example.com`;
    await person(hostEmail, "Hana Host");
    await person(visitorEmail, "Vic Visitor");
    await person(adminEmail, "Ada Admin", true);
    await startOrganization(request, hostEmail, adminEmail);

    // The host posts tonight's event with a 3-minute lineup on its page.
    const host = await signIn(browser, hostEmail);
    await host.goto("/app/team");
    await host.getByRole("button", { name: "Add an event" }).first().click();
    const sheet = host.getByRole("form", { name: "Post an event" });
    await sheet.getByLabel("Event", { exact: true }).fill(`Build night ${run}`);
    await sheet.getByLabel("What it is").fill("Show what you're making.");
    await sheet
      .getByRole("group", { name: "Day" })
      .getByRole("button")
      .first()
      .click();
    await sheet.getByLabel("Another time").fill("11:30 pm");
    await sheet.getByLabel("Where it happens").fill("469 Franklin");
    await expect(
      sheet.getByRole("button", { name: "3-min spots here" }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(sheet.getByLabel("Where to sign up")).toHaveCount(0);
    const saved = host.waitForResponse(
      (response) =>
        response.url().includes("/organization/offerings") &&
        response.request().method() === "POST" &&
        response.status() < 300,
    );
    await sheet.getByRole("button", { name: "Post it" }).click();
    const offeringId = offeringSchema.parse(await (await saved).json()).offering
      .id;
    await expect(host.getByText(`Build night ${run} is posted.`)).toBeVisible();
    const eventPath = `/events/posted-${offeringId.toLowerCase()}`;

    // A visitor takes a spot with a link, gives it back, and sees no host controls.
    const visitor = await (await browser.newContext()).newPage();
    await visitor.goto(eventPath);
    const lineup = visitor.locator("#lineup");
    await expect(
      lineup.getByRole("heading", { name: "The lineup" }),
    ).toBeVisible();
    await expect(lineup.getByLabel("Your name")).toBeVisible({
      timeout: 20_000,
    });
    async function take(page: Page, name: string, link = "") {
      const section = page.locator("#lineup");
      await section.getByLabel("Your name").fill(name);
      await section
        .getByLabel("A link to what you’re bringing, if you like")
        .fill(link);
      await section.getByRole("button", { name: "Take a spot" }).click();
      await expect(section.getByText(name, { exact: true })).toBeVisible();
    }
    await take(visitor, "Ama", "github.com/ama/rig");
    await take(visitor, "Ben");
    await take(visitor, "Cal", "cal.example/demo");
    await expect(
      lineup.getByRole("link", { name: "github.com/ama/rig" }),
    ).toHaveAttribute("href", "https://github.com/ama/rig");
    const cal = lineup.getByRole("listitem").filter({ hasText: "Cal" });
    await cal.getByRole("button", { name: "Give my spot back" }).click();
    await expect(lineup.getByText("Cal", { exact: true })).toHaveCount(0);
    await expect(
      visitor.getByRole("group", { name: "Run the lineup" }),
    ).toHaveCount(0);
    await expect(lineup.getByRole("button", { name: /^Move / })).toHaveCount(0);
    await expect(lineup.getByRole("button", { name: /^Remove / })).toHaveCount(
      0,
    );
    // The page asks once: Take a spot goes to the name field; nothing else signs up.
    await visitor.locator("#lineup").getByLabel("Your name").blur();
    await visitor
      .getByRole("complementary")
      .getByRole("link", { name: "Take a spot" })
      .click();
    await expect(lineup.getByLabel("Your name")).toBeFocused();
    await expect(visitor.getByRole("button", { name: "I’d come" })).toHaveCount(
      0,
    );
    await expect(visitor.getByText("Sign up here")).toHaveCount(0);
    await expect(
      visitor.getByText(
        "Published information from the credited organizer source.",
      ),
    ).toHaveCount(0);
    await expect(
      visitor.getByText("From the organizer’s listing."),
    ).toHaveCount(0);
    await shoot(visitor, "native-event-visitor");

    // The host runs it: start, open the stage, Next, reorder.
    await host.goto(eventPath);
    const controls = host.getByRole("group", { name: "Run the lineup" });
    // The dev server compiles the lineup route on first use.
    await expect(controls).toBeVisible({ timeout: 20_000 });
    await controls
      .getByRole("button", { name: "Start with the first" })
      .click();
    await expect(host.locator("#lineup li[aria-current='step']")).toContainText(
      "Ama",
    );
    const stage = await host.context().newPage();
    await stage.goto(`${eventPath}/stage`);
    await expect(stage.getByRole("heading", { level: 1 })).toHaveText("Ama", {
      timeout: 20_000,
    });
    await expect(
      stage.getByRole("img", { name: "Scan for their link" }),
    ).toBeVisible();
    await stage.screenshot({ path: `${SHOTS}/native-event-stage.png` });

    await controls.getByRole("button", { name: "Next" }).click();
    const nextAt = Date.now();
    await expect(stage.getByRole("heading", { level: 1 })).toHaveText("Ben", {
      timeout: 3_000,
    });
    const followedInMs = Date.now() - nextAt;
    test.info().annotations.push({
      type: "stage-follow-ms",
      description: String(followedInMs),
    });

    await host
      .locator("#lineup")
      .getByRole("button", { name: "Move Ben up" })
      .click();
    await expect(host.locator("#lineup li").first()).toContainText("Ben");
    await shoot(host, "native-event-host");
    await visitor.reload();
    await expect(visitor.locator("#lineup li").first()).toContainText("Ben");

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

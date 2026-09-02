import { expect, test, type APIRequestContext } from "@playwright/test";
import { getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { z } from "zod";

const authUserResponseSchema = z.object({ localId: z.string().min(1) });
const projectResponseSchema = z.object({
  project: z.object({ id: z.string().min(1) }),
});

const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "demo-buffalo";
const authHost =
  process.env.FIREBASE_AUTH_EMULATOR_URL || "http://localhost:9099";
const firestoreHost = `http://${process.env.FIRESTORE_EMULATOR_HOST || "localhost:8180"}`;

function emulatorDb() {
  if (getApps().length === 0) {
    initializeApp({ projectId });
  }
  return getFirestore();
}

async function clearEmulators(request: APIRequestContext) {
  await request.delete(
    `${authHost}/emulator/v1/projects/${projectId}/accounts`,
  );
  await request.delete(
    `${firestoreHost}/emulator/v1/projects/${projectId}/databases/(default)/documents`,
  );
}

async function createAuthUser(request: APIRequestContext, email: string) {
  const res = await request.post(
    `${authHost}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-key`,
    {
      data: {
        email,
        password: "ProofPass123!",
        displayName: "MVP Builder",
        returnSecureToken: true,
      },
    },
  );
  expect(res.ok()).toBeTruthy();
  return authUserResponseSchema.parse(await res.json()).localId;
}

async function seedBuilder(uid: string) {
  const now = new Date();
  const builder = {
    name: "MVP Builder",
    handle: "mvp-builder",
    email: "mvp-builder@example.com",
    track: "builder",
    role: "builder",
    mode: "solo",
    privacy: "public",
    tags: ["proof"],
    oneLiner: "Building inspectable project page.",
    bio: "A student proving real work with projects and evidence.",
    createdAt: now,
    lastActiveAt: now,
  };

  const user = {
    email: builder.email,
    displayName: builder.name,
    createdAt: now,
    lastLoginAt: now,
  };

  const db = emulatorDb();
  await db.collection("users").doc(uid).set(user);
  await db.collection("builders").doc(uid).set(builder);
}

test.describe("MVP++ proof profile loop", { tag: "@emulator" }, () => {
  test.setTimeout(90_000);

  test("student can add work, publish it, and open the public project page", async ({
    page,
    request,
  }) => {
    const email = "mvp-builder@example.com";
    await clearEmulators(request);
    const uid = await createAuthUser(request, email);
    await seedBuilder(uid);

    await page.goto("/signin", { waitUntil: "networkidle" });
    await expect(
      page.getByRole("heading", { name: "Pick up where you left off." }),
    ).toBeVisible();
    await page.getByLabel("Email").pressSequentially(email);
    await page.getByLabel("Password").pressSequentially("ProofPass123!");
    const signInButton = page.getByRole("button", { name: /sign in/i });
    await expect(signInButton).toBeEnabled();
    await signInButton.click();
    await expect(page).toHaveURL(/\/app/, { timeout: 15000 });

    await page
      .getByRole("button", { name: "Add Project", exact: true })
      .first()
      .click();
    await expect(page.getByRole("heading", { name: "Add work" })).toBeVisible();

    const createProjectResponse = page.waitForResponse(
      (response) =>
        response.url().endsWith("/api/builder/projects") &&
        response.request().method() === "POST" &&
        response.status() === 201,
    );
    await page
      .getByPlaceholder(
        "Paste a link, describe what you shipped, or drop a file/screenshot…",
      )
      .fill(
        "# Proof Loop Demo\n\nA working proof profile flow with evidence and a public page.",
      );
    await page.getByRole("button", { name: "Add to your work" }).click();

    const createPayload = projectResponseSchema.parse(
      await (await createProjectResponse).json(),
    );
    const projectId = createPayload.project.id;

    await page.goto(`/app/${projectId}`, { waitUntil: "domcontentloaded" });
    await expect(
      page.getByRole("heading", { level: 1, name: "Proof Loop Demo" }),
    ).toBeVisible({ timeout: 15000 });
    const publishButton = page.getByRole("button", { name: "Publish" }).first();
    await publishButton.click();
    await expect(
      page.getByRole("button", { name: "Published" }).first(),
    ).toBeVisible({ timeout: 15000 });

    const publicHref = await page
      .getByRole("link", { name: "Preview" })
      .getAttribute("href");
    expect(publicHref).toBeTruthy();
    if (!publicHref) {
      throw new Error("Published project did not expose a preview link");
    }
    await page.goto(publicHref, { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/b\/mvp-builder\/proof-loop-demo-/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Proof Loop Demo" }),
    ).toBeVisible();
    await expect(
      page.getByText(
        "A working proof profile flow with evidence and a public page.",
      ),
    ).toBeVisible();
  });
});

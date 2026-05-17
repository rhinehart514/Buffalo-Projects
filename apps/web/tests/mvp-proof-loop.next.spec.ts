import { expect, test, type APIRequestContext } from "@playwright/test";
import { getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const usingEmulator =
  (process.env.NEXT_PUBLIC_FIREBASE_EMULATOR || "").toString() === "1";

const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "demo-buffalo";
const authHost =
  process.env.FIREBASE_AUTH_EMULATOR_URL || "http://localhost:9099";
const firestoreHost = `http://${process.env.FIRESTORE_EMULATOR_HOST || "localhost:8080"}`;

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
  const body = (await res.json()) as { localId: string };
  return body.localId;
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

test.describe("MVP++ proof profile loop", () => {
  test.setTimeout(90_000);

  test.skip(
    !usingEmulator,
    "Run with NEXT_PUBLIC_FIREBASE_EMULATOR=1 and Firebase emulators",
  );

  test("student can add proof, inspect readiness, share, and open public project page", async ({
    page,
    request,
  }) => {
    const email = "mvp-builder@example.com";
    await clearEmulators(request);
    const uid = await createAuthUser(request, email);
    await seedBuilder(uid);

    await page.goto("/signin", { waitUntil: "networkidle" });
    await expect(
      page.getByRole("heading", { name: "Return to your page." }),
    ).toBeVisible();
    await page.getByLabel("Email").pressSequentially(email);
    await page.getByLabel("Password").pressSequentially("ProofPass123!");
    const signInButton = page.getByRole("button", { name: /sign in/i });
    await expect(signInButton).toBeEnabled();
    await signInButton.click();
    await expect(page).toHaveURL(/\/app/, { timeout: 15000 });

    await page.goto("/app/projects/new?manual=1", {
      waitUntil: "domcontentloaded",
    });
    await expect(
      page.getByRole("heading", { name: "What did you build?" }),
    ).toBeVisible();

    await page
      .getByPlaceholder("What are you building?")
      .fill("Proof Loop Demo");
    await page
      .getByPlaceholder("One or two sentences. Be direct.")
      .fill("A working proof profile flow with evidence and a public page.");
    await page
      .getByPlaceholder(
        "Example: I turned a vague problem into a shipped tool people can test.",
      )
      .fill("I can turn a real project into clear, shareable proof.");
    await page.getByPlaceholder("yourproject.com").fill("https://example.com");
    await page.getByRole("button", { name: "Publish page" }).click();

    await expect(
      page.getByRole("heading", { name: "1 project created" }),
    ).toBeVisible({ timeout: 15000 });
    await expect(page.getByText("Published")).toBeVisible();
    await expect(
      page.getByRole("link", { name: "View public page" }),
    ).toHaveAttribute("href", /\/b\/mvp-builder\/proof-loop-demo-/);

    const readinessHref = await page
      .getByRole("link", { name: "Project Density Score" })
      .getAttribute("href");
    expect(readinessHref).toBeTruthy();
    await page.goto(readinessHref!, { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/app\/projects\/[^/]+\/readiness/);
    await expect(
      page.getByRole("heading", { name: "Project Density Score" }),
    ).toBeVisible({ timeout: 15000 });
    await expect(page.getByText("Evidence nodes")).toBeVisible({
      timeout: 15000,
    });

    await page.goto("/app/use", { waitUntil: "domcontentloaded" });
    await expect(
      page.getByRole("heading", { name: "Share proof that travels." }),
    ).toBeVisible({ timeout: 15000 });
    const projectLink = page.getByRole("link", { name: "Proof Loop Demo" });
    await expect(projectLink).toHaveAttribute(
      "href",
      /\/b\/mvp-builder\/proof-loop-demo-/,
    );

    const publicHref = await projectLink.getAttribute("href");
    expect(publicHref).toBeTruthy();
    await page.goto(publicHref!, { waitUntil: "domcontentloaded" });
    await expect(page).toHaveURL(/\/b\/mvp-builder\/proof-loop-demo-/);
    await expect(
      page.getByRole("heading", { name: "Proof Loop Demo" }),
    ).toBeVisible();
    await expect(
      page.getByText("I can turn a real project into clear, shareable proof."),
    ).toBeVisible();
  });
});

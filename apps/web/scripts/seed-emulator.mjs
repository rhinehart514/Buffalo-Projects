// Seed the local Firebase emulator: a dev login with a real Auth-emulator
// account, the product's own builder page, an organizer and the profile
// states, so authed surfaces are verifiable. It seeds test fixtures only:
// it refuses to run against anything but the local emulator and never
// touches production data.
//
// Usage:
//   pnpm emulators          # terminal 1 (auth/firestore/storage)
//   pnpm seed:emulator      # terminal 2 (idempotent, clears Firestore first)
//   pnpm dev:emulator       # terminal 2
//   → sign in at /signin as dev@buffaloprojects.test / BuffaloDev1

import { doc, setDoc } from "firebase/firestore";
import { initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { initializeApp as initializeAdminApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { seedProfileStates } from "./seedProfileStates.mjs";

const projectId =
  process.env["FIREBASE_PROJECT_ID"] ||
  process.env["NEXT_PUBLIC_FIREBASE_PROJECT_ID"] ||
  "demo-buffalo";
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const repoRoot = join(__dirname, "../../..");

if (
  process.env["NEXT_PUBLIC_FIREBASE_EMULATOR"] !== "1" &&
  !process.env["FIRESTORE_EMULATOR_HOST"]
) {
  throw new Error(
    "Refusing to seed without the Firebase emulator flag or FIRESTORE_EMULATOR_HOST.",
  );
}

function cohortSubjectDocumentId(prefix, subjectId) {
  const digest = createHash("sha256")
    .update(subjectId)
    .digest("hex")
    .slice(0, 32);
  return `${prefix}-${digest}`;
}

// ── Dev login ─────────────────────────────────────────────────────────
// A real Auth-emulator account you can sign in with at /signin, attached to
// a populated builder so every authed surface (hub, project workspace,
// settings, modals) is verifiable in the browser.
export const DEV_LOGIN = {
  email: "dev@buffaloprojects.test",
  password: "BuffaloDev1",
  handle: "dev-builder",
  name: "Dev Builder",
};

export const PARTICIPANT_LOGIN = {
  email: "participant@buffaloprojects.test",
  password: "BuffaloParticipant1",
  name: "Invited Participant",
};

const AUTH_HOST =
  process.env["FIREBASE_AUTH_EMULATOR_HOST"] ?? "localhost:9099";

async function authEmulatorCall(path, body) {
  const res = await fetch(
    `http://${AUTH_HOST}/identitytoolkit.googleapis.com/v1/${path}?key=fake-emulator-key`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
  );
  const data = await res.json();
  return { ok: res.ok, data };
}

/** Create (or find) the dev auth user; returns its uid. */
async function ensureDevAuthUser() {
  const body = {
    email: DEV_LOGIN.email,
    password: DEV_LOGIN.password,
    returnSecureToken: true,
  };
  const signUp = await authEmulatorCall("accounts:signUp", body);
  let uid;
  if (signUp.ok) {
    uid = signUp.data.localId;
  }
  if (signUp.data?.error?.message?.includes("EMAIL_EXISTS")) {
    const signIn = await authEmulatorCall("accounts:signInWithPassword", body);
    if (signIn.ok) {
      uid = signIn.data.localId;
    }
  }
  if (uid) {
    const auth = getAuth(initializeAdminApp({ projectId }, "seed-dev"));
    await auth.updateUser(uid, { emailVerified: true });
    return uid;
  }
  throw new Error(
    `Could not create dev auth user: ${JSON.stringify(signUp.data)}`,
  );
}

/** A verified second identity exercises the invitation handoff end to end. */
async function ensureParticipantAuthUser() {
  const adminApp = initializeAdminApp({ projectId }, "seed-participant");
  const auth = getAuth(adminApp);

  try {
    const existing = await auth.getUserByEmail(PARTICIPANT_LOGIN.email);
    await auth.updateUser(existing.uid, {
      displayName: PARTICIPANT_LOGIN.name,
      emailVerified: true,
      password: PARTICIPANT_LOGIN.password,
    });
    return existing.uid;
  } catch (cause) {
    if (cause?.code !== "auth/user-not-found") {
      throw cause;
    }
    const created = await auth.createUser({
      email: PARTICIPANT_LOGIN.email,
      password: PARTICIPANT_LOGIN.password,
      displayName: PARTICIPANT_LOGIN.name,
      emailVerified: true,
    });
    return created.uid;
  }
}

/** The dev login's builder. */
async function seedDevBuilder(db, uid) {
  const now = new Date();
  const daysAgo = (n) => new Date(now.getTime() - n * 86_400_000);

  await setDoc(doc(db, "builders", uid), {
    uid,
    name: DEV_LOGIN.name,
    handle: DEV_LOGIN.handle,
    email: DEV_LOGIN.email,
    school: "University at Buffalo",
    major: "Computer Science",
    gradYear: 2027,
    oneLiner: "Local dev account for verifying authed surfaces.",
    socialLinks: {
      linkedin: "https://www.linkedin.com/in/dev-builder",
      github: "https://github.com/example",
    },
    tags: ["dev", "fixture"],
    privacy: "public",
    role: "builder",
    mode: "solo",
    track: "explorer",
    currentWeek: 1,
    showInDirectory: false,
    logVisible: true,
    onboardingCompleted: true,
    // MCP is connected for this builder. hasApiKey is derived from the
    // presence of apiKeyHash. For LOCAL TESTING the hash is
    // sha256("bp_localdev") so the CLI/MCP can authenticate against the
    // emulator with BUFFALO_TOKEN=bp_localdev (dev fixture only).
    apiKeyHash:
      "5ad70469f1c483dd8315f69919dbfb2e3ff6d4bc264b754eb202c59363ce3995",
    githubUsername: "example",
    createdAt: daysAgo(30),
    lastActiveAt: now,
  });
}

/**
 * Local fixture copy of the product's own builder page (/b/buffalo-projects),
 * so the public builder surface is verifiable against the emulator.
 */
async function seedProductRecord(db) {
  const uid = "buffalo-projects-product";
  const now = new Date();

  await setDoc(doc(db, "builders", uid), {
    uid,
    name: "Buffalo Projects",
    handle: "buffalo-projects",
    oneLiner:
      "The record that shows what you shipped in Buffalo — and fills itself as you build, so the work elevates you into the community.",
    tags: ["product"],
    privacy: "public",
    role: "builder",
    mode: "solo",
    currentWeek: 1,
    showInDirectory: false,
    logVisible: true,
    onboardingCompleted: true,
    createdAt: new Date("2026-05-01T12:00:00-04:00"),
    lastActiveAt: now,
  });
}

/**
 * One connected Organization, Space, and Cohort gives the dev login a real
 * resource-scoped management journey. These records are emulator-only and
 * deliberately exercise separate grants rather than global administration.
 */
async function seedNetworkOrganizer(db, uid) {
  const now = "2026-09-03T12:00:00.000Z";
  const organizationId = "organization:buffalo-test";
  const spaceId = "space:buffalo-test";
  const cohortId = "cohort:buffalo-test";
  const cohortParticipantId = cohortSubjectDocumentId("participant", uid);
  const cohortGrantId = cohortSubjectDocumentId("grant", uid);
  const operator = {
    kind: "organization",
    id: organizationId,
    label: "Buffalo Test Organization",
  };

  await setDoc(doc(db, "organizationsV2", organizationId), {
    schemaVersion: 1,
    id: organizationId,
    slug: "buffalo-test-organization",
    displayName: "Buffalo Test Organization",
    aliases: [],
    identityState: "reviewed",
    lifecycle: "active",
    stewardship: "stewarded",
    canonicalWebsite: "https://example.com/buffalo-test",
    authoredDescription:
      "An emulator-only Organization for exercising steward workflows.",
    authoredLinks: [],
    createdAt: now,
    updatedAt: now,
    revision: 1,
  });
  await setDoc(
    doc(db, "organizationsV2", organizationId, "grants", `grant:${uid}`),
    {
      schemaVersion: 1,
      id: `grant:${uid}`,
      organizationId,
      subjectId: uid,
      subjectKind: "person",
      role: "owner",
      issuerId: uid,
      status: "active",
      effectiveAt: now,
      expiresAt: null,
      revokedAt: null,
      createdAt: now,
      updatedAt: now,
      revision: 1,
    },
  );

  await setDoc(doc(db, "spacesV2", spaceId), {
    schemaVersion: 1,
    id: spaceId,
    slug: "buffalo-test-space",
    displayName: "Buffalo Test Space",
    placeId: "place:469-franklin-2pr4ah",
    lifecycle: "draft",
    operatorOrganizationIds: [organizationId],
    authoredDescription:
      "An emulator-only Space for exercising operator workflows.",
    canonicalWebsite: "https://example.com/buffalo-test-space",
    publicAccessSummary: "Access is arranged with the operator.",
    publicCapabilities: [],
    publicAvailability: null,
    cohortRequests: "open",
    allowedEmbedOrigins: [],
    operatorAcceptances: [
      { organizationId, acceptedBy: operator, acceptedAt: now },
    ],
    fieldAttributions: [
      { field: "displayName", author: operator, effectiveAt: now },
    ],
    createdAt: now,
    updatedAt: now,
    revision: 1,
  });
  await setDoc(doc(db, "spacesV2", spaceId, "grants", `grant:${uid}`), {
    schemaVersion: 1,
    id: `grant:${uid}`,
    spaceId,
    subjectId: uid,
    subjectKind: "person",
    role: "owner",
    status: "active",
    issuedBy: operator,
    createdAt: now,
    updatedAt: now,
    expiresAt: null,
    revokedAt: null,
  });

  await setDoc(doc(db, "cohortsV2", cohortId), {
    schemaVersion: 1,
    id: cohortId,
    slug: null,
    name: "Buffalo Test Cohort",
    lifecycle: "forming",
    visibility: "private",
    convenerOrganizationId: organizationId,
    purpose: "Exercise a private organizer journey before real use.",
    cadence: null,
    nextMeeting: null,
    acceptedSpaceIds: [],
    createdAt: now,
    updatedAt: now,
    revision: 1,
  });
  await setDoc(
    doc(db, "cohortsV2", cohortId, "participants", cohortParticipantId),
    {
      schemaVersion: 1,
      id: cohortParticipantId,
      cohortId,
      subjectId: uid,
      role: "convener",
      status: "active",
      notificationPermission: "all",
      publicDisplay: { enabled: false, name: null },
      joinedAt: now,
      updatedAt: now,
      leftAt: null,
      revision: 1,
    },
  );
  await setDoc(doc(db, "cohortsV2", cohortId, "grants", cohortGrantId), {
    schemaVersion: 1,
    id: cohortGrantId,
    resourceType: "cohort",
    resourceId: cohortId,
    subjectType: "person",
    subjectId: uid,
    role: "convener",
    scope: [
      "read-private",
      "read-roster",
      "manage-participants",
      "manage-invitations",
      "manage-meetings",
      "request-space",
      "cancel-space-request",
      "close",
      "export-full",
      "manage-own-participation",
      "leave",
      "export-own",
    ],
    issuerSubjectId: uid,
    status: "active",
    effectiveAt: now,
    expiresAt: null,
    revokedAt: null,
    createdAt: now,
    updatedAt: now,
    revision: 1,
  });
}

async function main() {
  const rules = await readFile(join(repoRoot, "firestore.rules"), "utf8");

  const testEnv = await initializeTestEnvironment({
    projectId,
    firestore: { rules },
  });

  const devUid = await ensureDevAuthUser();
  const participantUid = await ensureParticipantAuthUser();

  try {
    await testEnv.clearFirestore();
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();

      await seedDevBuilder(db, devUid);
      await seedProductRecord(db);
      await seedNetworkOrganizer(db, devUid);
      await seedProfileStates(db, devUid);
    });
    // eslint-disable-next-line no-console
    console.log(
      `Seed complete in ${projectId}.\n` +
        `Dev login ready: ${DEV_LOGIN.email} / ${DEV_LOGIN.password} (handle: ${DEV_LOGIN.handle}, uid: ${devUid})\n` +
        `Verified participant ready: ${PARTICIPANT_LOGIN.email} / ${PARTICIPANT_LOGIN.password} (uid: ${participantUid})`,
    );
  } finally {
    await testEnv.cleanup();
  }
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
});

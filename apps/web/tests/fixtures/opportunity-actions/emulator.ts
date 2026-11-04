import type { APIRequestContext } from "@playwright/test";
import { getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { z } from "zod";

const userSchema = z.object({ localId: z.string(), idToken: z.string() });
export interface OpportunityTestUser {
  uid: string;
  token: string;
  email: string;
  password: string;
}
export function opportunityEmulatorDb() {
  const projectId =
    process.env["NEXT_PUBLIC_FIREBASE_PROJECT_ID"] ?? "demo-buffalo";
  const firestoreHost = process.env["FIRESTORE_EMULATOR_HOST"];
  const authHost = process.env["FIREBASE_AUTH_EMULATOR_HOST"];
  if (
    !projectId.startsWith("demo-") ||
    !firestoreHost ||
    !authHost ||
    !/^(localhost|127\.0\.0\.1):\d+$/.test(firestoreHost) ||
    !/^(localhost|127\.0\.0\.1):\d+$/.test(authHost)
  ) {
    throw new Error(
      "Opportunity action write tests require explicit loopback emulators and a demo- project. Production writes are forbidden.",
    );
  }
  const name = "opportunity-actions-e2e";
  const app =
    getApps().find((item) => item.name === name) ??
    initializeApp({ projectId }, name);
  return getFirestore(app);
}
export async function createOpportunityTestUser(
  request: APIRequestContext,
  label: string,
): Promise<OpportunityTestUser> {
  const db = opportunityEmulatorDb();
  const email = `opportunity-${label}-${Date.now()}-${Math.random().toString(16).slice(2)}@example.invalid`;
  const password = "OpportunityProof123!";
  const authHost = process.env["FIREBASE_AUTH_EMULATOR_HOST"];
  const response = await request.post(
    `http://${authHost}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-key`,
    { data: { email, password, returnSecureToken: true } },
  );
  if (!response.ok())
    throw new Error(`Emulator user setup failed: ${response.status()}`);
  const auth = userSchema.parse(await response.json());
  await db
    .collection("builders")
    .doc(auth.localId)
    .set({
      name: "Opportunity Test Builder",
      handle: `opp-${auth.localId.slice(0, 16).toLowerCase()}`,
      email,
      track: "builder",
      role: "builder",
      mode: "solo",
      privacy: "private",
      tags: [],
      createdAt: new Date(),
      lastActiveAt: new Date(),
    });
  await db.collection("users").doc(auth.localId).set({
    email,
    displayName: "Opportunity Test Builder",
    createdAt: new Date(),
    lastLoginAt: new Date(),
  });
  return { uid: auth.localId, token: auth.idToken, email, password };
}
export async function removeOpportunityTestUser(
  request: APIRequestContext,
  user: OpportunityTestUser,
): Promise<void> {
  const db = opportunityEmulatorDb();
  await db.recursiveDelete(db.collection("builders").doc(user.uid));
  await db.collection("users").doc(user.uid).delete();
  const host = process.env["FIREBASE_AUTH_EMULATOR_HOST"];
  const response = await request.post(
    `http://${host}/identitytoolkit.googleapis.com/v1/accounts:delete?key=fake-key`,
    { data: { idToken: user.token } },
  );
  if (!response.ok())
    throw new Error(`Emulator user cleanup failed: ${response.status()}`);
}

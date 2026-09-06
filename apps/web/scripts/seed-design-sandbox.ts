import { initializeApp, deleteApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

import {
  assertDesignEmulators,
  DESIGN_EMAIL,
  DESIGN_PROJECT,
  DESIGN_UID,
  DESIGN_PASSWORD,
  designRecords,
  publishedDesignRecords,
} from "./design-sandbox";

async function main() {
  const projectId =
    process.env["GCLOUD_PROJECT"] ??
    process.env["NEXT_PUBLIC_FIREBASE_PROJECT_ID"] ??
    DESIGN_PROJECT;
  assertDesignEmulators(
    projectId,
    process.env["FIREBASE_AUTH_EMULATOR_HOST"],
    process.env["FIRESTORE_EMULATOR_HOST"],
  );
  // No service-account credentials or production SDK wrapper are loaded.
  const app = initializeApp({ projectId }, "design-sandbox");
  try {
    const auth = getAuth(app);
    const existing = await auth
      .getUserByEmail(DESIGN_EMAIL)
      .catch((error: Error & { code?: string }) => {
        if (error.code === "auth/user-not-found") {
          return null;
        }
        throw error;
      });
    if (existing && existing.uid !== DESIGN_UID) {
      throw new Error(
        "That email already belongs to another emulator user; no changes made.",
      );
    }
    const user =
      existing ??
      (await auth.createUser({
        uid: DESIGN_UID,
        email: DESIGN_EMAIL,
        emailVerified: true,
        displayName: "Jacob (local design sandbox)",
        password: DESIGN_PASSWORD,
      }));
    if (user.disabled || !user.emailVerified) {
      throw new Error(
        "Existing sandbox account is disabled or unverified; refusing to override it.",
      );
    }
    const db = getFirestore(app);
    const records = [
      ...designRecords(user.uid),
      ...publishedDesignRecords(user.uid),
    ];
    const created = await db.runTransaction(async (transaction) => {
      const snapshots = await transaction.getAll(
        ...records.map((record) => db.doc(record.path)),
      );
      let count = 0;
      for (const [index, record] of records.entries()) {
        if (!snapshots[index]?.exists) {
          transaction.create(db.doc(record.path), record.data);
          count++;
        }
      }
      return count;
    });
    console.log(
      `Local sandbox ready: ${DESIGN_EMAIL}. Created ${created} missing records; existing edits preserved.`,
    );
    if (!existing) {
      console.log(`Emulator-only password: ${DESIGN_PASSWORD}`);
    }
    console.log(
      "Open /signin?redirect=%2Fmanage on the emulator web server. This login is separate from production.",
    );
  } finally {
    await deleteApp(app);
  }
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});

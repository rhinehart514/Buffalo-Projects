/**
 * Non-destructively copies legacy `cohortWaitlist` rows into `cohortInterest`.
 *
 * Legacy rows did not persist explicit event-communication consent, so they
 * become suppressed historical interests. A later explicit submission uses
 * the same HMAC document ID and safely reactivates the row. Existing target
 * rows are never overwritten, and source rows are never deleted.
 *
 * Usage:
 *   pnpm --filter @buffalo/web firebase:cohort-interest:migrate
 *   pnpm --filter @buffalo/web firebase:cohort-interest:migrate -- --execute
 *
 * Requires FIREBASE_SERVICE_ACCOUNT_BASE64 and COHORT_INTEREST_ID_SECRET.
 */
import { createHmac } from "node:crypto";

import { cert, getApps, initializeApp } from "firebase-admin/app";
import {
  FieldValue,
  getFirestore,
  type Firestore,
} from "firebase-admin/firestore";
import { z } from "zod";

const EXECUTE = process.argv.includes("--execute");
const EmailSchema = z.string().trim().toLowerCase().email().max(254);

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} env var is required`);
  }
  return value;
}

function initFirestore(): Firestore {
  if (getApps().length === 0) {
    const serviceAccount = JSON.parse(
      Buffer.from(
        requiredEnv("FIREBASE_SERVICE_ACCOUNT_BASE64"),
        "base64",
      ).toString("utf-8"),
    ) as Parameters<typeof cert>[0];
    initializeApp({ credential: cert(serviceAccount) });
  }
  return getFirestore();
}

function targetId(email: string): string {
  return `ci_${createHmac("sha256", requiredEnv("COHORT_INTEREST_ID_SECRET"))
    .update(email)
    .digest("hex")}`;
}

async function run() {
  const db = initFirestore();
  const legacy = await db.collection("cohortWaitlist").get();
  let migrated = 0;
  let existing = 0;
  let invalid = 0;

  for (const source of legacy.docs) {
    const data = source.data();
    const parsedEmail = EmailSchema.safeParse(data["email"]);
    if (!parsedEmail.success) {
      invalid += 1;
      continue;
    }

    const email = parsedEmail.data;
    const id = targetId(email);
    if (!EXECUTE) {
      const target = await db.collection("cohortInterest").doc(id).get();
      if (target.exists) {
        existing += 1;
      } else {
        migrated += 1;
      }
      continue;
    }

    const outcome = await db.runTransaction(async (transaction) => {
      const ref = db.collection("cohortInterest").doc(id);
      const target = await transaction.get(ref);
      if (target.exists) {
        return "existing" as const;
      }
      const now = FieldValue.serverTimestamp();
      transaction.create(ref, {
        source: "legacy_waitlist_migration",
        status: "unsubscribed",
        createdAt: data["createdAt"] ?? now,
        updatedAt: now,
        unsubscribedAt: now,
        migratedAt: now,
      });
      return "migrated" as const;
    });
    if (outcome === "existing") {
      existing += 1;
    } else {
      migrated += 1;
    }
  }

  console.log(
    `${EXECUTE ? "Migration" : "Dry run"} complete: ${migrated} new, ${existing} existing, ${invalid} invalid. Legacy rows unchanged.`,
  );
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

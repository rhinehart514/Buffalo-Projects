import { createHmac } from "node:crypto";

import {
  businessHiringBetaInterestSchema,
  businessHiringBetaSubmissionSchema,
  type BusinessHiringBetaInterest,
  type BusinessHiringBetaSubmission,
} from "@buffalo/schema";
import {
  FieldValue,
  Timestamp,
  type DocumentData,
  type QueryDocumentSnapshot,
} from "firebase-admin/firestore";

import { adminDb } from "@/services/firebaseAdmin";

const COLLECTION = "businessHiringBetaInterests";

function idSecret(): string {
  const secret = process.env["COHORT_INTEREST_ID_SECRET"];
  if (secret) {
    return secret;
  }
  if (
    process.env["NODE_ENV"] === "test" ||
    process.env["NEXT_PUBLIC_FIREBASE_EMULATOR"] === "1" ||
    process.env["NEXT_PUBLIC_FIREBASE_EMULATOR"]?.toLowerCase() === "true"
  ) {
    return "buffalo-business-hiring-beta-test-key";
  }
  throw new Error("COHORT_INTEREST_ID_SECRET env var is required");
}

/** Stable and opaque so an email never appears in a Firestore document path. */
export function businessHiringBetaInterestId(email: string): string {
  const normalized = email.trim().toLowerCase();
  return `bh_${createHmac("sha256", idSecret())
    .update(`business-hiring-beta:${normalized}`)
    .digest("hex")}`;
}

export async function submitBusinessHiringBetaInterest(
  input: BusinessHiringBetaSubmission,
): Promise<{ ok: true; id: string; isNew: boolean } | { ok: false }> {
  const parsed = businessHiringBetaSubmissionSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false };
  }

  const id = businessHiringBetaInterestId(parsed.data.email);
  const ref = adminDb.collection(COLLECTION).doc(id);
  const isNew = await adminDb.runTransaction(async (transaction) => {
    const existing = await transaction.get(ref);
    const now = FieldValue.serverTimestamp();
    transaction.set(
      ref,
      {
        ...parsed.data,
        source: "jobs_hiring_beta",
        status: "active",
        communicationConsentAt: now,
        updatedAt: now,
        ...(!existing.exists ? { createdAt: now } : {}),
      },
      { merge: true },
    );
    return !existing.exists;
  });

  return { ok: true, id, isNew };
}

function asDate(value: unknown): Date {
  if (value instanceof Date) {
    return value;
  }
  if (value instanceof Timestamp) {
    return value.toDate();
  }
  if (value && typeof value === "object" && "toDate" in value) {
    return (value as { toDate: () => Date }).toDate();
  }
  throw new Error("Business hiring beta timestamp is missing or invalid");
}

function parseInterest(
  snapshot: QueryDocumentSnapshot<DocumentData>,
): BusinessHiringBetaInterest {
  const data = snapshot.data();
  return businessHiringBetaInterestSchema.parse({
    ...data,
    id: snapshot.id,
    communicationConsentAt: asDate(data["communicationConsentAt"]),
    createdAt: asDate(data["createdAt"]),
    updatedAt: asDate(data["updatedAt"]),
  });
}

export async function listBusinessHiringBetaInterests(
  limit = 100,
): Promise<BusinessHiringBetaInterest[]> {
  const snapshot = await adminDb
    .collection(COLLECTION)
    .orderBy("createdAt", "desc")
    .limit(Math.min(100, Math.max(1, Math.floor(limit))))
    .get();
  return snapshot.docs.map(parseInterest);
}

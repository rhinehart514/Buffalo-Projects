import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

import {
  cohortInterestSchema,
  cohortInterestStatusSchema,
  cohortInterestSubmissionSchema,
  type CohortInterest,
  type CohortInterestSource,
  type CohortInterestSubmission,
  type CohortInterestStatus,
} from "@buffalo/schema";
import {
  FieldValue,
  Timestamp,
  type DocumentData,
  type QueryDocumentSnapshot,
} from "firebase-admin/firestore";
import { z } from "zod";

import { ensureCohortSignupAccount } from "./signupAccount";

import { adminDb } from "@/services/firebaseAdmin";

const COLLECTION = "cohortInterest";
const DEFAULT_PAGE_SIZE = 50;
const MAX_PAGE_SIZE = 100;

export type SubmitCohortInterestResult =
  | {
      ok: true;
      id: string;
      email: string;
      isNew: boolean;
      resubscribed: boolean;
      verificationRequired: boolean;
      shouldSendVerification: boolean;
      planningToken?: string;
    }
  | { ok: false; reason: "invalid_submission" };

export interface ListCohortInterestsOptions {
  limit?: number;
  status?: CohortInterestStatus;
  afterCreatedAt?: Date;
}

export interface ListCohortInterestsResult {
  interests: CohortInterest[];
  nextCreatedAt: Date | null;
}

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
    return "buffalo-open-cohorts-test-emulator-key-only";
  }
  throw new Error("COHORT_INTEREST_ID_SECRET env var is required");
}

/** Opaque, deterministic ID. Email never appears in a Firestore document path. */
export function cohortInterestId(email: string): string {
  const normalized = email.trim().toLowerCase();
  return `ci_${createHmac("sha256", idSecret())
    .update(normalized)
    .digest("hex")}`;
}

/**
 * Confirmation emails per address. The record's ID is an HMAC of the
 * address, so these counters are per email without storing it in a key.
 */
export const MAX_VERIFICATION_SENDS_PER_DAY = 3;
export const VERIFICATION_RESEND_INTERVAL_MS = 10 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Malformed stored history counts as no sends rather than blocking forever. */
const storedSendTimesSchema = z.array(z.number().finite()).catch([]);

function recentVerificationSends(
  stored: readonly number[],
  nowMs: number,
): number[] {
  return stored.filter((sentAt) => sentAt > nowMs - DAY_MS && sentAt <= nowMs);
}

function mayResendVerification(sendTimes: number[], nowMs: number): boolean {
  return (
    sendTimes.length < MAX_VERIFICATION_SENDS_PER_DAY &&
    sendTimes.every(
      (sentAt) => sentAt <= nowMs - VERIFICATION_RESEND_INTERVAL_MS,
    )
  );
}

export async function submitCohortInterest(
  input: CohortInterestSubmission,
  source: CohortInterestSource = "open_cohorts_landing",
): Promise<SubmitCohortInterestResult> {
  const parsed = cohortInterestSubmissionSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, reason: "invalid_submission" };
  }

  const {
    email,
    communicationConsent,
    exploration,
    accessNeeds,
    name,
    experience,
    participation,
    availability,
    groups,
  } = parsed.data;
  const id = cohortInterestId(email);
  const ref = adminDb.collection(COLLECTION).doc(id);
  const planningToken = randomBytes(32).toString("base64url");
  const planningTokenHash = createHash("sha256")
    .update(planningToken)
    .digest("hex");

  const state = await adminDb.runTransaction(async (transaction) => {
    const nowMs = Date.now();
    const existing = await transaction.get(ref);
    const existingStatus = existing.data()?.["status"] as string | undefined;
    const isNew = !existing.exists;
    const resubscribed = false;
    if (existingStatus === "active") {
      return {
        isNew: false,
        resubscribed: false,
        verificationRequired: false,
        shouldSendVerification: false,
      };
    }
    if (existingStatus === "unsubscribed") {
      return {
        isNew: false,
        resubscribed: false,
        verificationRequired: false,
        shouldSendVerification: false,
      };
    }
    const now = FieldValue.serverTimestamp();
    const sendTimes = recentVerificationSends(
      storedSendTimesSchema.parse(existing.data()?.["verificationSendTimes"]),
      nowMs,
    );
    if (existingStatus === "pending") {
      // Anyone can submit any address, so a re-submit must not rewrite the
      // pending record or mint a new planning receipt for it. It may only
      // resend the confirmation, and only within the per-address budget.
      const shouldSendVerification = mayResendVerification(sendTimes, nowMs);
      if (shouldSendVerification) {
        transaction.update(ref, {
          verificationSendTimes: [...sendTimes, nowMs],
          updatedAt: now,
        });
      }
      return {
        isNew: false,
        resubscribed: false,
        verificationRequired: true,
        shouldSendVerification,
      };
    }

    transaction.set(
      ref,
      {
        email,
        ...(exploration ? { exploration } : {}),
        ...(accessNeeds ? { accessNeeds } : {}),
        ...(name ? { name } : {}),
        ...(experience ? { experience } : {}),
        ...(participation ? { participation } : {}),
        ...(availability ? { availability } : {}),
        ...(groups ? { groups } : {}),
        source,
        status: "pending",
        communicationConsentRequested: communicationConsent,
        communicationConsentRequestedAt: now,
        communicationConsent: FieldValue.delete(),
        communicationConsentAt: FieldValue.delete(),
        planningTokenHash,
        verificationSendTimes: [...sendTimes, nowMs],
        updatedAt: now,
        unsubscribedAt: null,
        ...(isNew ? { createdAt: now } : {}),
      },
      { merge: true },
    );

    return {
      isNew,
      resubscribed,
      verificationRequired: true,
      shouldSendVerification: true,
      planningToken,
    };
  });

  return {
    ok: true,
    id,
    email,
    ...state,
  };
}

function tokenMatches(actual: string, expectedHash: string): boolean {
  const actualHash = createHash("sha256").update(actual).digest();
  const expected = Buffer.from(expectedHash, "hex");
  return (
    expected.length === actualHash.length &&
    timingSafeEqual(actualHash, expected)
  );
}

/** Save the optional second-step answers using the one-time browser receipt. */
export async function saveCohortInterestPlanning(
  input: CohortInterestSubmission,
  planningToken: string,
): Promise<boolean> {
  const parsed = cohortInterestSubmissionSchema.safeParse(input);
  if (!parsed.success || planningToken.length < 32) {
    return false;
  }

  const {
    email,
    exploration,
    accessNeeds,
    name,
    experience,
    participation,
    availability,
    groups,
  } = parsed.data;
  const ref = adminDb.collection(COLLECTION).doc(cohortInterestId(email));
  return adminDb.runTransaction(async (transaction) => {
    const existing = await transaction.get(ref);
    const rawExistingData: unknown = existing.data();
    const expectedHash =
      rawExistingData &&
      typeof rawExistingData === "object" &&
      "planningTokenHash" in rawExistingData
        ? rawExistingData.planningTokenHash
        : undefined;
    if (
      !existing.exists ||
      typeof expectedHash !== "string" ||
      !tokenMatches(planningToken, expectedHash)
    ) {
      return false;
    }

    transaction.update(ref, {
      ...(exploration ? { exploration } : {}),
      ...(accessNeeds ? { accessNeeds } : {}),
      ...(name ? { name } : {}),
      ...(experience ? { experience } : {}),
      ...(participation ? { participation } : {}),
      ...(availability ? { availability } : {}),
      ...(groups ? { groups } : {}),
      planningTokenHash: FieldValue.delete(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    return true;
  });
}

/** Activate communication only after the mailbox owner confirms the link. */
export async function confirmCohortInterest(id: string): Promise<boolean> {
  const ref = adminDb.collection(COLLECTION).doc(id);
  const result = await adminDb.runTransaction(async (transaction) => {
    const existing = await transaction.get(ref);
    if (!existing.exists) {
      return { confirmed: false, email: null };
    }
    const data = existing.data();
    const status = data?.["status"] as string | undefined;
    if (status === "active") {
      return { confirmed: true, email: data?.["email"] as string | undefined };
    }
    if (status !== "pending") {
      return { confirmed: false, email: null };
    }
    const now = FieldValue.serverTimestamp();
    transaction.update(ref, {
      status: "active",
      communicationConsent: data?.["communicationConsentRequested"] === true,
      communicationConsentAt: now,
      communicationConsentRequested: FieldValue.delete(),
      communicationConsentRequestedAt: FieldValue.delete(),
      updatedAt: now,
    });
    return { confirmed: true, email: data?.["email"] as string | undefined };
  });
  if (result.confirmed && result.email) {
    await ensureCohortSignupAccount(result.email);
  }
  return result.confirmed;
}

/** Whether `email` has a live signup (pending or confirmed) for the weekly night. */
export async function isCohortMember(email: string): Promise<boolean> {
  const snapshot = await adminDb
    .collection(COLLECTION)
    .doc(cohortInterestId(email))
    .get();
  const status = snapshot.data()?.["status"] as string | undefined;
  return status === "pending" || status === "active";
}

/** Current confirmed room membership, separate from a pending public signup. */
export async function readWeeklyRoomMembershipStatus(
  email: string,
): Promise<CohortInterestStatus | null> {
  const snapshot = await adminDb
    .collection(COLLECTION)
    .doc(cohortInterestId(email))
    .get();
  const status = cohortInterestStatusSchema.safeParse(
    snapshot.data()?.["status"],
  );
  return status.success ? status.data : null;
}

/** How many live signups the weekly night has — a count, never who. */
export async function countCohortMembers(): Promise<number> {
  const snapshot = await adminDb
    .collection(COLLECTION)
    .where("status", "in", ["pending", "active"])
    .count()
    .get();
  return snapshot.data().count;
}

/**
 * Consent-safe removal used by signed email management links. The row remains
 * as a suppression record so a duplicate import cannot re-enable messaging.
 */
export async function unsubscribeCohortInterest(id: string): Promise<boolean> {
  const ref = adminDb.collection(COLLECTION).doc(id);
  return adminDb.runTransaction(async (transaction) => {
    const existing = await transaction.get(ref);
    if (!existing.exists) {
      return false;
    }
    const now = FieldValue.serverTimestamp();
    transaction.update(ref, {
      status: "unsubscribed",
      email: FieldValue.delete(),
      exploration: FieldValue.delete(),
      accessNeeds: FieldValue.delete(),
      name: FieldValue.delete(),
      experience: FieldValue.delete(),
      participation: FieldValue.delete(),
      availability: FieldValue.delete(),
      groups: FieldValue.delete(),
      communicationConsent: FieldValue.delete(),
      communicationConsentAt: FieldValue.delete(),
      communicationConsentRequested: FieldValue.delete(),
      communicationConsentRequestedAt: FieldValue.delete(),
      planningTokenHash: FieldValue.delete(),
      unsubscribedAt: now,
      updatedAt: now,
    });
    return true;
  });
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
  throw new Error("Cohort interest timestamp is missing or invalid");
}

function parseInterest(
  snapshot: QueryDocumentSnapshot<DocumentData>,
): CohortInterest {
  const data = snapshot.data();
  const normalized: Record<string, unknown> = {
    ...data,
    id: snapshot.id,
    createdAt: asDate(data["createdAt"]),
    updatedAt: asDate(data["updatedAt"]),
    ...(data["migratedAt"] ? { migratedAt: asDate(data["migratedAt"]) } : {}),
  };
  if (data["communicationConsentAt"] !== undefined) {
    normalized["communicationConsentAt"] = asDate(
      data["communicationConsentAt"],
    );
  }
  if (data["communicationConsentRequestedAt"] !== undefined) {
    normalized["communicationConsentRequestedAt"] = asDate(
      data["communicationConsentRequestedAt"],
    );
  }
  normalized["unsubscribedAt"] =
    data["unsubscribedAt"] === null ? null : asDate(data["unsubscribedAt"]);
  return cohortInterestSchema.parse(normalized);
}

export async function listCohortInterests(
  options: ListCohortInterestsOptions = {},
): Promise<ListCohortInterestsResult> {
  const pageSize = Math.min(
    MAX_PAGE_SIZE,
    Math.max(1, Math.floor(options.limit ?? DEFAULT_PAGE_SIZE)),
  );
  let query = adminDb
    .collection(COLLECTION)
    .orderBy("createdAt", "desc")
    .limit(pageSize);

  if (options.status) {
    query = adminDb
      .collection(COLLECTION)
      .where("status", "==", options.status)
      .orderBy("createdAt", "desc")
      .limit(pageSize);
  }
  if (options.afterCreatedAt) {
    query = query.startAfter(options.afterCreatedAt);
  }

  const snapshot = await query.get();
  const interests = snapshot.docs.map(parseInterest);
  return {
    interests,
    nextCreatedAt:
      interests.length === pageSize
        ? (interests.at(-1)?.createdAt ?? null)
        : null,
  };
}

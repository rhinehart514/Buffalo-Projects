import { FieldValue, type Timestamp } from "firebase-admin/firestore";

import { recordDiscoveryEvent } from "@/services/discoveryAnalyticsService";
import { adminDb } from "@/services/firebaseAdmin";
import type { MatchSignals, Membership, SkillLevel } from "@/types/domain";

/**
 * Membership service — the cohort intake write. Turns a builder into a real,
 * matchable applicant: a pending Membership in the `memberships` collection
 * carrying the four match signals the matcher pairs on. Server-only (admin SDK);
 * Firestore rules deny all client writes to memberships.
 *
 * Idempotent per builder: the membership doc id is the builderId, so a builder
 * re-applying updates their one pending application instead of spawning
 * duplicates the operator would have to de-dupe by hand. (One cohort run at a
 * time; this can grow to multiple memberships per builder later if it needs to.)
 */

const COLLECTION = "memberships";
const MAX_SIGNAL_LEN = 500;

function toDate(value: Timestamp | null | undefined): Date {
  if (value && typeof value.toDate === "function") {
    return value.toDate();
  }
  return new Date();
}

const SKILL_LEVELS: readonly SkillLevel[] = ["new", "some", "experienced"];

function normalizeSignals(
  input: Partial<MatchSignals> | undefined,
): MatchSignals | null {
  const stuckOn = input?.stuckOn?.trim();
  const currentBuild = input?.currentBuild?.trim();
  // The two load-bearing signals — the matcher needs at least these. The rest
  // can be thin without blocking an application.
  if (!stuckOn || !currentBuild) {
    return null;
  }
  const skillLevel =
    input?.skillLevel && SKILL_LEVELS.includes(input.skillLevel)
      ? input.skillLevel
      : "some";
  return {
    stuckOn: stuckOn.slice(0, MAX_SIGNAL_LEN),
    wantToLearnNext: (input?.wantToLearnNext?.trim() ?? "").slice(
      0,
      MAX_SIGNAL_LEN,
    ),
    currentBuild: currentBuild.slice(0, MAX_SIGNAL_LEN),
    skillLevel,
  };
}

export interface MembershipApplicationInput {
  builderId: string;
  signals: Partial<MatchSignals>;
  /** How they came in — e.g. an event ref, "join", or "waitlist". */
  source?: string;
}

export async function createMembershipApplication(
  input: MembershipApplicationInput,
): Promise<
  { ok: true; membershipId: string } | { ok: false; reason: "invalid" }
> {
  if (!input.builderId) {
    return { ok: false, reason: "invalid" };
  }
  const signals = normalizeSignals(input.signals);
  if (!signals) {
    return { ok: false, reason: "invalid" };
  }

  const membershipId = input.builderId;
  await adminDb
    .collection(COLLECTION)
    .doc(membershipId)
    .set(
      {
        builderId: input.builderId,
        cohortId: null,
        status: "applied",
        role: "member",
        signals,
        ...(input.source ? { source: input.source } : {}),
        appliedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );

  await recordDiscoveryEvent("cohort_application", {
    source: input.source ?? "join",
    skillLevel: signals.skillLevel,
  });

  return { ok: true, membershipId };
}

interface MembershipDoc {
  builderId: string;
  cohortId: string | null;
  status: Membership["status"];
  role?: Membership["role"];
  signals: MatchSignals;
  source?: string;
  appliedAt?: Timestamp;
  matchedAt?: Timestamp;
}

function mapMembership(id: string, d: MembershipDoc): Membership {
  return {
    id,
    builderId: d.builderId,
    cohortId: d.cohortId ?? null,
    status: d.status,
    role: d.role ?? "member",
    signals: d.signals,
    ...(d.source ? { source: d.source } : {}),
    appliedAt: toDate(d.appliedAt),
    ...(d.matchedAt ? { matchedAt: toDate(d.matchedAt) } : {}),
  };
}

/** Read a builder's membership/application, if any. Used by the member home. */
export async function getMembershipForBuilder(
  builderId: string,
): Promise<Membership | null> {
  const snap = await adminDb.collection(COLLECTION).doc(builderId).get();
  return snap.exists
    ? mapMembership(snap.id, snap.data() as MembershipDoc)
    : null;
}

/** Pending applicants, newest first — the operator's queue to assemble from. */
export async function listApplicants(): Promise<Membership[]> {
  const snap = await adminDb
    .collection(COLLECTION)
    .where("status", "==", "applied")
    .orderBy("appliedAt", "desc")
    .get();
  return snap.docs.map((d) => mapMembership(d.id, d.data() as MembershipDoc));
}

/** Every membership in a cohort (the room). */
export async function listCohortMembers(
  cohortId: string,
): Promise<Membership[]> {
  const snap = await adminDb
    .collection(COLLECTION)
    .where("cohortId", "==", cohortId)
    .get();
  return snap.docs.map((d) => mapMembership(d.id, d.data() as MembershipDoc));
}

/** Confirm an applicant into a cohort (operator action; never silent). */
export async function confirmMembership(
  membershipId: string,
  cohortId: string,
): Promise<void> {
  await adminDb.collection(COLLECTION).doc(membershipId).update({
    cohortId,
    status: "matched",
    matchedAt: FieldValue.serverTimestamp(),
  });
}

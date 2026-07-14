import { FieldValue, type Timestamp } from "firebase-admin/firestore";

import { recordDiscoveryEvent } from "@/services/discoveryAnalyticsService";
import { adminDb } from "@/services/firebaseAdmin";
import type {
  CohortApplicationDetails,
  MatchSignals,
  Membership,
  SkillLevel,
} from "@/types/domain";

/**
 * Membership service — the cohort intake write. Turns a builder into a real,
 * matchable applicant: a pending Membership in the `memberships` collection
 * carrying the four signals the operator reviews. Server-only (admin SDK);
 * Firestore rules deny all client writes to memberships.
 *
 * A pending application is idempotent per builder. Confirmed memberships are
 * cohort-specific so completing one room never erases a builder's history.
 */

const COLLECTION = "memberships";
const MAX_SIGNAL_LEN = 500;
const MAX_AVAILABILITY_LEN = 300;
const MAX_ARTIFACT_DESCRIPTION_LEN = 500;
const applicationId = (builderId: string) => `application:${builderId}`;
const membershipId = (cohortId: string, builderId: string) =>
  `${cohortId}:${builderId}`;

export class CohortMembershipError extends Error {
  constructor(
    public readonly code:
      | "invalid_room_size"
      | "duplicate_applicant"
      | "applicant_not_pending"
      | "cohort_not_forming"
      | "already_in_active_cohort",
    message: string,
  ) {
    super(message);
    this.name = "CohortMembershipError";
  }
}

export function assertConfirmedRoomSize(size: number): void {
  if (!Number.isInteger(size) || size < 4 || size > 6) {
    throw new CohortMembershipError(
      "invalid_room_size",
      "A confirmed room must contain 4 to 6 builders.",
    );
  }
}

function toDate(value: Timestamp | null | undefined): Date {
  if (value && typeof value.toDate === "function") {
    return value.toDate();
  }
  // Never invent a recent application/session time when persisted data is
  // missing. Epoch sorts legacy/incomplete rows last and stays visibly honest.
  return new Date(0);
}

const SKILL_LEVELS: readonly SkillLevel[] = ["new", "some", "experienced"];

function normalizeSignals(
  input: Partial<MatchSignals> | undefined,
): MatchSignals | null {
  const stuckOn = input?.stuckOn?.trim();
  const currentBuild = input?.currentBuild?.trim();
  // The two load-bearing signals — the operator needs at least these. The rest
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
    ...(input?.canHelpWith?.trim()
      ? { canHelpWith: input.canHelpWith.trim().slice(0, MAX_SIGNAL_LEN) }
      : {}),
  };
}

function normalizeApplicationDetails(
  input: Partial<CohortApplicationDetails> | undefined,
): CohortApplicationDetails | undefined {
  const availability = input?.availability?.trim();
  const contactEmail = input?.contactEmail?.trim().toLowerCase();
  const artifactDescription = input?.artifactDescription?.trim();
  let artifactUrl: string | undefined;
  if (input?.artifactUrl?.trim()) {
    try {
      const parsed = new URL(input.artifactUrl.trim());
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        artifactUrl = parsed.toString().slice(0, 1_000);
      }
    } catch {
      // An invalid optional work sample is omitted; the required intake stays.
    }
  }
  const normalized: CohortApplicationDetails = {
    ...(availability
      ? { availability: availability.slice(0, MAX_AVAILABILITY_LEN) }
      : {}),
    ...(contactEmail ? { contactEmail: contactEmail.slice(0, 320) } : {}),
    ...(artifactUrl ? { artifactUrl } : {}),
    ...(artifactDescription
      ? {
          artifactDescription: artifactDescription.slice(
            0,
            MAX_ARTIFACT_DESCRIPTION_LEN,
          ),
        }
      : {}),
  };
  return Object.keys(normalized).length > 0 ? normalized : undefined;
}

export interface MembershipApplicationInput {
  builderId: string;
  signals: Partial<MatchSignals>;
  application?: Partial<CohortApplicationDetails>;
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

  const pendingId = applicationId(input.builderId);
  const application = normalizeApplicationDetails(input.application);
  await adminDb.runTransaction(async (tx) => {
    const builderMemberships = await tx.get(
      adminDb.collection(COLLECTION).where("builderId", "==", input.builderId),
    );
    if (
      builderMemberships.docs.some((doc) => {
        const status = (doc.data() as MembershipDoc).status;
        return status === "matched" || status === "active";
      })
    ) {
      throw new CohortMembershipError(
        "already_in_active_cohort",
        "You already have a current cohort.",
      );
    }

    const ref = adminDb.collection(COLLECTION).doc(pendingId);
    tx.set(
      ref,
      {
        builderId: input.builderId,
        cohortId: null,
        status: "applied",
        role: "member",
        signals,
        ...(application ? { application } : {}),
        ...(input.source ? { source: input.source } : {}),
        appliedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
    // Remove any legacy builder-id application after copying it into the
    // explicit pending identity. Completed cohort memberships are untouched.
    for (const doc of builderMemberships.docs) {
      if (doc.id !== pendingId && doc.data()["status"] === "applied") {
        tx.delete(doc.ref);
      }
    }
  });

  await recordDiscoveryEvent("cohort_application", {
    source: input.source ?? "join",
    skillLevel: signals.skillLevel,
  });

  return { ok: true, membershipId: pendingId };
}

interface MembershipDoc {
  builderId: string;
  cohortId: string | null;
  status: Membership["status"];
  role?: Membership["role"];
  signals: MatchSignals;
  application?: CohortApplicationDetails;
  source?: string;
  appliedAt?: Timestamp;
  matchedAt?: Timestamp;
  activatedAt?: Timestamp;
  completedAt?: Timestamp;
  withdrawnAt?: Timestamp;
}

function mapMembership(id: string, d: MembershipDoc): Membership {
  return {
    id,
    builderId: d.builderId,
    cohortId: d.cohortId ?? null,
    status: d.status,
    role: d.role ?? "member",
    signals: d.signals,
    ...(d.application ? { application: d.application } : {}),
    ...(d.source ? { source: d.source } : {}),
    appliedAt: toDate(d.appliedAt),
    ...(d.matchedAt ? { matchedAt: toDate(d.matchedAt) } : {}),
    ...(d.activatedAt ? { activatedAt: toDate(d.activatedAt) } : {}),
    ...(d.completedAt ? { completedAt: toDate(d.completedAt) } : {}),
    ...(d.withdrawnAt ? { withdrawnAt: toDate(d.withdrawnAt) } : {}),
  };
}

/** Read a builder's membership/application, if any. Used by the member home. */
export async function getMembershipForBuilder(
  builderId: string,
): Promise<Membership | null> {
  const snap = await adminDb
    .collection(COLLECTION)
    .where("builderId", "==", builderId)
    .get();
  const memberships = snap.docs.map((doc) =>
    mapMembership(doc.id, doc.data() as MembershipDoc),
  );
  const rank: Record<Membership["status"], number> = {
    active: 5,
    matched: 4,
    applied: 3,
    completed: 2,
    withdrawn: 1,
  };
  return (
    memberships.sort(
      (a, b) =>
        rank[b.status] - rank[a.status] ||
        b.appliedAt.getTime() - a.appliedAt.getTime(),
    )[0] ?? null
  );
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
export async function confirmMemberships(
  pendingMembershipIds: readonly string[],
  cohortId: string,
): Promise<number> {
  const uniqueIds = [...new Set(pendingMembershipIds)];
  if (uniqueIds.length !== pendingMembershipIds.length) {
    throw new CohortMembershipError(
      "duplicate_applicant",
      "Each applicant can only be selected once.",
    );
  }

  return adminDb.runTransaction(async (tx) => {
    const cohortRef = adminDb.collection("cohorts").doc(cohortId);
    const cohortSnap = await tx.get(cohortRef);
    if (!cohortSnap.exists || cohortSnap.data()?.["status"] !== "forming") {
      throw new CohortMembershipError(
        "cohort_not_forming",
        "Only a forming cohort can accept members.",
      );
    }

    const existing = await tx.get(
      adminDb.collection(COLLECTION).where("cohortId", "==", cohortId),
    );
    const finalSize = existing.size + uniqueIds.length;
    assertConfirmedRoomSize(finalSize);

    const pendingRefs = uniqueIds.map((id) =>
      adminDb.collection(COLLECTION).doc(id),
    );
    const pendingSnaps = await Promise.all(
      pendingRefs.map((ref) => tx.get(ref)),
    );
    const builderIds = pendingSnaps.map((snap) => {
      const data = snap.data() as MembershipDoc | undefined;
      if (!snap.exists || data?.status !== "applied" || data.cohortId) {
        throw new CohortMembershipError(
          "applicant_not_pending",
          "Every selected builder must still be a pending applicant.",
        );
      }
      return data.builderId;
    });
    if (new Set(builderIds).size !== builderIds.length) {
      throw new CohortMembershipError(
        "duplicate_applicant",
        "Each builder can only join a room once.",
      );
    }

    pendingSnaps.forEach((snap) => {
      const data = snap.data() as MembershipDoc;
      tx.set(
        adminDb
          .collection(COLLECTION)
          .doc(membershipId(cohortId, data.builderId)),
        {
          ...data,
          cohortId,
          status: "matched",
          matchedAt: FieldValue.serverTimestamp(),
        },
      );
      tx.delete(snap.ref);
    });
    return uniqueIds.length;
  });
}

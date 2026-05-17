// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BUFFALO PROJECTS — MILESTONE SERVICE
// CRUD for builders/{uid}/milestones subcollection
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import type { firestore } from "firebase-admin";
import { FieldValue } from "firebase-admin/firestore";

import { adminDb } from "@/services/firebaseAdmin";
import type { Milestone, Week } from "@/types/accelerator";

type MilestoneSource = NonNullable<Milestone["source"]>;

// ── Helpers ─────────────────────────────────────────────────────────

function milestonesRef(builderId: string) {
  return adminDb.collection("builders").doc(builderId).collection("milestones");
}

function toMilestone(
  doc: firestore.DocumentSnapshot,
  builderId: string,
): Milestone {
  const raw = doc.data() as Record<string, unknown>;
  const createdAtField = raw["createdAt"] as
    | { toDate?: () => Date }
    | undefined;
  return {
    id: doc.id,
    builderId,
    ...raw,
    createdAt: createdAtField?.toDate?.() ?? new Date(),
  } as Milestone;
}

// ── CRUD ────────────────────────────────────────────────────────────

export async function createMilestone(
  builderId: string,
  data: {
    shipped: string;
    learned: string;
    next: string;
    projectId?: string;
    evidenceLinks?: string[];
    /** Preferred: spec §01 Milestone.photoUrls. `photos` accepted for legacy callers. */
    photoUrls?: string[];
    photos?: string[];
    cohortId?: string;
    podId?: string;
    week?: Week;
    /** Provenance; defaults to 'manual'. */
    source?: MilestoneSource;
    /** Provider-specific id for idempotency (commit sha, post id, etc.). */
    sourceRef?: string;
    /** Whether a Coach Agent drafted this. Drafts should also set asDraft=true. */
    agentDrafted?: boolean;
    /** If true, leaves publishedAt=null so /b/[handle] won't render it until the builder publishes. */
    asDraft?: boolean;
  },
): Promise<Milestone> {
  const {
    photos,
    photoUrls,
    source,
    sourceRef,
    agentDrafted,
    asDraft,
    ...rest
  } = data;

  const resolvedPhotoUrls = photoUrls ?? photos;
  const resolvedSource: MilestoneSource = source ?? "manual";
  const nowTimestamp = FieldValue.serverTimestamp();

  const payload: Record<string, unknown> = {
    builderId,
    ...rest,
    comments: [],
    source: resolvedSource,
    agentDrafted: agentDrafted ?? false,
    createdAt: nowTimestamp,
  };
  if (resolvedPhotoUrls !== undefined) {
    payload["photoUrls"] = resolvedPhotoUrls;
  }
  if (sourceRef !== undefined) {
    payload["sourceRef"] = sourceRef;
  }
  // Drafts remain unpublished until publishMilestone(); everything else is published on write.
  if (!asDraft) {
    payload["publishedAt"] = nowTimestamp;
  }

  const ref = await milestonesRef(builderId).add(payload);

  const now = new Date();
  return {
    id: ref.id,
    builderId,
    shipped: data.shipped,
    learned: data.learned,
    next: data.next,
    projectId: data.projectId,
    evidenceLinks: data.evidenceLinks,
    photoUrls: resolvedPhotoUrls,
    cohortId: data.cohortId,
    podId: data.podId,
    week: data.week,
    source: resolvedSource,
    sourceRef,
    agentDrafted: agentDrafted ?? false,
    publishedAt: asDraft ? undefined : now,
    comments: [],
    createdAt: now,
  };
}

/**
 * Flip an agent-drafted milestone from draft to published.
 * Safe to call on already-published milestones (no-op beyond timestamp refresh).
 */
export async function publishMilestone(
  builderId: string,
  milestoneId: string,
): Promise<void> {
  await milestonesRef(builderId).doc(milestoneId).update({
    publishedAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
}

export async function getMilestones(builderId: string): Promise<Milestone[]> {
  const snap = await milestonesRef(builderId)
    .orderBy("createdAt", "desc")
    .get();
  return snap.docs.map((d) => toMilestone(d, builderId));
}

export async function getMilestonesByProject(
  builderId: string,
  projectId: string,
): Promise<Milestone[]> {
  const snap = await milestonesRef(builderId)
    .where("projectId", "==", projectId)
    .orderBy("createdAt", "desc")
    .get();
  return snap.docs.map((d) => toMilestone(d, builderId));
}

export async function updateMilestone(
  builderId: string,
  milestoneId: string,
  data: {
    shipped?: string;
    learned?: string;
    next?: string;
    evidenceLinks?: string[];
    /** Preferred: spec §01 Milestone.photoUrls. `photos` accepted for legacy callers. */
    photoUrls?: string[];
    photos?: string[];
  },
): Promise<void> {
  const { photos, photoUrls, ...rest } = data;
  const payload: Record<string, unknown> = {
    ...rest,
    updatedAt: FieldValue.serverTimestamp(),
  };
  const resolvedPhotoUrls = photoUrls ?? photos;
  if (resolvedPhotoUrls !== undefined) {
    payload["photoUrls"] = resolvedPhotoUrls;
  }

  await milestonesRef(builderId).doc(milestoneId).update(payload);
}

export async function deleteMilestone(
  builderId: string,
  milestoneId: string,
): Promise<void> {
  await milestonesRef(builderId).doc(milestoneId).delete();
}

export async function getPodMilestones(podId: string): Promise<Milestone[]> {
  // Find all builders in this pod, then collect their milestones
  const buildersSnap = await adminDb
    .collection("builders")
    .where("podId", "==", podId)
    .get();

  if (buildersSnap.empty) {
    return [];
  }

  const results = await Promise.all(
    buildersSnap.docs.map(async (builderDoc) => {
      const snap = await milestonesRef(builderDoc.id)
        .where("podId", "==", podId)
        .orderBy("createdAt", "desc")
        .get();
      return snap.docs.map((d) => toMilestone(d, builderDoc.id));
    }),
  );

  return results
    .flat()
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

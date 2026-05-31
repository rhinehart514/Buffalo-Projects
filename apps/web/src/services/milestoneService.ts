// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BUFFALO PROJECTS — MILESTONE SERVICE
// CRUD for builders/{uid}/milestones subcollection
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import type { firestore } from "firebase-admin";
import { FieldValue } from "firebase-admin/firestore";

import { getBuilder } from "@/services/domainService";
import { adminDb } from "@/services/firebaseAdmin";
import { notifyFollowersOfShip } from "@/services/followService";
import type { Milestone } from "@/types/domain";
import { logger } from "@/utils/logger";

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
  const toDate = (field: unknown): Date | undefined =>
    (field as { toDate?: () => Date } | undefined)?.toDate?.();
  return {
    id: doc.id,
    builderId,
    ...raw,
    createdAt: toDate(raw["createdAt"]) ?? new Date(),
    // publishedAt is a Firestore Timestamp on disk. Convert it so the
    // returned object honors its `publishedAt?: Date` type — otherwise it
    // leaks as a raw Timestamp and any consumer that reads it through plain
    // JSON (the hub work log via /api/builder/milestones) gets an
    // unparseable value. Public paths happen to survive via their own
    // Timestamp-aware serializers; this makes the service honest for all.
    publishedAt: toDate(raw["publishedAt"]),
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
  // Best-effort fan-out when published on create.
  if (!asDraft) {
    void fanOutShipToFollowers(builderId, { shipped: data.shipped });
  }
  return {
    id: ref.id,
    builderId,
    shipped: data.shipped,
    learned: data.learned,
    next: data.next,
    projectId: data.projectId,
    evidenceLinks: data.evidenceLinks,
    photoUrls: resolvedPhotoUrls,
    source: resolvedSource,
    sourceRef,
    agentDrafted: agentDrafted ?? false,
    publishedAt: asDraft ? undefined : now,
    comments: [],
    createdAt: now,
  };
}

/**
 * Idempotent milestone creation. Writes at a deterministic doc id so
 * a re-delivered webhook (same builder/source/sourceRef) is a safe noop.
 * Returns `{ created: false }` if the milestone already exists.
 *
 * Use for webhook-driven milestones (e.g. a tagged GitHub commit) where
 * we want the work record to update as a side effect of the push.
 */
export async function createMilestoneIdempotent(
  builderId: string,
  id: string,
  data: {
    shipped: string;
    learned: string;
    next: string;
    projectId?: string;
    evidenceLinks?: string[];
    source: MilestoneSource;
    sourceRef: string;
    agentDrafted?: boolean;
    /** If true, publishedAt is left null so /b/[handle] won't render it. */
    asDraft?: boolean;
  },
): Promise<{ id: string; created: boolean }> {
  const { agentDrafted, asDraft, projectId, evidenceLinks, ...rest } = data;
  const nowTimestamp = FieldValue.serverTimestamp();

  const payload: Record<string, unknown> = {
    builderId,
    ...rest,
    comments: [],
    agentDrafted: agentDrafted ?? false,
    createdAt: nowTimestamp,
  };
  if (projectId !== undefined) {
    payload["projectId"] = projectId;
  }
  if (evidenceLinks !== undefined) {
    payload["evidenceLinks"] = evidenceLinks;
  }
  if (!asDraft) {
    payload["publishedAt"] = nowTimestamp;
  }

  try {
    await milestonesRef(builderId).doc(id).create(payload);
    // Best-effort fan-out when published on create.
    if (!asDraft) {
      void fanOutShipToFollowers(builderId, { shipped: data.shipped });
    }
    return { id, created: true };
  } catch (err) {
    const code = (err as { code?: number | string }).code;
    if (code === 6 || code === "already-exists") {
      return { id, created: false };
    }
    throw err;
  }
}

/**
 * Flip an agent-drafted milestone from draft to published.
 * Safe to call on already-published milestones (no-op beyond timestamp refresh).
 * Fires a best-effort fan-out to followers when this is the first publish.
 */
export async function publishMilestone(
  builderId: string,
  milestoneId: string,
): Promise<void> {
  const docRef = milestonesRef(builderId).doc(milestoneId);
  const before = await docRef.get();
  const wasPublished = Boolean(before.data()?.["publishedAt"]);
  await docRef.update({
    publishedAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
  if (!wasPublished) {
    await fanOutShipToFollowers(builderId, before.data() ?? {});
  }
}

/**
 * Fire-and-forget fan-out helper. Resolves the builder, then calls
 * notifyFollowersOfShip. Errors are logged, never thrown.
 */
async function fanOutShipToFollowers(
  builderId: string,
  milestoneData: Record<string, unknown>,
): Promise<void> {
  try {
    const rawShipped = milestoneData["shipped"];
    const shipped = typeof rawShipped === "string" ? rawShipped.trim() : "";
    if (!shipped) {
      return;
    }
    const builder = await getBuilder(builderId);
    if (!builder || !builder.handle) {
      return;
    }
    await notifyFollowersOfShip({
      builderUid: builderId,
      builderName: builder.name || builder.handle,
      builderHandle: builder.handle,
      shipped,
    });
  } catch (err) {
    logger.warn("milestoneService.fanOutShipToFollowers failed", {
      builderId,
      err: String(err),
    });
  }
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

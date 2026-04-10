// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BUFFALO PROJECTS — MILESTONE SERVICE
// CRUD for builders/{uid}/milestones subcollection
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import type { firestore } from "firebase-admin";
import { FieldValue } from "firebase-admin/firestore";

import { adminDb } from "@/services/firebaseAdmin";
import type { Milestone, Week } from "@/types/accelerator";

// ── Helpers ─────────────────────────────────────────────────────────

function milestonesRef(builderId: string) {
  return adminDb
    .collection("builders")
    .doc(builderId)
    .collection("milestones");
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
    photos?: string[];
    cohortId?: string;
    podId?: string;
    week?: Week;
  },
): Promise<Milestone> {
  const ref = await milestonesRef(builderId).add({
    builderId,
    ...data,
    comments: [],
    createdAt: FieldValue.serverTimestamp(),
  });

  return {
    id: ref.id,
    builderId,
    shipped: data.shipped,
    learned: data.learned,
    next: data.next,
    projectId: data.projectId,
    evidenceLinks: data.evidenceLinks,
    cohortId: data.cohortId,
    podId: data.podId,
    week: data.week,
    comments: [],
    createdAt: new Date(),
  };
}

export async function getMilestones(
  builderId: string,
): Promise<Milestone[]> {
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
    photos?: string[];
  },
): Promise<void> {
  await milestonesRef(builderId).doc(milestoneId).update({
    ...data,
    updatedAt: FieldValue.serverTimestamp(),
  });
}

export async function deleteMilestone(
  builderId: string,
  milestoneId: string,
): Promise<void> {
  await milestonesRef(builderId).doc(milestoneId).delete();
}

export async function getPodMilestones(
  podId: string,
): Promise<Milestone[]> {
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

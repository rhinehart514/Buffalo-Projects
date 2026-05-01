// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BUFFALO PROJECTS — COHORT SERVICE
// Firestore CRUD for cohorts collection
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { FieldValue, type DocumentSnapshot } from "firebase-admin/firestore";

import { adminDb } from "@/services/firebaseAdmin";
import type { Cohort, CohortStatus, Track } from "@/types/accelerator";

// ── Helpers ─────────────────────────────────────────────────────────

function cohortsRef() {
  return adminDb.collection("cohorts");
}

function toCohort(doc: DocumentSnapshot): Cohort {
  const data = (doc.data() ?? {}) as Record<string, unknown>;
  return {
    id: doc.id,
    chapterId: (data["chapterId"] as string) ?? "",
    name: (data["name"] as string) ?? "",
    slug: (data["slug"] as string) ?? "",
    status: (data["status"] as CohortStatus) ?? "upcoming",
    startDate:
      (data["startDate"] as { toDate?: () => Date } | undefined)?.toDate?.() ??
      new Date(),
    endDate:
      (data["endDate"] as { toDate?: () => Date } | undefined)?.toDate?.() ??
      new Date(),
    weeks: (data["weeks"] as number) ?? 5,
    tracks: (data["tracks"] as Track[]) ?? ["builder"],
    builderIds: (data["builderIds"] as string[]) ?? [],
    podSize: (data["podSize"] as number) ?? 4,
    description: data["description"] as string | undefined,
    createdBy: (data["createdBy"] as string) ?? "",
    createdAt:
      (data["createdAt"] as { toDate?: () => Date } | undefined)?.toDate?.() ??
      new Date(),
    publishedAt: (
      data["publishedAt"] as { toDate?: () => Date } | undefined
    )?.toDate?.(),
    closedAt: (
      data["closedAt"] as { toDate?: () => Date } | undefined
    )?.toDate?.(),
  };
}

// ── CRUD ────────────────────────────────────────────────────────────

export async function getCohort(id: string): Promise<Cohort | null> {
  const snap = await cohortsRef().doc(id).get();
  if (!snap.exists) {
    return null;
  }
  return toCohort(snap);
}

export async function getCohortBySlug(
  chapterId: string,
  slug: string,
): Promise<Cohort | null> {
  const snap = await cohortsRef()
    .where("chapterId", "==", chapterId)
    .where("slug", "==", slug)
    .limit(1)
    .get();
  if (snap.empty) {
    return null;
  }
  return toCohort(snap.docs[0]!);
}

export async function listCohorts(chapterId?: string): Promise<Cohort[]> {
  let query = cohortsRef().orderBy("startDate", "desc");
  if (chapterId) {
    query = cohortsRef()
      .where("chapterId", "==", chapterId)
      .orderBy("startDate", "desc");
  }
  const snap = await query.get();
  return snap.docs.map((d) => toCohort(d));
}

export async function listActiveCohorts(chapterId?: string): Promise<Cohort[]> {
  let query = cohortsRef().where("status", "==", "active");
  if (chapterId) {
    query = query.where("chapterId", "==", chapterId);
  }
  const snap = await query.get();
  return snap.docs.map((d) => toCohort(d));
}

export async function createCohort(data: {
  chapterId: string;
  name: string;
  slug: string;
  startDate: Date;
  endDate: Date;
  weeks?: number;
  tracks?: Track[];
  podSize?: number;
  description?: string;
  createdBy: string;
}): Promise<Cohort> {
  const ref = cohortsRef().doc();
  const now = FieldValue.serverTimestamp();

  const cohortData = {
    chapterId: data.chapterId,
    name: data.name,
    slug: data.slug,
    status: "upcoming" as CohortStatus,
    startDate: data.startDate,
    endDate: data.endDate,
    weeks: data.weeks ?? 5,
    tracks: data.tracks ?? ["builder"],
    builderIds: [],
    podSize: Math.min(Math.max(data.podSize ?? 4, 3), 6),
    description: data.description ?? null,
    createdBy: data.createdBy,
    createdAt: now,
  };

  await ref.set(cohortData);

  return {
    id: ref.id,
    chapterId: data.chapterId,
    name: data.name,
    slug: data.slug,
    status: "upcoming",
    startDate: data.startDate,
    endDate: data.endDate,
    weeks: data.weeks ?? 5,
    tracks: (data.tracks ?? ["builder"]),
    builderIds: [],
    podSize: Math.min(Math.max(data.podSize ?? 4, 3), 6),
    description: data.description,
    createdBy: data.createdBy,
    createdAt: new Date(),
  };
}

export async function updateCohort(
  id: string,
  data: Partial<
    Omit<Cohort, "id" | "chapterId" | "createdAt" | "createdBy">
  >,
): Promise<void> {
  const updates: Record<string, unknown> = { ...data };
  updates["updatedAt"] = FieldValue.serverTimestamp();
  await cohortsRef().doc(id).update(updates);
}

export async function deleteCohort(id: string): Promise<void> {
  await cohortsRef().doc(id).delete();
}

// ── Builder Management ──────────────────────────────────────────────

export async function addBuilderToCohort(
  cohortId: string,
  builderId: string,
): Promise<void> {
  await cohortsRef()
    .doc(cohortId)
    .update({
      builderIds: FieldValue.arrayUnion(builderId),
    });
}

export async function removeBuilderFromCohort(
  cohortId: string,
  builderId: string,
): Promise<void> {
  await cohortsRef()
    .doc(cohortId)
    .update({
      builderIds: FieldValue.arrayRemove(builderId),
    });
}

// ── Status Transitions ──────────────────────────────────────────────

export async function publishCohort(id: string): Promise<void> {
  await cohortsRef().doc(id).update({
    status: "active",
    publishedAt: FieldValue.serverTimestamp(),
  });
}

export async function closeCohort(id: string): Promise<void> {
  await cohortsRef().doc(id).update({
    status: "completed",
    closedAt: FieldValue.serverTimestamp(),
  });
}

// ── Validation Helpers ──────────────────────────────────────────────

export async function cohortBelongsToChapter(
  cohortId: string,
  chapterId: string,
): Promise<boolean> {
  const cohort = await getCohort(cohortId);
  return cohort?.chapterId === chapterId;
}

export async function slugExistsInChapter(
  chapterId: string,
  slug: string,
  excludeCohortId?: string,
): Promise<boolean> {
  const snap = await cohortsRef()
    .where("chapterId", "==", chapterId)
    .where("slug", "==", slug)
    .limit(1)
    .get();
  if (snap.empty) {
    return false;
  }
  if (excludeCohortId && snap.docs[0]?.id === excludeCohortId) {
    return false;
  }
  return true;
}

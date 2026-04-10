import type { firestore } from "firebase-admin";
import { FieldValue } from "firebase-admin/firestore";

import { adminDb } from "@/services/firebaseAdmin";
import type {
  Cohort,
  CohortStatus,
  Session,
  Resource,
} from "@/types/accelerator";

// ── Cohorts ────────────────────────────────────────────────────────

export async function createCohort(
  data: Omit<Cohort, "id" | "createdAt">,
): Promise<Cohort> {
  const ref = await adminDb.collection("cohorts").add({
    ...data,
    startDate: data.startDate,
    endDate: data.endDate,
    createdAt: FieldValue.serverTimestamp(),
  });
  return { id: ref.id, ...data, createdAt: new Date() };
}

export async function getCohort(id: string): Promise<Cohort | null> {
  const snap = await adminDb.collection("cohorts").doc(id).get();
  if (!snap.exists) {
    return null;
  }
  return { id: snap.id, ...snap.data() } as Cohort;
}

export async function getCohortBySlug(slug: string): Promise<Cohort | null> {
  const snap = await adminDb
    .collection("cohorts")
    .where("slug", "==", slug)
    .limit(1)
    .get();
  if (snap.empty) {
    return null;
  }
  const doc = snap.docs[0]!;
  return { id: doc.id, ...doc.data() } as Cohort;
}

export async function listCohorts(status?: CohortStatus): Promise<Cohort[]> {
  const ref = adminDb.collection("cohorts");
  const q = status
    ? ref.where("status", "==", status)
    : ref.orderBy("createdAt", "desc");
  const snap = await q.get();
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Cohort);
}

export async function updateCohort(
  id: string,
  data: Partial<Omit<Cohort, "id" | "createdAt">>,
): Promise<void> {
  await adminDb.collection("cohorts").doc(id).update(data);
}

export async function getActiveCohort(): Promise<Cohort | null> {
  const snap = await adminDb
    .collection("cohorts")
    .where("status", "==", "active")
    .limit(1)
    .get();
  if (snap.empty) {
    return null;
  }
  const doc = snap.docs[0]!;
  return { id: doc.id, ...doc.data() } as Cohort;
}

export async function getUpcomingCohorts(): Promise<Cohort[]> {
  return listCohorts("upcoming");
}

export async function deleteCohort(id: string): Promise<void> {
  // Delete sessions subcollection first
  const sessions = await adminDb
    .collection("cohorts")
    .doc(id)
    .collection("sessions")
    .get();
  const batch = adminDb.batch();
  for (const doc of sessions.docs) {
    batch.delete(doc.ref);
  }
  batch.delete(adminDb.collection("cohorts").doc(id));
  await batch.commit();
}

// ── Sessions ───────────────────────────────────────────────────────

export async function createSession(
  cohortId: string,
  data: Omit<Session, "id" | "cohortId" | "createdAt">,
): Promise<Session> {
  const ref = await adminDb
    .collection("cohorts")
    .doc(cohortId)
    .collection("sessions")
    .add({
      ...data,
      cohortId,
      createdAt: FieldValue.serverTimestamp(),
    });
  return { id: ref.id, cohortId, ...data, createdAt: new Date() };
}

export async function getSessions(cohortId: string): Promise<Session[]> {
  const snap = await adminDb
    .collection("cohorts")
    .doc(cohortId)
    .collection("sessions")
    .orderBy("scheduledAt", "asc")
    .get();
  return snap.docs.map((d) => ({ id: d.id, cohortId, ...d.data() }) as Session);
}

export async function getSessionsByWeek(
  cohortId: string,
  week: number,
): Promise<Session[]> {
  const snap = await adminDb
    .collection("cohorts")
    .doc(cohortId)
    .collection("sessions")
    .where("week", "==", week)
    .orderBy("scheduledAt", "asc")
    .get();
  return snap.docs.map((d) => ({ id: d.id, cohortId, ...d.data() }) as Session);
}

export async function updateSession(
  cohortId: string,
  sessionId: string,
  data: Partial<Omit<Session, "id" | "cohortId" | "createdAt">>,
): Promise<void> {
  await adminDb
    .collection("cohorts")
    .doc(cohortId)
    .collection("sessions")
    .doc(sessionId)
    .update(data);
}

// ── Resources ──────────────────────────────────────────────────────

export async function createResource(
  data: Omit<Resource, "id" | "createdAt">,
): Promise<Resource> {
  const ref = await adminDb.collection("resources").add({
    ...data,
    createdAt: FieldValue.serverTimestamp(),
  });
  return { id: ref.id, ...data, createdAt: new Date() };
}

export async function listResources(options?: {
  publicOnly?: boolean;
  cohortWeek?: number;
  tags?: string[];
}): Promise<Resource[]> {
  let q: firestore.Query = adminDb.collection("resources");

  if (options?.publicOnly) {
    q = q.where("public", "==", true);
  }
  if (options?.cohortWeek !== undefined) {
    q = q.where("cohortWeek", "==", options.cohortWeek);
  }

  const snap = await q.get();
  let docs = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Resource);

  // Filter by tags in-memory (Firestore array-contains only supports one value)
  if (options?.tags?.length) {
    docs = docs.filter((r) =>
      options.tags!.some((tag) => r.tags.includes(tag)),
    );
  }

  return docs;
}

import { FieldValue, type Timestamp } from "firebase-admin/firestore";

import { adminDb } from "@/services/firebaseAdmin";
import type {
  Cohort,
  CohortCadence,
  CohortSession,
  CohortSessionStatus,
  CohortStatus,
  Speaker,
} from "@/types/domain";

/**
 * Cohort service — server-side CRUD for cohorts and their sessions. All writes
 * here run through the admin SDK (operator console + matcher); Firestore rules
 * deny client writes to cohorts. Flat model: one cohort is one matched group.
 */

const COHORTS = "cohorts";

function toDate(value: Timestamp | null | undefined): Date {
  return value && typeof value.toDate === "function"
    ? value.toDate()
    : new Date();
}

interface CohortDoc {
  name: string;
  status: CohortStatus;
  cadence: CohortCadence;
  theme?: string;
  targetSize?: number;
  startsAt?: Timestamp;
  createdAt?: Timestamp;
  createdBy: string;
}

function mapCohort(id: string, d: CohortDoc): Cohort {
  return {
    id,
    name: d.name,
    status: d.status,
    cadence: d.cadence,
    ...(d.theme ? { theme: d.theme } : {}),
    ...(typeof d.targetSize === "number" ? { targetSize: d.targetSize } : {}),
    ...(d.startsAt ? { startsAt: toDate(d.startsAt) } : {}),
    createdAt: toDate(d.createdAt),
    createdBy: d.createdBy,
  };
}

export interface CreateCohortInput {
  name: string;
  cadence?: CohortCadence;
  theme?: string;
  targetSize?: number;
  startsAt?: Date;
  createdBy: string;
}

export async function createCohort(input: CreateCohortInput): Promise<string> {
  const ref = adminDb.collection(COHORTS).doc();
  await ref.set({
    name: input.name.trim(),
    status: "forming",
    cadence: input.cadence ?? "weekly",
    ...(input.theme?.trim() ? { theme: input.theme.trim() } : {}),
    targetSize: input.targetSize ?? 6,
    ...(input.startsAt ? { startsAt: input.startsAt } : {}),
    createdBy: input.createdBy,
    createdAt: FieldValue.serverTimestamp(),
  });
  return ref.id;
}

export async function getCohort(id: string): Promise<Cohort | null> {
  const snap = await adminDb.collection(COHORTS).doc(id).get();
  return snap.exists ? mapCohort(snap.id, snap.data() as CohortDoc) : null;
}

export async function listCohorts(): Promise<Cohort[]> {
  const snap = await adminDb
    .collection(COHORTS)
    .orderBy("createdAt", "desc")
    .get();
  return snap.docs.map((d) => mapCohort(d.id, d.data() as CohortDoc));
}

export async function setCohortStatus(
  id: string,
  status: CohortStatus,
): Promise<void> {
  await adminDb.collection(COHORTS).doc(id).update({ status });
}

// ── Sessions ────────────────────────────────────────────────────────

interface SessionDoc {
  cohortId: string;
  index: number;
  scheduledAt?: Timestamp;
  speaker?: Speaker;
  focus?: string;
  status: CohortSessionStatus;
}

export interface AddSessionInput {
  index: number;
  scheduledAt: Date;
  focus?: string;
  speaker?: Speaker;
}

export async function addSession(
  cohortId: string,
  input: AddSessionInput,
): Promise<string> {
  const ref = adminDb
    .collection(COHORTS)
    .doc(cohortId)
    .collection("sessions")
    .doc();
  await ref.set({
    cohortId,
    index: input.index,
    scheduledAt: input.scheduledAt,
    ...(input.focus?.trim() ? { focus: input.focus.trim() } : {}),
    ...(input.speaker ? { speaker: input.speaker } : {}),
    status: "scheduled",
  });
  return ref.id;
}

export async function getCohortSessions(
  cohortId: string,
): Promise<CohortSession[]> {
  const snap = await adminDb
    .collection(COHORTS)
    .doc(cohortId)
    .collection("sessions")
    .orderBy("index", "asc")
    .get();
  return snap.docs.map((d) => {
    const x = d.data() as SessionDoc;
    return {
      id: d.id,
      cohortId,
      index: x.index,
      scheduledAt: toDate(x.scheduledAt),
      ...(x.speaker ? { speaker: x.speaker } : {}),
      ...(x.focus ? { focus: x.focus } : {}),
      status: x.status,
    };
  });
}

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
    : new Date(0);
}

interface CohortDoc {
  name: string;
  status: CohortStatus;
  cadence: CohortCadence;
  theme?: string;
  targetSize?: number;
  startsAt?: Timestamp;
  completedAt?: Timestamp;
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
  const targetSize = input.targetSize ?? 6;
  if (!Number.isInteger(targetSize) || targetSize < 4 || targetSize > 6) {
    throw new Error("A cohort target must be between 4 and 6 builders.");
  }
  const ref = adminDb.collection(COHORTS).doc();
  await ref.set({
    name: input.name.trim(),
    status: "forming",
    cadence: input.cadence ?? "weekly",
    ...(input.theme?.trim() ? { theme: input.theme.trim() } : {}),
    targetSize,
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
  await adminDb.runTransaction(async (tx) => {
    const cohortRef = adminDb.collection(COHORTS).doc(id);
    const cohortSnap = await tx.get(cohortRef);
    if (!cohortSnap.exists) {
      throw new Error("Cohort not found.");
    }
    const current = cohortSnap.data()?.["status"] as CohortStatus;
    const allowed: Record<CohortStatus, CohortStatus[]> = {
      forming: ["active"],
      active: ["completed"],
      completed: [],
    };
    if (!allowed[current]?.includes(status)) {
      throw new Error(`Cannot move a ${current} cohort to ${status}.`);
    }
    const members = await tx.get(
      adminDb.collection("memberships").where("cohortId", "==", id),
    );
    if (status === "active" && (members.size < 4 || members.size > 6)) {
      throw new Error("A cohort must have 4 to 6 members before it starts.");
    }
    tx.update(cohortRef, {
      status,
      ...(status === "active"
        ? { startsAt: FieldValue.serverTimestamp() }
        : {}),
      ...(status === "completed"
        ? { completedAt: FieldValue.serverTimestamp() }
        : {}),
    });
    for (const member of members.docs) {
      tx.update(member.ref, {
        status,
        ...(status === "active"
          ? { activatedAt: FieldValue.serverTimestamp() }
          : { completedAt: FieldValue.serverTimestamp() }),
      });
    }
  });
}

// ── Sessions ────────────────────────────────────────────────────────

interface SessionDoc {
  cohortId: string;
  index: number;
  scheduledAt?: Timestamp;
  meetingUrl?: string;
  speaker?: Speaker;
  focus?: string;
  status: CohortSessionStatus;
}

export interface AddSessionInput {
  index: number;
  scheduledAt: Date;
  meetingUrl?: string;
  focus?: string;
  speaker?: Speaker;
}

export async function addSession(
  cohortId: string,
  input: AddSessionInput,
): Promise<string> {
  if (!Number.isInteger(input.index) || input.index < 1) {
    throw new Error("Session index must be a positive integer.");
  }
  const ref = adminDb
    .collection(COHORTS)
    .doc(cohortId)
    .collection("sessions")
    .doc(`session-${input.index}`);
  await adminDb.runTransaction(async (tx) => {
    const cohortRef = adminDb.collection(COHORTS).doc(cohortId);
    const [cohortSnap, existing] = await Promise.all([
      tx.get(cohortRef),
      tx.get(ref),
    ]);
    if (!cohortSnap.exists || cohortSnap.data()?.["status"] === "completed") {
      throw new Error("Sessions can only be added to an open cohort.");
    }
    if (existing.exists) {
      throw new Error(`Session ${input.index} already exists.`);
    }
    tx.set(ref, {
      cohortId,
      index: input.index,
      scheduledAt: input.scheduledAt,
      ...(input.meetingUrl?.trim()
        ? { meetingUrl: input.meetingUrl.trim() }
        : {}),
      ...(input.focus?.trim() ? { focus: input.focus.trim() } : {}),
      ...(input.speaker ? { speaker: input.speaker } : {}),
      status: "scheduled",
    });
  });
  return ref.id;
}

export async function setSessionStatus(
  cohortId: string,
  sessionId: string,
  status: Extract<CohortSessionStatus, "done" | "canceled">,
): Promise<void> {
  const ref = adminDb
    .collection(COHORTS)
    .doc(cohortId)
    .collection("sessions")
    .doc(sessionId);
  await adminDb.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists || snap.data()?.["status"] !== "scheduled") {
      throw new Error("Only a scheduled session can be closed.");
    }
    tx.update(ref, { status });
  });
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
      ...(x.meetingUrl ? { meetingUrl: x.meetingUrl } : {}),
      ...(x.speaker ? { speaker: x.speaker } : {}),
      ...(x.focus ? { focus: x.focus } : {}),
      status: x.status,
    };
  });
}

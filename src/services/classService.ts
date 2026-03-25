// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BUFFALO PROJECTS — CLASS SERVICE
// Firestore CRUD for classes and enrollments
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { FieldValue } from "firebase-admin/firestore";
import { nanoid } from "nanoid";

import { adminDb } from "@/services/firebaseAdmin";
import type {
  Class,
  ClassEnrollment,
  RosterEntry,
} from "@/types/institutional";

// ── Classes ──────────────────────────────────────────────────────────

export async function createClass(data: {
  name: string;
  professorId: string;
  semester?: string;
  institution?: string;
}): Promise<Class> {
  const inviteCode = nanoid(10);
  const ref = adminDb.collection("classes").doc();

  await ref.set({
    name: data.name,
    professorId: data.professorId,
    inviteCode,
    semester: data.semester ?? null,
    institution: data.institution ?? null,
    createdAt: FieldValue.serverTimestamp(),
  });

  return {
    id: ref.id,
    name: data.name,
    professorId: data.professorId,
    inviteCode,
    semester: data.semester,
    institution: data.institution,
    createdAt: new Date(),
  };
}

export async function getClass(classId: string): Promise<Class | null> {
  const doc = await adminDb.collection("classes").doc(classId).get();
  if (!doc.exists) {
    return null;
  }
  const data = doc.data() as Record<string, unknown>;
  return {
    id: doc.id,
    name: data["name"] as string,
    professorId: data["professorId"] as string,
    inviteCode: data["inviteCode"] as string,
    semester: data["semester"] as string | undefined,
    institution: data["institution"] as string | undefined,
    createdAt:
      (data["createdAt"] as { toDate?: () => Date } | undefined)?.toDate?.() ??
      new Date(),
  };
}

export async function getClassByInviteCode(
  inviteCode: string,
): Promise<Class | null> {
  const snap = await adminDb
    .collection("classes")
    .where("inviteCode", "==", inviteCode)
    .limit(1)
    .get();
  if (snap.empty) {
    return null;
  }
  const doc = snap.docs[0]!;
  const data = doc.data() as Record<string, unknown>;
  return {
    id: doc.id,
    name: data["name"] as string,
    professorId: data["professorId"] as string,
    inviteCode: data["inviteCode"] as string,
    semester: data["semester"] as string | undefined,
    institution: data["institution"] as string | undefined,
    createdAt:
      (data["createdAt"] as { toDate?: () => Date } | undefined)?.toDate?.() ??
      new Date(),
  };
}

export async function listProfessorClasses(
  professorId: string,
): Promise<Class[]> {
  const snap = await adminDb
    .collection("classes")
    .where("professorId", "==", professorId)
    .orderBy("createdAt", "desc")
    .get();
  return snap.docs.map((doc) => {
    const data = doc.data() as Record<string, unknown>;
    return {
      id: doc.id,
      name: data["name"] as string,
      professorId: data["professorId"] as string,
      inviteCode: data["inviteCode"] as string,
      semester: data["semester"] as string | undefined,
      institution: data["institution"] as string | undefined,
      createdAt:
        (
          data["createdAt"] as { toDate?: () => Date } | undefined
        )?.toDate?.() ?? new Date(),
    };
  });
}

export async function updateClass(
  classId: string,
  data: Partial<Pick<Class, "name" | "semester" | "institution">>,
): Promise<void> {
  await adminDb.collection("classes").doc(classId).update(data);
}

export async function deleteClass(classId: string): Promise<void> {
  // Delete all enrollments first
  const enrollments = await adminDb
    .collection("classes")
    .doc(classId)
    .collection("enrollments")
    .get();
  const batch = adminDb.batch();
  for (const doc of enrollments.docs) {
    batch.delete(doc.ref);
  }
  batch.delete(adminDb.collection("classes").doc(classId));
  await batch.commit();
}

// ── Enrollments ──────────────────────────────────────────────────────

export async function enrollStudent(
  classId: string,
  builderId: string,
): Promise<ClassEnrollment> {
  // Check for existing enrollment
  const existing = await adminDb
    .collection("classes")
    .doc(classId)
    .collection("enrollments")
    .where("builderId", "==", builderId)
    .limit(1)
    .get();

  if (!existing.empty) {
    const doc = existing.docs[0]!;
    const docData = doc.data() as Record<string, unknown>;
    return {
      id: doc.id,
      classId,
      builderId,
      enrolledAt:
        (
          docData["enrolledAt"] as { toDate?: () => Date } | undefined
        )?.toDate?.() ?? new Date(),
      status: docData["status"] as "active" | "dropped",
    };
  }

  const ref = adminDb
    .collection("classes")
    .doc(classId)
    .collection("enrollments")
    .doc();

  await ref.set({
    builderId,
    enrolledAt: FieldValue.serverTimestamp(),
    status: "active",
  });

  return {
    id: ref.id,
    classId,
    builderId,
    enrolledAt: new Date(),
    status: "active",
  };
}

export async function getClassRoster(classId: string): Promise<RosterEntry[]> {
  const enrollSnap = await adminDb
    .collection("classes")
    .doc(classId)
    .collection("enrollments")
    .where("status", "==", "active")
    .get();

  if (enrollSnap.empty) {
    return [];
  }

  const entries: RosterEntry[] = [];

  for (const enrollDoc of enrollSnap.docs) {
    const enrollData = enrollDoc.data() as Record<string, unknown>;
    const builderId = enrollData["builderId"] as string;

    // Fetch builder data
    const builderDoc = await adminDb
      .collection("builders")
      .doc(builderId)
      .get();
    if (!builderDoc.exists) {
      continue;
    }
    const builder = builderDoc.data() as Record<string, unknown>;

    // Fetch latest milestone
    const milestonesSnap = await adminDb
      .collection("submissions")
      .where("builderId", "==", builderId)
      .orderBy("week", "desc")
      .limit(1)
      .get();

    let latestWeek: number | null = null;
    let latestDate: string | null = null;
    if (!milestonesSnap.empty) {
      const mData = milestonesSnap.docs[0]!.data() as Record<string, unknown>;
      latestWeek = mData["week"] as number;
      const submittedAt = mData["submittedAt"] as
        | { toDate?: () => Date }
        | undefined;
      if (submittedAt?.toDate) {
        latestDate = submittedAt.toDate().toISOString();
      }
    }

    entries.push({
      builderId,
      name: builder["name"] as string,
      handle: builder["handle"] as string,
      projectTitle: (builder["projectTitle"] as string) ?? "",
      latestMilestoneWeek: latestWeek,
      latestMilestoneDate: latestDate,
      enrolledAt:
        (
          enrollData["enrolledAt"] as { toDate?: () => Date } | undefined
        )?.toDate?.() ?? new Date(),
      status: enrollData["status"] as "active" | "dropped",
    });
  }

  return entries;
}

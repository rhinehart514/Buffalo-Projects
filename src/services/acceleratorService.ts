// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BUFFALO PROJECTS — ACCELERATOR SERVICE
// Firebase CRUD for builders, pods, milestones, opportunities
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { FieldValue } from "firebase-admin/firestore";

import { adminDb } from "@/services/firebaseAdmin";
import type {
  Builder,
  Pod,
  WeeklyMilestone,
  Opportunity,
  Application,
  Comment,
  Track,
  BuilderRole,
  Week,
} from "@/types/accelerator";

// ── Builders ────────────────────────────────────────────────────────

export async function getBuilder(uid: string): Promise<Builder | null> {
  const snap = await adminDb.collection("builders").doc(uid).get();
  if (!snap.exists) {
    return null;
  }
  return { uid: snap.id, ...snap.data() } as Builder;
}

export async function getBuilderByHandle(
  handle: string,
): Promise<Builder | null> {
  const snap = await adminDb
    .collection("builders")
    .where("handle", "==", handle)
    .where("profilePublic", "==", true)
    .get();
  if (snap.empty) {
    return null;
  }
  const d = snap.docs[0]!;
  return { uid: d.id, ...d.data() } as Builder;
}

export async function createBuilder(data: {
  uid: string;
  name: string;
  email: string;
  track: Track;
  role?: BuilderRole;
  podId: string;
  tags?: string[];
  projectTitle?: string;
  projectDescription?: string;
}): Promise<Builder> {
  const handle = data.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  const builder: Omit<Builder, "uid"> = {
    name: data.name,
    handle,
    email: data.email,
    track: data.track,
    role: data.role ?? "builder",
    podId: data.podId,
    cohort: "spring-2026",
    currentWeek: 1,
    tags: data.tags ?? [],
    projectTitle: data.projectTitle ?? "",
    projectDescription: data.projectDescription ?? "",
    profilePublic: true,
    createdAt: new Date(),
    lastActiveAt: new Date(),
  };

  await adminDb
    .collection("builders")
    .doc(data.uid)
    .set({
      ...builder,
      createdAt: FieldValue.serverTimestamp(),
      lastActiveAt: FieldValue.serverTimestamp(),
    });

  return { uid: data.uid, ...builder };
}

export async function updateBuilder(
  uid: string,
  data: Partial<Builder>,
): Promise<void> {
  await adminDb
    .collection("builders")
    .doc(uid)
    .update({
      ...data,
      lastActiveAt: FieldValue.serverTimestamp(),
    });
}

export async function listBuilders(cohort = "spring-2026"): Promise<Builder[]> {
  const snap = await adminDb
    .collection("builders")
    .where("cohort", "==", cohort)
    .get();
  return snap.docs.map((d) => ({ uid: d.id, ...d.data() }) as Builder);
}

// ── Pods ────────────────────────────────────────────────────────────

export async function getPod(podId: string): Promise<Pod | null> {
  const snap = await adminDb.collection("pods").doc(podId).get();
  if (!snap.exists) {
    return null;
  }
  return { id: snap.id, ...snap.data() } as Pod;
}

export async function createPod(data: {
  name: string;
  leadId: string;
  memberIds: string[];
}): Promise<Pod> {
  const ref = await adminDb.collection("pods").add({
    ...data,
    cohort: "spring-2026",
    createdAt: FieldValue.serverTimestamp(),
  });
  return { id: ref.id, ...data, cohort: "spring-2026", createdAt: new Date() };
}

export async function addToPod(
  podId: string,
  builderId: string,
): Promise<void> {
  const pod = await getPod(podId);
  if (!pod) {
    throw new Error("Pod not found");
  }
  await adminDb
    .collection("pods")
    .doc(podId)
    .update({
      memberIds: [...pod.memberIds, builderId],
    });
}

export async function listPods(cohort = "spring-2026"): Promise<Pod[]> {
  const snap = await adminDb
    .collection("pods")
    .where("cohort", "==", cohort)
    .get();
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Pod);
}

// ── Weekly Milestones ───────────────────────────────────────────────

export async function submitMilestone(data: {
  builderId: string;
  podId: string;
  week: Week;
  shipped: string;
  learned: string;
  next: string;
  evidenceLinks?: string[];
}): Promise<WeeklyMilestone> {
  const docId = `${data.builderId}_week${data.week}`;
  const milestone: Omit<WeeklyMilestone, "id"> = {
    builderId: data.builderId,
    podId: data.podId,
    week: data.week,
    shipped: data.shipped,
    learned: data.learned,
    next: data.next,
    evidenceLinks: data.evidenceLinks ?? [],
    comments: [],
    submittedAt: new Date(),
  };

  await adminDb
    .collection("submissions")
    .doc(docId)
    .set(
      {
        ...milestone,
        submittedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );

  return { id: docId, ...milestone };
}

export async function getMilestones(
  builderId: string,
): Promise<WeeklyMilestone[]> {
  const snap = await adminDb
    .collection("submissions")
    .where("builderId", "==", builderId)
    .orderBy("week", "asc")
    .get();
  return snap.docs.map(
    (d) => ({ id: d.id, ...d.data() }) as WeeklyMilestone,
  );
}

export async function getPodMilestones(
  podId: string,
  week?: Week,
): Promise<WeeklyMilestone[]> {
  let q = adminDb
    .collection("submissions")
    .where("podId", "==", podId)
    .orderBy("week", "asc");
  if (week !== undefined) {
    q = adminDb
      .collection("submissions")
      .where("podId", "==", podId)
      .where("week", "==", week)
      .orderBy("submittedAt", "desc");
  }
  const snap = await q.get();
  return snap.docs.map(
    (d) => ({ id: d.id, ...d.data() }) as WeeklyMilestone,
  );
}

export async function addComment(
  submissionId: string,
  comment: Comment,
): Promise<void> {
  const snap = await adminDb.collection("submissions").doc(submissionId).get();
  if (!snap.exists) {
    throw new Error("Submission not found");
  }
  const sub = snap.data() as WeeklyMilestone;
  await adminDb
    .collection("submissions")
    .doc(submissionId)
    .update({
      comments: [
        ...(sub.comments ?? []),
        { ...comment, createdAt: FieldValue.serverTimestamp() },
      ],
    });
}

// ── Opportunities ───────────────────────────────────────────────────

export async function listOpportunities(
  active?: boolean,
): Promise<Opportunity[]> {
  let q;
  if (active !== undefined) {
    q = adminDb
      .collection("opportunities")
      .where("active", "==", active)
      .orderBy("createdAt", "desc");
  } else {
    q = adminDb.collection("opportunities").orderBy("createdAt", "desc");
  }
  const snap = await q.get();
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Opportunity);
}

export async function createOpportunity(
  data: Omit<Opportunity, "id" | "createdAt">,
): Promise<Opportunity> {
  const ref = await adminDb.collection("opportunities").add({
    ...data,
    createdAt: FieldValue.serverTimestamp(),
  });
  return { id: ref.id, ...data, createdAt: new Date() };
}

export async function updateOpportunity(
  id: string,
  data: Partial<Omit<Opportunity, "id" | "createdAt">>,
): Promise<void> {
  await adminDb.collection("opportunities").doc(id).update(data);
}

export async function deleteOpportunity(id: string): Promise<void> {
  await adminDb.collection("opportunities").doc(id).delete();
}

export async function getMatchedOpportunities(
  tags: string[],
): Promise<Opportunity[]> {
  if (tags.length === 0) {
    return listOpportunities(true);
  }
  // Firestore array-contains-any supports up to 30 values
  const queryTags = tags.slice(0, 30);
  const snap = await adminDb
    .collection("opportunities")
    .where("active", "==", true)
    .where("tags", "array-contains-any", queryTags)
    .orderBy("createdAt", "desc")
    .get();
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Opportunity);
}

// ── Applications (Admin) ────────────────────────────────────────────

export async function listApplications(
  status?: "pending" | "accepted" | "rejected",
): Promise<Application[]> {
  let q;
  if (status) {
    q = adminDb
      .collection("applications")
      .where("status", "==", status)
      .orderBy("createdAt", "desc");
  } else {
    q = adminDb.collection("applications").orderBy("createdAt", "desc");
  }
  const snap = await q.get();
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Application);
}

export async function updateApplicationStatus(
  id: string,
  status: "accepted" | "rejected",
  reviewedBy: string,
  podId?: string,
): Promise<void> {
  await adminDb
    .collection("applications")
    .doc(id)
    .update({
      status,
      reviewedBy,
      reviewedAt: FieldValue.serverTimestamp(),
      ...(podId ? { podId } : {}),
    });
}

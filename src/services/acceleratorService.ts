// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BUFFALO PROJECTS — ACCELERATOR SERVICE
// Firebase CRUD for builders, pods, milestones, opportunities
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { FieldValue } from "firebase-admin/firestore";

import { adminDb } from "@/services/firebaseAdmin";
import type {
  Builder,
  BuilderMode,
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
  mode?: BuilderMode;
  podId?: string;
  cohort?: string;
  tags?: string[];
  seekingTypes?: string[];
  projectTitle?: string;
  projectDescription?: string;
}): Promise<Builder> {
  const handle = data.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  const mode = data.mode ?? (data.podId ? "cohort" : "solo");

  const builder: Omit<Builder, "uid"> = {
    name: data.name,
    handle,
    email: data.email,
    track: data.track,
    role: data.role ?? "builder",
    mode,
    ...(data.podId ? { podId: data.podId } : {}),
    ...(mode === "cohort" ? { cohort: data.cohort ?? "spring-2026", currentWeek: 1 as Week } : {}),
    tags: data.tags ?? [],
    ...(data.seekingTypes ? { seekingTypes: data.seekingTypes } : {}),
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

export async function listBuilders(cohort?: string): Promise<Builder[]> {
  const ref = adminDb.collection("builders");
  const snap = cohort
    ? await ref.where("cohort", "==", cohort).get()
    : await ref.get();
  return snap.docs.map((d) => ({ uid: d.id, ...d.data() }) as Builder);
}

export async function listPublicBuilders(): Promise<Builder[]> {
  const snap = await adminDb
    .collection("builders")
    .where("profilePublic", "==", true)
    .orderBy("lastActiveAt", "desc")
    .limit(100)
    .get();
  return snap.docs.map((d) => ({ uid: d.id, ...d.data() }) as Builder);
}

export async function listBuildersByPod(podId: string): Promise<Builder[]> {
  const snap = await adminDb
    .collection("builders")
    .where("podId", "==", podId)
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
  await adminDb
    .collection("pods")
    .doc(podId)
    .update({
      memberIds: FieldValue.arrayUnion(builderId),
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

export async function getMilestones(
  builderId: string,
): Promise<WeeklyMilestone[]> {
  const snap = await adminDb
    .collection("submissions")
    .where("builderId", "==", builderId)
    .orderBy("week", "asc")
    .get();
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as WeeklyMilestone);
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
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as WeeklyMilestone);
}

export async function addComment(
  submissionId: string,
  comment: Comment,
): Promise<void> {
  await adminDb
    .collection("submissions")
    .doc(submissionId)
    .update({
      comments: FieldValue.arrayUnion({
        ...comment,
        createdAt: new Date().toISOString(),
      }),
    });
}

/**
 * Submit a milestone and advance the builder's week atomically.
 * Wraps the transaction logic used by the milestones API route.
 */
export async function submitMilestone(
  builderId: string,
  data: {
    week: Week;
    shipped: string;
    learned: string;
    next: string;
    evidenceLinks?: string[];
    podId?: string;
  },
): Promise<{ milestone: WeeklyMilestone; nextWeek: Week; completed: boolean }> {
  const docId = `${builderId}_week${data.week}`;
  const builderRef = adminDb.collection("builders").doc(builderId);
  const milestoneRef = adminDb.collection("submissions").doc(docId);

  let nextWeek: Week = data.week;
  let completed = false;

  await adminDb.runTransaction(async (tx) => {
    const snap = await tx.get(builderRef);
    const builder = snap.data() as { currentWeek?: Week; mode?: string } | undefined;
    if (!builder) {
      throw new Error("Builder not found");
    }

    if (builder.mode === "cohort" && builder.currentWeek !== data.week) {
      throw new Error("Week mismatch");
    }

    tx.set(milestoneRef, {
      builderId,
      ...(data.podId ? { podId: data.podId } : {}),
      week: data.week,
      shipped: data.shipped,
      learned: data.learned,
      next: data.next,
      evidenceLinks: data.evidenceLinks ?? [],
      comments: [],
      submittedAt: new Date(),
    }, { merge: true });

    nextWeek = advanceWeek(data.week);
    completed = data.week === 5;

    if (builder.currentWeek && builder.currentWeek < 5) {
      tx.update(builderRef, { currentWeek: nextWeek, lastActiveAt: new Date() });
    } else if (completed) {
      tx.update(builderRef, { status: "completed", lastActiveAt: new Date() });
    } else {
      tx.update(builderRef, { lastActiveAt: new Date() });
    }
  });

  return {
    milestone: {
      id: docId,
      builderId,
      podId: data.podId ?? "",
      week: data.week,
      shipped: data.shipped,
      learned: data.learned,
      next: data.next,
      evidenceLinks: data.evidenceLinks ?? [],
      comments: [],
      submittedAt: new Date(),
    } satisfies WeeklyMilestone,
    nextWeek,
    completed,
  };
}

/**
 * Advance to the next week, capping at week 5.
 */
export function advanceWeek(currentWeek: Week): Week {
  return currentWeek < 5 ? ((currentWeek + 1) as Week) : currentWeek;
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
    .limit(20)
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

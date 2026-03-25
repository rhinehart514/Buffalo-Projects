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
  Vouch,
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
    ...(mode === "cohort"
      ? { cohort: data.cohort ?? "spring-2026", currentWeek: 1 as Week }
      : { currentWeek: 1 as Week }),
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

// ── Workspaces (server-side read for proof page sync) ───────────────

export interface WorkspaceData {
  bmcData?: Record<string, { items: string[] }>;
  projectName?: string;
  description?: string;
  versions?: unknown[];
  pivots?: unknown[];
  stage?: string;
}

export async function getWorkspaceByCode(
  code: string,
): Promise<WorkspaceData | null> {
  const snap = await adminDb.collection("workspaces").doc(code).get();
  if (!snap.exists) {
    return null;
  }
  const data = snap.data() as Record<string, unknown>;
  return {
    bmcData: data["bmcData"] as WorkspaceData["bmcData"],
    projectName: data["projectName"] as string | undefined,
    description: data["description"] as string | undefined,
    versions: data["versions"] as unknown[] | undefined,
    pivots: data["pivots"] as unknown[] | undefined,
    stage: data["stage"] as string | undefined,
  };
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

// ── Opportunities ───────────────────────────────────────────────────

export async function listOpportunities(
  active?: boolean,
): Promise<Opportunity[]> {
  const ref = adminDb.collection("opportunities");
  const q =
    active !== undefined
      ? ref.where("active", "==", active)
      : ref.orderBy("createdAt", "desc");
  const snap = await q.get();
  const docs = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Opportunity);
  if (active !== undefined) {
    docs.sort((a, b) => {
      const aTime =
        a.createdAt instanceof Date
          ? a.createdAt.getTime()
          : Number(a.createdAt ?? 0);
      const bTime =
        b.createdAt instanceof Date
          ? b.createdAt.getTime()
          : Number(b.createdAt ?? 0);
      return bTime - aTime;
    });
  }
  return docs;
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

function getTimestamp(d: unknown): number {
  if (d instanceof Date) {
    return d.getTime();
  }
  if (d && typeof d === "object" && "toDate" in d) {
    return (d as { toDate: () => Date }).toDate().getTime();
  }
  if (typeof d === "string") {
    return new Date(d).getTime() || 0;
  }
  return Number(d ?? 0);
}

function scoreOpportunity(opp: Opportunity, tags: string[]): number {
  let score = 0;
  // Case-insensitive tag matching with partial match support
  for (const oppTag of opp.tags ?? []) {
    const oppTagLower = oppTag.toLowerCase();
    for (const builderTag of tags) {
      const builderTagLower = builderTag.toLowerCase();
      if (oppTagLower === builderTagLower) {
        score += 10; // exact match (case-insensitive)
      } else if (
        oppTagLower.includes(builderTagLower) ||
        builderTagLower.includes(oppTagLower)
      ) {
        score += 5; // partial match (e.g. "AI" matches "AI/ML")
      }
    }
  }
  // +5 for recency (posted within last 7 days)
  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  if (getTimestamp(opp.createdAt) > sevenDaysAgo) {
    score += 5;
  }
  // +3 for having a deadline
  if (opp.deadline) {
    score += 3;
  }
  return score;
}

export async function getMatchedOpportunities(
  tags: string[],
): Promise<Opportunity[]> {
  // Fetch ALL active opportunities — don't exclude by tags
  // Backward compatible: show active opportunities that are either approved or
  // have no status field (pre-moderation records). Exclude pending/rejected.
  const snap = await adminDb
    .collection("opportunities")
    .where("active", "==", true)
    .orderBy("createdAt", "desc")
    .limit(50)
    .get();
  const docs = snap.docs
    .map((d) => ({ id: d.id, ...d.data() }) as Opportunity)
    .filter((o) => !o.status || o.status === "approved");
  if (tags.length === 0) {
    return docs;
  }
  // Score by relevance: matched opps first, then chronological
  docs.sort((a, b) => {
    const scoreA = scoreOpportunity(a, tags);
    const scoreB = scoreOpportunity(b, tags);
    if (scoreB !== scoreA) {
      return scoreB - scoreA;
    }
    return getTimestamp(b.createdAt) - getTimestamp(a.createdAt);
  });
  return docs;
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

// ── Vouches ─────────────────────────────────────────────────────────

export async function createVouch(builderId: string): Promise<Vouch> {
  const token = globalThis.crypto.randomUUID();
  const vouch: Omit<Vouch, "id"> = {
    builderId,
    token,
    authorName: null,
    authorRole: null,
    text: null,
    createdAt: new Date(),
    completedAt: null,
  };

  const ref = await adminDb.collection("vouches").add({
    ...vouch,
    createdAt: FieldValue.serverTimestamp(),
  });

  return { id: ref.id, ...vouch };
}

export async function getVouchByToken(token: string): Promise<Vouch | null> {
  const snap = await adminDb
    .collection("vouches")
    .where("token", "==", token)
    .limit(1)
    .get();
  if (snap.empty) {
    return null;
  }
  const d = snap.docs[0]!;
  return { id: d.id, ...d.data() } as Vouch;
}

export async function completeVouch(
  token: string,
  data: { authorName: string; authorRole: string; text: string },
): Promise<void> {
  const vouch = await getVouchByToken(token);
  if (!vouch) {
    throw new Error("Vouch not found");
  }
  await adminDb.collection("vouches").doc(vouch.id).update({
    authorName: data.authorName,
    authorRole: data.authorRole,
    text: data.text,
    completedAt: FieldValue.serverTimestamp(),
  });
}

export async function getVouchesForBuilder(
  builderId: string,
): Promise<Vouch[]> {
  const snap = await adminDb
    .collection("vouches")
    .where("builderId", "==", builderId)
    .where("completedAt", "!=", null)
    .orderBy("completedAt", "desc")
    .get();
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Vouch);
}

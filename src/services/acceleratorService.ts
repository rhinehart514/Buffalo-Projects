// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BUFFALO PROJECTS — ACCELERATOR SERVICE
// Firebase CRUD for builders, pods, stages, submissions, distribution
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { FieldValue } from "firebase-admin/firestore";

import { adminDb } from "@/services/firebaseAdmin";
import type {
  Builder,
  Pod,
  StageProgress,
  Submission,
  DistributionData,
  DistributionTarget,
  ContentPiece,
  Application,
  Stage,
  Quest,
  Comment,
  Track,
  BuilderRole,
} from "@/types/accelerator";
import { STAGE_ORDER, STAGE_QUESTS } from "@/types/accelerator";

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
    currentStage: data.track === "operator" ? "find-lane" : "problem",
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

  // Initialize stage progress
  await initializeStages(data.uid, builder.currentStage);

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

// ── Stage Progress ──────────────────────────────────────────────────

async function initializeStages(
  builderId: string,
  startStage: Stage,
): Promise<void> {
  const startIdx = STAGE_ORDER.indexOf(startStage);

  for (let i = 0; i < STAGE_ORDER.length; i++) {
    const stage = STAGE_ORDER[i] as Stage;
    const questTemplates = STAGE_QUESTS[stage] ?? [];
    const quests: Quest[] = questTemplates.map(
      (
        qt: Omit<Quest, "completed" | "completedAt" | "artifactUrl" | "notes">,
      ) => ({
        ...qt,
        completed: false,
      }),
    );

    const progress: Omit<StageProgress, "id"> = {
      builderId,
      stage,
      status: i < startIdx ? "complete" : i === startIdx ? "active" : "locked",
      quests,
    };

    const docId = `${builderId}_${stage}`;
    await adminDb
      .collection("stageProgress")
      .doc(docId)
      .set({
        ...progress,
        startedAt: i <= startIdx ? FieldValue.serverTimestamp() : null,
        completedAt: i < startIdx ? FieldValue.serverTimestamp() : null,
      });
  }
}

export async function getStageProgress(
  builderId: string,
  stage: Stage,
): Promise<StageProgress | null> {
  const docId = `${builderId}_${stage}`;
  const snap = await adminDb.collection("stageProgress").doc(docId).get();
  if (!snap.exists) {
    return null;
  }
  return { id: snap.id, ...snap.data() } as StageProgress;
}

export async function getAllStageProgress(
  builderId: string,
): Promise<StageProgress[]> {
  const snap = await adminDb
    .collection("stageProgress")
    .where("builderId", "==", builderId)
    .get();
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as StageProgress);
}

export async function completeQuest(
  builderId: string,
  stage: Stage,
  questId: string,
  data: { artifactUrl?: string; notes?: string },
): Promise<void> {
  const docId = `${builderId}_${stage}`;
  const progress = await getStageProgress(builderId, stage);
  if (!progress) {
    throw new Error("Stage not found");
  }

  const updatedQuests = progress.quests.map((q) =>
    q.id === questId
      ? { ...q, completed: true, completedAt: new Date(), ...data }
      : q,
  );

  await adminDb.collection("stageProgress").doc(docId).update({
    quests: updatedQuests,
  });
}

export async function approveStage(
  builderId: string,
  stage: Stage,
  approvedBy: string,
): Promise<void> {
  const docId = `${builderId}_${stage}`;

  // Complete current stage
  await adminDb.collection("stageProgress").doc(docId).update({
    status: "complete",
    completedAt: FieldValue.serverTimestamp(),
    approvedBy,
  });

  // Unlock next stage
  const currentIdx = STAGE_ORDER.indexOf(stage);
  if (currentIdx < STAGE_ORDER.length - 1) {
    const nextStage = STAGE_ORDER[currentIdx + 1];
    const nextDocId = `${builderId}_${nextStage}`;
    await adminDb.collection("stageProgress").doc(nextDocId).update({
      status: "active",
      startedAt: FieldValue.serverTimestamp(),
    });

    // Update builder's current stage
    await adminDb.collection("builders").doc(builderId).update({
      currentStage: nextStage,
      lastActiveAt: FieldValue.serverTimestamp(),
    });
  }
}

// ── Submissions ─────────────────────────────────────────────────────

export async function createSubmission(data: {
  builderId: string;
  podId: string;
  stage: Stage;
  week: number;
  title: string;
  type: "artifact" | "link" | "note" | "file";
  content: string;
  url?: string;
  fileUrl?: string;
}): Promise<Submission> {
  const ref = await adminDb.collection("submissions").add({
    ...data,
    comments: [],
    createdAt: FieldValue.serverTimestamp(),
  });
  return {
    id: ref.id,
    ...data,
    comments: [],
    createdAt: new Date(),
  };
}

export async function getSubmissionsForPod(
  podId: string,
  week?: number,
): Promise<Submission[]> {
  let q = adminDb
    .collection("submissions")
    .where("podId", "==", podId)
    .orderBy("createdAt", "desc");
  if (week !== undefined) {
    q = adminDb
      .collection("submissions")
      .where("podId", "==", podId)
      .where("week", "==", week)
      .orderBy("createdAt", "desc");
  }
  const snap = await q.get();
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Submission);
}

export async function getSubmissionsForBuilder(
  builderId: string,
): Promise<Submission[]> {
  const snap = await adminDb
    .collection("submissions")
    .where("builderId", "==", builderId)
    .orderBy("createdAt", "desc")
    .get();
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }) as Submission);
}

export async function addComment(
  submissionId: string,
  comment: Comment,
): Promise<void> {
  const snap = await adminDb.collection("submissions").doc(submissionId).get();
  if (!snap.exists) {
    throw new Error("Submission not found");
  }
  const sub = snap.data() as Submission;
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

// ── Distribution ────────────────────────────────────────────────────

export async function getDistribution(
  builderId: string,
): Promise<DistributionData | null> {
  const snap = await adminDb.collection("distribution").doc(builderId).get();
  if (!snap.exists) {
    return null;
  }
  return { builderId, ...snap.data() } as DistributionData;
}

export async function initializeDistribution(
  builderId: string,
): Promise<DistributionData> {
  const data: Omit<DistributionData, "builderId"> = {
    targets: [],
    contentPieces: [],
    metrics: {
      totalTargets: 0,
      sent: 0,
      replied: 0,
      converted: 0,
      contentPublished: 0,
      totalEngagement: 0,
    },
  };
  await adminDb.collection("distribution").doc(builderId).set(data);
  return { builderId, ...data };
}

export async function addDistributionTarget(
  builderId: string,
  target: Omit<DistributionTarget, "id">,
): Promise<void> {
  const dist = await getDistribution(builderId);
  if (!dist) {
    throw new Error("Distribution not initialized");
  }

  const newTarget: DistributionTarget = {
    id: Math.random().toString(36).substring(2) + Date.now().toString(36),
    ...target,
  };

  const targets = [...dist.targets, newTarget];
  const metrics = recalcMetrics(targets, dist.contentPieces);
  await adminDb.collection("distribution").doc(builderId).update({
    targets,
    metrics,
  });
}

export async function updateDistributionTarget(
  builderId: string,
  targetId: string,
  update: Partial<DistributionTarget>,
): Promise<void> {
  const dist = await getDistribution(builderId);
  if (!dist) {
    throw new Error("Distribution not initialized");
  }

  const targets = dist.targets.map((t) =>
    t.id === targetId ? { ...t, ...update } : t,
  );
  const metrics = recalcMetrics(targets, dist.contentPieces);
  await adminDb.collection("distribution").doc(builderId).update({
    targets,
    metrics,
  });
}

export async function addContentPiece(
  builderId: string,
  piece: Omit<ContentPiece, "id">,
): Promise<void> {
  const dist = await getDistribution(builderId);
  if (!dist) {
    throw new Error("Distribution not initialized");
  }

  const newPiece: ContentPiece = {
    id: Math.random().toString(36).substring(2) + Date.now().toString(36),
    ...piece,
  };

  const contentPieces = [...dist.contentPieces, newPiece];
  const metrics = recalcMetrics(dist.targets, contentPieces);
  await adminDb.collection("distribution").doc(builderId).update({
    contentPieces,
    metrics,
  });
}

export async function setDistributionLane(
  builderId: string,
  lane: "virality" | "content" | "outreach",
  strategy: string,
): Promise<void> {
  await adminDb.collection("distribution").doc(builderId).update({
    lane,
    strategy,
  });
}

function recalcMetrics(
  targets: DistributionTarget[],
  content: ContentPiece[],
): DistributionData["metrics"] {
  return {
    totalTargets: targets.length,
    sent: targets.filter((t) => t.sentAt).length,
    replied: targets.filter((t) => t.repliedAt).length,
    converted: targets.filter((t) => t.convertedAt).length,
    contentPublished: content.filter((c) => c.postedAt).length,
    totalEngagement: content.reduce((sum, c) => {
      const e = c.engagement ?? {};
      return (
        sum +
        (e.views ?? 0) +
        (e.likes ?? 0) +
        (e.comments ?? 0) +
        (e.shares ?? 0)
      );
    }, 0),
  };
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

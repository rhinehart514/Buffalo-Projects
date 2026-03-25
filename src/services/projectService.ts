// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BUFFALO PROJECTS — PROJECT SERVICE
// Firestore CRUD for builders/{uid}/projects/{projectId} subcollection
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { FieldValue, type DocumentSnapshot } from "firebase-admin/firestore";
import { nanoid } from "nanoid";

import { adminDb } from "@/services/firebaseAdmin";
import type { Project, ProjectPrivacy } from "@/types/accelerator";

// ── Helpers ──────────────────────────────────────────────────────────

function projectsRef(builderId: string) {
  return adminDb.collection("builders").doc(builderId).collection("projects");
}

function toProject(doc: DocumentSnapshot, builderId: string): Project {
  const data = (doc.data() ?? {}) as Record<string, unknown>;
  return {
    id: doc.id,
    builderId,
    title: (data["title"] as string) ?? "",
    description: (data["description"] as string) ?? "",
    privacy: (data["privacy"] as ProjectPrivacy) ?? "private",
    shareToken: data["shareToken"] as string | undefined,
    workspaceCode: data["workspaceCode"] as string | undefined,
    projectUrl: data["projectUrl"] as string | undefined,
    githubRepoUrl: data["githubRepoUrl"] as string | undefined,
    projectUrlStatus: data["projectUrlStatus"] as
      | "live"
      | "down"
      | "unknown"
      | undefined,
    coverImageUrl: data["coverImageUrl"] as string | undefined,
    metricLabel: data["metricLabel"] as string | undefined,
    metricValue: data["metricValue"] as string | undefined,
    order: (data["order"] as number) ?? 0,
    createdAt:
      (data["createdAt"] as { toDate?: () => Date } | undefined)?.toDate?.() ??
      new Date(),
    lastActiveAt:
      (
        data["lastActiveAt"] as { toDate?: () => Date } | undefined
      )?.toDate?.() ?? new Date(),
  };
}

// ── CRUD ─────────────────────────────────────────────────────────────

export async function getProjects(builderId: string): Promise<Project[]> {
  const snap = await projectsRef(builderId).orderBy("order", "asc").get();
  return snap.docs.map((d) => toProject(d, builderId));
}

export async function getProject(
  builderId: string,
  projectId: string,
): Promise<Project | null> {
  const doc = await projectsRef(builderId).doc(projectId).get();
  if (!doc.exists) {
    return null;
  }
  return toProject(doc, builderId);
}

export async function getProjectByShareToken(
  token: string,
): Promise<Project | null> {
  // Query across all builders' project subcollections using collection group
  const snap = await adminDb
    .collectionGroup("projects")
    .where("shareToken", "==", token)
    .limit(1)
    .get();
  if (snap.empty) {
    return null;
  }
  const doc = snap.docs[0]!;
  // Extract builderId from path: builders/{builderId}/projects/{projectId}
  const builderId = doc.ref.parent.parent?.id ?? "";
  return toProject(doc, builderId);
}

export async function createProject(
  builderId: string,
  data: {
    title: string;
    description?: string;
    privacy?: ProjectPrivacy;
    workspaceCode?: string;
    projectUrl?: string;
    githubRepoUrl?: string;
  },
): Promise<Project> {
  // Get current project count for ordering
  const existing = await projectsRef(builderId).count().get();
  const order = existing.data().count;

  const ref = projectsRef(builderId).doc();
  const now = FieldValue.serverTimestamp();

  await ref.set({
    title: data.title,
    description: data.description ?? "",
    privacy: data.privacy ?? "private",
    workspaceCode: data.workspaceCode ?? null,
    projectUrl: data.projectUrl ?? null,
    githubRepoUrl: data.githubRepoUrl ?? null,
    coverImageUrl: null,
    metricLabel: null,
    metricValue: null,
    order,
    createdAt: now,
    lastActiveAt: now,
  });

  return {
    id: ref.id,
    builderId,
    title: data.title,
    description: data.description ?? "",
    privacy: data.privacy ?? "private",
    workspaceCode: data.workspaceCode,
    projectUrl: data.projectUrl,
    githubRepoUrl: data.githubRepoUrl,
    order,
    createdAt: new Date(),
    lastActiveAt: new Date(),
  };
}

export async function updateProject(
  builderId: string,
  projectId: string,
  data: Partial<Omit<Project, "id" | "builderId" | "createdAt">>,
): Promise<void> {
  const updates: Record<string, unknown> = { ...data };
  updates["lastActiveAt"] = FieldValue.serverTimestamp();

  // Generate share token when switching to link mode
  if (data.privacy === "link" && !data.shareToken) {
    updates["shareToken"] = nanoid(21);
  }
  // Clear share token when going private
  if (data.privacy === "private") {
    updates["shareToken"] = FieldValue.delete();
  }

  await projectsRef(builderId).doc(projectId).update(updates);
}

export async function deleteProject(
  builderId: string,
  projectId: string,
): Promise<void> {
  await projectsRef(builderId).doc(projectId).delete();
}

export function generateShareToken(): string {
  return nanoid(21);
}

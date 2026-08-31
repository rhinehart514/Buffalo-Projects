// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BUFFALO PROJECTS — PROJECT SERVICE
// Firestore CRUD for builders/{uid}/projects/{projectId} subcollection
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { FieldValue } from "firebase-admin/firestore";
import { nanoid } from "nanoid";

import { encryptField, decryptField } from "@/lib/tokenEncryption";
import { projectCollection } from "@/projects/repository";
import type {
  Project,
  ProjectCategory,
  ProjectPrivacy,
  ProjectRole,
  ProjectStage,
} from "@/types/domain";

// ── CRUD ─────────────────────────────────────────────────────────────

export {
  getProject,
  getProjects,
  resolveEditableProject,
  type EditableProjectResolution,
} from "@/projects/repository";

export async function createProject(
  builderId: string,
  data: {
    title: string;
    description?: string;
    privacy?: ProjectPrivacy;
    slug?: string;
    stage?: ProjectStage;
    builderRole?: string;
    category?: ProjectCategory;
    primarySkills?: string[];
    currentAsk?: string;
    proofStatements?: string[];
    skillEvidence?: Project["skillEvidence"];
    projectUrl?: string;
    githubRepoUrl?: string;
    coverImageUrl?: string;
    openRoles?: string[];
    evidenceBindings?: Project["evidenceBindings"];
    /** Calm-register placement from the owner toolbar. */
    curation?: Project["curation"];
    /** Explicit intra-tier rank; falls back to the append order. */
    order?: number;
  },
): Promise<Project> {
  // Get current project count for ordering. A caller may override with an
  // explicit rank within a curation tier.
  const existing = await projectCollection(builderId).count().get();
  const order =
    typeof data.order === "number" && data.order >= 0
      ? data.order
      : existing.data().count;

  const ref = projectCollection(builderId).doc();
  const now = FieldValue.serverTimestamp();
  const privacy = data.privacy ?? "private";
  const shareToken = privacy === "link" ? nanoid(21) : undefined;

  // Encrypt description if privacy is "encrypted"
  const description = data.description ?? "";
  const storedDescription =
    privacy === "encrypted" && description
      ? encryptField(description, builderId)
      : description;

  await ref.set({
    slug: data.slug ?? null,
    title: data.title,
    description: storedDescription,
    privacy,
    stage: data.stage ?? null,
    builderRole: data.builderRole ?? null,
    category: data.category ?? null,
    primarySkills: data.primarySkills ?? [],
    currentAsk: data.currentAsk ?? null,
    proofStatements: data.proofStatements ?? [],
    skillEvidence: data.skillEvidence ?? [],
    ...(shareToken ? { shareToken } : {}),
    projectUrl: data.projectUrl ?? null,
    githubRepoUrl: data.githubRepoUrl ?? null,
    coverImageUrl: data.coverImageUrl ?? null,
    metricLabel: null,
    metricValue: null,
    evidenceBindings: data.evidenceBindings ?? {},
    openRoles: data.openRoles ?? [],
    collaborators: [],
    collaboratorIds: [],
    // Co-ownership starts empty; co-owners are added via co_owner invites.
    // Initialized so the collectionGroup array-contains query is well-defined.
    coOwnerIds: [],
    ownerPageHidden: [],
    ownerPageVisible: [],
    ...(data.curation ? { curation: data.curation } : {}),
    order,
    createdAt: now,
    lastActiveAt: now,
  });

  return {
    id: ref.id,
    builderId,
    slug: data.slug,
    title: data.title,
    description: data.description ?? "",
    privacy: data.privacy ?? "private",
    stage: data.stage,
    builderRole: data.builderRole,
    category: data.category,
    primarySkills: data.primarySkills ?? [],
    currentAsk: data.currentAsk,
    proofStatements: data.proofStatements ?? [],
    skillEvidence: data.skillEvidence ?? [],
    ...(shareToken ? { shareToken } : {}),
    projectUrl: data.projectUrl,
    githubRepoUrl: data.githubRepoUrl,
    coverImageUrl: data.coverImageUrl,
    evidenceBindings: data.evidenceBindings ?? {},
    openRoles: (data.openRoles ?? []) as ProjectRole[],
    collaborators: [],
    ...(data.curation ? { curation: data.curation } : {}),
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
    const current = await projectCollection(builderId).doc(projectId).get();
    const currentData = (current.data() ?? {}) as Record<string, unknown>;
    const existingToken = currentData["shareToken"];
    updates["shareToken"] =
      typeof existingToken === "string" && existingToken
        ? existingToken
        : nanoid(21);
  }
  // A link credential is valid only while the Project is actually link-only.
  // Clear it atomically on every transition away from link mode.
  if (data.privacy && data.privacy !== "link") {
    updates["shareToken"] = FieldValue.delete();
  }

  // Handle encryption: if switching TO encrypted, encrypt the description.
  // If switching FROM encrypted, we need to re-read and decrypt first.
  if (data.privacy === "encrypted" && data.description) {
    updates["description"] = encryptField(data.description, builderId);
  } else if (data.privacy === "encrypted" && !data.description) {
    // Switching to encrypted without providing description — read current and encrypt it
    const current = await projectCollection(builderId).doc(projectId).get();
    const currentData = current.data();
    const currentPrivacy = currentData?.["privacy"] as string | undefined;
    const currentDesc = (currentData?.["description"] as string) ?? "";
    // Only encrypt if not already encrypted
    if (currentDesc && currentPrivacy !== "encrypted") {
      updates["description"] = encryptField(currentDesc, builderId);
    }
  } else if (
    data.privacy &&
    data.privacy !== "encrypted" &&
    !data.description
  ) {
    // Switching FROM encrypted to another mode — decrypt the stored description
    const current = await projectCollection(builderId).doc(projectId).get();
    const currentData = current.data();
    const currentPrivacy = currentData?.["privacy"] as string | undefined;
    const currentDesc = (currentData?.["description"] as string) ?? "";
    if (currentPrivacy === "encrypted" && currentDesc) {
      try {
        updates["description"] = decryptField(currentDesc, builderId);
      } catch (_err) {
        // Can't decrypt — leave as-is
      }
    }
  }

  await projectCollection(builderId).doc(projectId).update(updates);
}

export async function deleteProject(
  builderId: string,
  projectId: string,
): Promise<void> {
  await projectCollection(builderId).doc(projectId).delete();
}

/**
 * Set an owner's OWN co-ownership settings on a shared project: their
 * contribution blurb and whether the project is published on their own
 * /b/[handle]. `storageOwnerId` is the storage-home path (resolve it first);
 * `ownerUid` is the acting owner, who may only edit their own entry. Presence
 * is per-owner, so this never touches another owner's visibility, and it does
 * not bump lastActiveAt (a presence toggle is not shipped work).
 */
export async function setOwnerProjectSettings(
  storageOwnerId: string,
  projectId: string,
  ownerUid: string,
  settings: { contribution?: string; hidden?: boolean },
): Promise<void> {
  const updates: Record<string, unknown> = {};
  if (settings.contribution !== undefined) {
    updates[`ownerContributions.${ownerUid}`] = settings.contribution
      .trim()
      .slice(0, 280);
  }
  if (settings.hidden !== undefined) {
    updates["ownerPageVisible"] = settings.hidden
      ? FieldValue.arrayRemove(ownerUid)
      : FieldValue.arrayUnion(ownerUid);
    // Keep the legacy field synchronized for older readers and old documents.
    updates["ownerPageHidden"] = settings.hidden
      ? FieldValue.arrayUnion(ownerUid)
      : FieldValue.arrayRemove(ownerUid);
  }
  if (Object.keys(updates).length === 0) {
    return;
  }
  await projectCollection(storageOwnerId).doc(projectId).update(updates);
}

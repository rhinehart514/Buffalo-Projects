// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BUFFALO PROJECTS — PROJECT SERVICE
// Firestore CRUD for builders/{uid}/projects/{projectId} subcollection
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { FieldValue, type DocumentSnapshot } from "firebase-admin/firestore";
import { nanoid } from "nanoid";
import { z } from "zod";

import { encryptField, decryptField } from "@/lib/tokenEncryption";
import { recordDiscoveryEvent } from "@/services/discoveryAnalyticsService";
import { adminDb } from "@/services/firebaseAdmin";
import type {
  Project,
  ProjectCategory,
  ProjectPrivacy,
  ProjectRole,
  ProjectStage,
} from "@/types/domain";

// ── Helpers ──────────────────────────────────────────────────────────

const stringArraySchema = z.array(z.string());

function readStringArray(value: unknown): string[] {
  const parsed = stringArraySchema.safeParse(value);
  return parsed.success ? parsed.data : [];
}

function projectsRef(builderId: string) {
  return adminDb.collection("builders").doc(builderId).collection("projects");
}

function toProject(doc: DocumentSnapshot, builderId: string): Project {
  const data = (doc.data() ?? {}) as Record<string, unknown>;
  const privacy = (data["privacy"] as ProjectPrivacy) ?? "private";
  const coOwnerIds = readStringArray(data["coOwnerIds"]);
  const ownerPageVisible = readStringArray(data["ownerPageVisible"]);
  const ownerPageHidden = readStringArray(data["ownerPageHidden"]);

  // Decrypt description if project is encrypted
  let description = (data["description"] as string) ?? "";
  if (privacy === "encrypted" && description) {
    try {
      description = decryptField(description, builderId);
    } catch (_err) {
      // If decryption fails (key rotation, corruption), return placeholder
      description = "[encrypted — unable to decrypt]";
    }
  }

  return {
    id: doc.id,
    builderId,
    slug: data["slug"] as string | undefined,
    title: (data["title"] as string) ?? "",
    description,
    privacy,
    stage: data["stage"] as ProjectStage | undefined,
    builderRole: data["builderRole"] as string | undefined,
    category: data["category"] as ProjectCategory | undefined,
    primarySkills: data["primarySkills"] as string[] | undefined,
    currentAsk: data["currentAsk"] as string | undefined,
    proofStatements: data["proofStatements"] as string[] | undefined,
    skillEvidence: data["skillEvidence"] as
      | Project["skillEvidence"]
      | undefined,
    applicationAssets: data["applicationAssets"] as
      | Project["applicationAssets"]
      | undefined,
    shareToken: data["shareToken"] as string | undefined,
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
    evidenceBindings: data["evidenceBindings"] as
      | Project["evidenceBindings"]
      | undefined,
    pageConfig: data["pageConfig"] as Project["pageConfig"] | undefined,
    collaborators:
      (data["collaborators"] as Project["collaborators"] | undefined) ?? [],
    collaboratorIds:
      (data["collaboratorIds"] as Project["collaboratorIds"] | undefined) ?? [],
    coOwnerIds,
    ownerContributions: data["ownerContributions"] as
      | Project["ownerContributions"]
      | undefined,
    ownerPageHidden: Array.from(
      new Set([
        ...ownerPageHidden,
        ...coOwnerIds.filter((uid) => !ownerPageVisible.includes(uid)),
      ]),
    ),
    ownerPageVisible,
    openRoles: (data["openRoles"] as Project["openRoles"] | undefined) ?? [],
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

export interface EditableProjectResolution {
  project: Project;
  /** The storage-home builder (path owner). All writes MUST target this id. */
  storageOwnerId: string;
  /** True when the editor is the storage-home builder (vs a co-owner). */
  isStorageOwner: boolean;
}

/**
 * Resolve a project for an EDITOR and authorize equal-owner access. Returns
 * the project plus its storage-home builder id (where writes must land), or
 * null when the project doesn't exist OR the editor is neither the storage
 * owner nor a co-owner. This is the single authorization gate for co-owner
 * edits — routes call it instead of `getProject(decoded.uid, …)`, which only
 * ever finds a project for its storage owner.
 */
export async function resolveEditableProject(
  projectId: string,
  editorUid: string,
): Promise<EditableProjectResolution | null> {
  // Fast path: the editor is the storage-home owner.
  const own = await getProject(editorUid, projectId);
  if (own) {
    return { project: own, storageOwnerId: editorUid, isStorageOwner: true };
  }
  // Else: the editor may co-own a project stored under another builder.
  const coOwned = await adminDb
    .collectionGroup("projects")
    .where("coOwnerIds", "array-contains", editorUid)
    .get();
  const match = coOwned.docs.find((d) => d.id === projectId);
  const storageOwnerId = match?.ref.parent.parent?.id;
  if (!match || !storageOwnerId) {
    return null;
  }
  return {
    project: toProject(match, storageOwnerId),
    storageOwnerId,
    isStorageOwner: false,
  };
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
    slug?: string;
    stage?: ProjectStage;
    builderRole?: string;
    category?: ProjectCategory;
    primarySkills?: string[];
    currentAsk?: string;
    proofStatements?: string[];
    skillEvidence?: Project["skillEvidence"];
    applicationAssets?: Project["applicationAssets"];
    projectUrl?: string;
    githubRepoUrl?: string;
    coverImageUrl?: string;
    openRoles?: string[];
    evidenceBindings?: Project["evidenceBindings"];
    /** Calm-register placement from the synthesis session / owner toolbar. */
    curation?: Project["curation"];
    /** Explicit intra-tier rank; falls back to the append order. */
    order?: number;
  },
): Promise<Project> {
  // Get current project count for ordering. A caller may override with an
  // explicit rank (the synthesis session assigns order WITHIN a curation tier).
  const existing = await projectsRef(builderId).count().get();
  const order =
    typeof data.order === "number" && data.order >= 0
      ? data.order
      : existing.data().count;

  const ref = projectsRef(builderId).doc();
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
    applicationAssets: data.applicationAssets ?? {},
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
  await refreshDiscoveryIndex(builderId);

  // Day-One funnel: project created (+ published if it goes straight to public,
  // e.g. an import that creates a public project without a later updateProject).
  await recordDiscoveryEvent("project_created", {
    builderId,
    projectId: ref.id,
    privacy,
    ...(data.category ? { category: data.category } : {}),
  });
  if (privacy === "public") {
    await recordDiscoveryEvent("project_published", {
      builderId,
      projectId: ref.id,
      privacy,
      via: "create",
    });
  }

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
    applicationAssets: data.applicationAssets ?? {},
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
    updates["shareToken"] = nanoid(21);
  }
  // Clear share token when going private or encrypted
  if (data.privacy === "private" || data.privacy === "encrypted") {
    updates["shareToken"] = FieldValue.delete();
  }

  // Handle encryption: if switching TO encrypted, encrypt the description.
  // If switching FROM encrypted, we need to re-read and decrypt first.
  if (data.privacy === "encrypted" && data.description) {
    updates["description"] = encryptField(data.description, builderId);
  } else if (data.privacy === "encrypted" && !data.description) {
    // Switching to encrypted without providing description — read current and encrypt it
    const current = await projectsRef(builderId).doc(projectId).get();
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
    const current = await projectsRef(builderId).doc(projectId).get();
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

  // Detect a real privacy transition into public so project_published fires once
  // on publish, not on every subsequent edit that re-sends privacy:"public".
  let publishedTransition = false;
  if (data.privacy === "public") {
    const snap = await projectsRef(builderId).doc(projectId).get();
    publishedTransition =
      (snap.data()?.["privacy"] as string | undefined) !== "public";
  }

  await projectsRef(builderId).doc(projectId).update(updates);
  await refreshDiscoveryIndex(builderId);

  if (publishedTransition) {
    await recordDiscoveryEvent("project_published", {
      builderId,
      projectId,
      privacy: "public",
      via: "update",
    });
  }
}

export async function deleteProject(
  builderId: string,
  projectId: string,
): Promise<void> {
  await projectsRef(builderId).doc(projectId).delete();
  await refreshDiscoveryIndex(builderId);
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
  await projectsRef(storageOwnerId).doc(projectId).update(updates);
}

async function refreshDiscoveryIndex(builderId: string): Promise<void> {
  const { safeReindexBuilderForDiscovery } =
    await import("@/services/discoverySearchService");
  await safeReindexBuilderForDiscovery(builderId);
}

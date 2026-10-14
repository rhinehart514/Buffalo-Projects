// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BUFFALO PROJECTS — PROJECT SERVICE
// Firestore CRUD for builders/{uid}/projects/{projectId} subcollection
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import crypto from "node:crypto";

import {
  evidenceBindingsSchema,
  projectCreateInputSchema,
  projectEvidenceSchema,
  projectMilestoneSchema,
  projectPrivacySchema,
  projectSchema,
  projectTemplateTypeSchema,
  projectUpdateInputSchema,
  skillEvidenceSchema,
} from "@buffalo/schema";
import {
  FieldValue,
  type DocumentData,
  type Firestore,
  type Transaction,
  type UpdateData,
} from "firebase-admin/firestore";
import { nanoid } from "nanoid";
import { z } from "zod";

import { isBuilderAccountDisabled } from "@/domain/builderStatus";
import { BuilderCapError, MAX_PROJECTS_PER_BUILDER } from "@/lib/builderCaps";
import { encryptField, decryptField } from "@/lib/tokenEncryption";
import {
  ProjectLifecycleConflictError,
  ProjectWriteConflictError,
} from "@/projects/errors";
import {
  getProject as defaultReadProject,
  projectCollection as defaultProjectCollection,
  projectFromSnapshot,
} from "@/projects/repository";
import { adminDb as defaultDatabase } from "@/services/firebaseAdmin";
import type { Project } from "@/types/domain";

// ── CRUD ─────────────────────────────────────────────────────────────

const canonicalProjectCreateInputSchema = projectCreateInputSchema.extend({
  // The HTTP create route sanitizes custom evidence URLs, but Project
  // persistence owns the final invariant for every caller.
  evidenceBindings: evidenceBindingsSchema.optional(),
});

export type CreateProjectInput = z.input<
  typeof canonicalProjectCreateInputSchema
>;

export function validateProjectCreateInput(data: CreateProjectInput) {
  return canonicalProjectCreateInputSchema.parse(data);
}

const boundedSkillEvidenceSchema = skillEvidenceSchema
  .extend({
    skill: z.string().trim().min(1).max(120),
    evidence: z.string().trim().min(1).max(2000),
  })
  .strict();
const boundedProjectEvidenceSchema = projectEvidenceSchema
  .extend({
    id: z.string().trim().min(1).max(200).optional(),
    source: z.string().trim().min(1).max(2048),
    caption: z.string().trim().max(500).optional(),
    milestoneId: z.string().trim().min(1).max(200).optional(),
    createdAt: z.coerce
      .date()
      .refine((value) => Number.isFinite(value.getTime()), "Invalid date")
      .optional(),
  })
  .strict();
const boundedProjectMilestoneSchema = projectMilestoneSchema
  .extend({
    id: z.string().trim().min(1).max(200).optional(),
    title: z.string().trim().min(1).max(500),
    note: z.string().trim().max(2000).optional(),
    date: z.string().trim().min(1).max(64),
  })
  .strict();
const boundedEvidenceBindingsSchema = evidenceBindingsSchema.superRefine(
  (value, context) => {
    if (value.githubRepo && value.githubRepo.length > 200) {
      context.addIssue({
        code: "too_big",
        maximum: 200,
        origin: "string",
        inclusive: true,
        path: ["githubRepo"],
        message: "GitHub repository binding must be at most 200 characters",
      });
    }
    if ((value.customUrls?.length ?? 0) > 50) {
      context.addIssue({
        code: "too_big",
        maximum: 50,
        origin: "array",
        inclusive: true,
        path: ["customUrls"],
        message: "At most 50 custom evidence URLs are allowed",
      });
    }
  },
);
const storedProjectCoOwnerIdsSchema = z.preprocess(
  (value) => (value === null ? undefined : value),
  z.array(z.string()).optional(),
);

/**
 * Aggregate-owned Project content mutation contract. Identity, membership,
 * owner presence, credentials, and server timestamps are intentionally absent:
 * only their dedicated operations may change those fields.
 */
export const projectContentUpdateSchema = projectUpdateInputSchema
  .extend({
    templateType: projectTemplateTypeSchema.optional(),
    skillEvidence: z.array(boundedSkillEvidenceSchema).max(20).optional(),
    evidence: z.array(boundedProjectEvidenceSchema).max(100).optional(),
    milestones: z.array(boundedProjectMilestoneSchema).max(100).optional(),
    evidenceBindings: boundedEvidenceBindingsSchema.optional(),
  })
  .strict();

export type ProjectContentUpdateInput = z.input<
  typeof projectContentUpdateSchema
>;

export {
  getProject,
  getProjectById,
  getProjects,
  resolveEditableProject,
  resolveReadableProject,
  type EditableProjectResolution,
  type ReadableProjectResolution,
} from "@/projects/repository";

export function onboardingDefaultProjectId(builderId: string): string {
  const ownerHash = crypto
    .createHash("sha256")
    .update(builderId)
    .digest("hex")
    .slice(0, 32);
  return `onboarding_${ownerHash}`;
}

export interface ProjectServiceDependencies {
  readonly database: Firestore;
  readonly readProject: typeof defaultReadProject;
}

export function createProjectService(
  dependencies: ProjectServiceDependencies = {
    database: defaultDatabase,
    readProject: defaultReadProject,
  },
) {
  const adminDb = dependencies.database;
  const readProject = dependencies.readProject;
  const projectCollection = (ownerId: string) =>
    defaultProjectCollection(ownerId, adminDb);

  function assertCurrentProjectAuthority(
    currentData: Record<string, unknown>,
    storageOwnerId: string,
    actorUid: string,
  ) {
    const parsedCoOwners = storedProjectCoOwnerIdsSchema.safeParse(
      currentData["coOwnerIds"],
    );
    if (!parsedCoOwners.success) {
      throw new Error(
        `Project ${storageOwnerId} has invalid stored co-owner authority`,
      );
    }
    if (
      actorUid !== storageOwnerId &&
      !(parsedCoOwners.data ?? []).includes(actorUid)
    ) {
      throw new Error("Project not found or caller lacks edit authority");
    }
  }

  async function requireTransactionalBuilderWriteAuthority(
    transaction: Transaction,
    builderIds: readonly string[],
  ): Promise<void> {
    const refs = Array.from(new Set(builderIds)).map((builderId) =>
      adminDb.collection("builders").doc(builderId),
    );
    const snapshots = await Promise.all(
      refs.map((ref) => transaction.get(ref)),
    );
    if (
      snapshots.some(
        (snapshot) =>
          !snapshot.exists || isBuilderAccountDisabled(snapshot.data() ?? {}),
      )
    ) {
      throw new ProjectLifecycleConflictError(
        "Builder is not available for Project writes",
      );
    }
  }

  async function createProjectRecord(
    builderId: string,
    data: CreateProjectInput,
    reservedId?: string,
  ): Promise<Project> {
    const input = validateProjectCreateInput(data);

    // Get current project count for ordering. A caller may override with an
    // explicit rank within a curation tier.
    const existing = await projectCollection(builderId).count().get();
    if (existing.data().count >= MAX_PROJECTS_PER_BUILDER) {
      throw new BuilderCapError("projects", MAX_PROJECTS_PER_BUILDER);
    }
    const order =
      typeof input.order === "number" && input.order >= 0
        ? input.order
        : existing.data().count;

    const ref = reservedId
      ? projectCollection(builderId).doc(reservedId)
      : projectCollection(builderId).doc();
    const now = FieldValue.serverTimestamp();
    const privacy = input.privacy;
    const shareToken = privacy === "link" ? nanoid(21) : undefined;
    const createdAt = new Date();

    // Encrypt description if privacy is "encrypted"
    const description = input.description ?? "";
    const storedDescription =
      privacy === "encrypted" && description
        ? encryptField(description, builderId)
        : description;

    // Validate the exact canonical record before it reaches storage. This
    // second pass catches invariants intentionally broader at an adapter input
    // (notably evidence bindings) and guarantees our own write can be hydrated.
    const project = projectSchema.parse({
      id: ref.id,
      builderId,
      slug: input.slug,
      title: input.title,
      description,
      privacy,
      stage: input.stage,
      builderRole: input.builderRole,
      category: input.category,
      primarySkills: input.primarySkills ?? [],
      currentAsk: input.currentAsk,
      proofStatements: input.proofStatements ?? [],
      skillEvidence: [],
      projectUrl: input.projectUrl,
      githubRepoUrl: input.githubRepoUrl,
      coverImageUrl: input.coverImageUrl,
      order,
      evidenceBindings: input.evidenceBindings ?? {},
      openRoles: input.openRoles ?? [],
      collaborators: [],
      collaboratorIds: [],
      coOwnerIds: [],
      ownerPageHidden: [],
      ownerPageVisible: [],
      curation: input.curation,
      createdAt,
      lastActiveAt: createdAt,
    });

    const persistedProject = {
      slug: project.slug ?? null,
      title: project.title,
      description: storedDescription,
      privacy,
      stage: project.stage ?? null,
      builderRole: project.builderRole ?? null,
      category: project.category ?? null,
      primarySkills: project.primarySkills ?? [],
      currentAsk: project.currentAsk ?? null,
      proofStatements: project.proofStatements ?? [],
      skillEvidence: project.skillEvidence ?? [],
      ...(shareToken ? { shareToken } : {}),
      projectUrl: project.projectUrl ?? null,
      githubRepoUrl: project.githubRepoUrl ?? null,
      coverImageUrl: project.coverImageUrl ?? null,
      metricLabel: null,
      metricValue: null,
      evidenceBindings: project.evidenceBindings ?? {},
      openRoles: project.openRoles ?? [],
      collaborators: [],
      collaboratorIds: [],
      // Co-ownership starts empty; co-owners are added via co_owner invites.
      // Initialized so the collectionGroup array-contains query is well-defined.
      coOwnerIds: [],
      ownerPageHidden: [],
      ownerPageVisible: [],
      ...(project.curation ? { curation: project.curation } : {}),
      order,
      createdAt: now,
      lastActiveAt: now,
    };

    await adminDb.runTransaction(async (transaction) => {
      await requireTransactionalBuilderWriteAuthority(transaction, [builderId]);
      if (reservedId) {
        transaction.create(ref, persistedProject);
      } else {
        transaction.set(ref, persistedProject);
      }
    });

    return shareToken ? { ...project, shareToken } : project;
  }

  async function createProject(
    builderId: string,
    data: CreateProjectInput,
  ): Promise<Project> {
    return createProjectRecord(builderId, data);
  }

  async function createProjectIdempotent(
    builderId: string,
    data: CreateProjectInput,
    operationId: string,
  ): Promise<Project> {
    const reservedId = `mcp-${crypto.createHash("sha256").update(operationId).digest("hex").slice(0, 32)}`;
    const existing = await readProject(builderId, reservedId);
    if (existing) {
      return existing;
    }
    try {
      return await createProjectRecord(builderId, data, reservedId);
    } catch (error) {
      const parsed = z
        .object({ code: z.union([z.number(), z.string()]) })
        .safeParse(error);
      const code = parsed.success ? parsed.data.code : undefined;
      if (code !== 6 && code !== "already-exists") {
        throw error;
      }
      const raced = await readProject(builderId, reservedId);
      if (!raced) {
        throw error;
      }
      return raced;
    }
  }

  /**
   * Create-or-return the reserved onboarding Project. The stable path turns a
   * failed multi-step onboarding attempt into repair work instead of a second
   * Project on retry.
   */
  async function ensureOnboardingDefaultProject(
    builderId: string,
    data: CreateProjectInput,
  ): Promise<Project> {
    const reservedId = onboardingDefaultProjectId(builderId);
    const existing = await readProject(builderId, reservedId);
    if (existing) {
      return existing;
    }

    try {
      return await createProjectRecord(builderId, data, reservedId);
    } catch (error) {
      const parsed = z
        .object({ code: z.union([z.number(), z.string()]) })
        .safeParse(error);
      const code = parsed.success ? parsed.data.code : undefined;
      if (code !== 6 && code !== "already-exists") {
        throw error;
      }
      const raced = await readProject(builderId, reservedId);
      if (!raced) {
        throw error;
      }
      return raced;
    }
  }

  async function updateProject(
    builderId: string,
    projectId: string,
    actorUid: string,
    data: ProjectContentUpdateInput,
    options: {
      /** Optional scalar fields explicitly cleared by a replacement adapter. */
      deleteFields?: readonly (
        | "templateType"
        | "stage"
        | "category"
        | "currentAsk"
        | "projectUrl"
        | "githubRepoUrl"
        | "coverImageUrl"
      )[];
      /** Canonical state a conditional adapter actually read before this write. */
      expectedProject?: Project;
    } = {},
  ): Promise<void> {
    const input = projectContentUpdateSchema.parse(data);
    const projectRef = projectCollection(builderId).doc(projectId);

    // Privacy and description are one storage invariant: plaintext must never be
    // written while the resulting Project remains encrypted, and ciphertext
    // must never survive a transition to a non-encrypted mode. Resolve and write
    // them in one transaction so a concurrent privacy change cannot split those
    // decisions. An explicit empty string is a real replacement (clear); only
    // `undefined` means the caller omitted the description.
    await adminDb.runTransaction(async (transaction) => {
      await requireTransactionalBuilderWriteAuthority(transaction, [
        builderId,
        actorUid,
      ]);
      const current = await transaction.get(projectRef);
      if (!current.exists) {
        throw new Error(`Project ${builderId}/${projectId} not found`);
      }

      const currentData = (current.data() ?? {}) as Record<string, unknown>;
      assertCurrentProjectAuthority(currentData, builderId, actorUid);
      if (options.expectedProject) {
        const expectedRevision = JSON.stringify(
          projectSchema.parse(options.expectedProject),
        );
        const currentRevision = JSON.stringify(
          projectSchema.parse(projectFromSnapshot(current, builderId)),
        );
        if (currentRevision !== expectedRevision) {
          throw new ProjectWriteConflictError();
        }
      }
      const storedPrivacy = currentData["privacy"];
      const currentPrivacyResult = projectPrivacySchema.safeParse(
        storedPrivacy === undefined || storedPrivacy === null
          ? "private"
          : storedPrivacy,
      );
      if (!currentPrivacyResult.success) {
        throw new Error(
          `Project ${builderId}/${projectId} has invalid stored privacy`,
        );
      }
      const currentPrivacy = currentPrivacyResult.data;
      const resultingPrivacy = input.privacy ?? currentPrivacy;
      const storedDescription = currentData["description"];
      const currentDescription =
        storedDescription === undefined || storedDescription === null
          ? ""
          : storedDescription;
      if (typeof currentDescription !== "string") {
        throw new Error(
          `Project ${builderId}/${projectId} has invalid stored description`,
        );
      }

      const updates: Record<string, unknown> = Object.fromEntries(
        Object.entries(input).filter(([, value]) => value !== undefined),
      );
      for (const field of options.deleteFields ?? []) {
        updates[field] = FieldValue.delete();
      }
      updates["lastActiveAt"] = FieldValue.serverTimestamp();

      // Generate a credential only for link mode, retaining an existing token
      // on repeated link updates. Every transition away clears it atomically.
      if (input.privacy === "link") {
        const existingToken = currentData["shareToken"];
        updates["shareToken"] =
          typeof existingToken === "string" && existingToken
            ? existingToken
            : nanoid(21);
      } else if (input.privacy) {
        updates["shareToken"] = FieldValue.delete();
      }

      const descriptionProvided = input.description !== undefined;
      if (descriptionProvided) {
        updates["description"] =
          resultingPrivacy === "encrypted" && input.description
            ? encryptField(input.description, builderId)
            : input.description;
      } else if (
        resultingPrivacy === "encrypted" &&
        currentPrivacy !== "encrypted"
      ) {
        updates["description"] = currentDescription
          ? encryptField(currentDescription, builderId)
          : "";
      } else if (
        resultingPrivacy !== "encrypted" &&
        currentPrivacy === "encrypted"
      ) {
        // A failed decrypt aborts the transaction. Changing privacy while
        // leaving ciphertext behind would expose an unusable, misleading value
        // and lose the only recoverable representation of the description.
        updates["description"] = currentDescription
          ? decryptField(currentDescription, builderId)
          : "";
      }

      transaction.update(projectRef, updates as UpdateData<DocumentData>);
    });
  }

  async function deleteProject(
    builderId: string,
    projectId: string,
    actorUid: string,
  ): Promise<void> {
    const projectRef = projectCollection(builderId).doc(projectId);
    await adminDb.runTransaction(async (transaction) => {
      await requireTransactionalBuilderWriteAuthority(transaction, [
        builderId,
        actorUid,
      ]);
      const current = await transaction.get(projectRef);
      if (!current.exists) {
        throw new Error(`Project ${builderId}/${projectId} not found`);
      }
      const currentData = (current.data() ?? {}) as Record<string, unknown>;
      assertCurrentProjectAuthority(currentData, builderId, actorUid);
      if (actorUid !== builderId) {
        throw new Error("Only the storage owner can delete a Project");
      }
      const coOwners = storedProjectCoOwnerIdsSchema.safeParse(
        currentData["coOwnerIds"],
      );
      if (!coOwners.success) {
        throw new Error(
          `Project ${builderId}/${projectId} has invalid stored co-owner authority`,
        );
      }
      if ((coOwners.data ?? []).length > 0) {
        throw new ProjectLifecycleConflictError(
          "Remove all co-owners before deleting this Project",
        );
      }
      transaction.delete(projectRef);
    });
  }

  /**
   * Set an owner's OWN co-ownership settings on a shared project: their
   * contribution blurb and whether the project is published on their own
   * /b/[handle]. `storageOwnerId` is the storage-home path (resolve it first);
   * `ownerUid` is the acting owner, who may only edit their own entry. Presence
   * is per-owner, so this never touches another owner's visibility, and it does
   * not bump lastActiveAt (a presence toggle is not shipped work).
   */
  async function setOwnerProjectSettings(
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
    const ref = projectCollection(storageOwnerId).doc(projectId);
    await adminDb.runTransaction(async (transaction) => {
      await requireTransactionalBuilderWriteAuthority(transaction, [
        storageOwnerId,
        ownerUid,
      ]);
      const current = await transaction.get(ref);
      if (!current.exists) {
        throw new Error("Project not found or caller lacks edit authority");
      }
      assertCurrentProjectAuthority(
        (current.data() ?? {}) as Record<string, unknown>,
        storageOwnerId,
        ownerUid,
      );
      transaction.update(ref, updates as UpdateData<DocumentData>);
    });
  }
  return {
    createProject,
    createProjectIdempotent,
    ensureOnboardingDefaultProject,
    updateProject,
    deleteProject,
    setOwnerProjectSettings,
  };
}

const defaultProjectService = createProjectService();
export const createProject = defaultProjectService.createProject;
export const ensureOnboardingDefaultProject =
  defaultProjectService.ensureOnboardingDefaultProject;
export const createProjectIdempotent =
  defaultProjectService.createProjectIdempotent;
export const updateProject = defaultProjectService.updateProject;
export const deleteProject = defaultProjectService.deleteProject;
export const setOwnerProjectSettings =
  defaultProjectService.setOwnerProjectSettings;

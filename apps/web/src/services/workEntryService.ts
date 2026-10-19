// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// WORK ENTRY SERVICE
// CRUD for owner-authored and source-backed work entries.
// Storage: builders/{uid}/workEntries/{entryId}
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import {
  workEntryExtractionConfidenceSchema,
  workEntrySchema,
  workEntrySourceSchema,
  workEntryVisibilitySchema,
} from "@buffalo/schema";
import {
  FieldValue,
  type DocumentData,
  type DocumentReference,
  type Firestore,
  type Transaction,
  type UpdateData,
  type WithFieldValue,
} from "firebase-admin/firestore";
import { z } from "zod";

import { isBuilderAccountDisabled } from "@/domain/builderStatus";
import {
  BuilderCapError,
  MAX_WORK_ENTRIES_PER_BUILDER,
} from "@/lib/builderCaps";
import { applyWriteTrust } from "@/lib/writeTrust";
import {
  PersistedRecordError,
  requirePersistedDate,
} from "@/projects/persistence";
import { projectFromSnapshot } from "@/projects/repository";
import { adminDb as defaultDatabase } from "@/services/firebaseAdmin";
import { workEntryId } from "@/services/normalizers/ids";
import {
  resolveEditableProject as defaultResolveEditableProject,
  resolveReadableProject as defaultResolveReadableProject,
} from "@/services/projectService";
import type {
  Project as WorkEntryProjectMembers,
  WorkEntry,
  WorkEntryVisibility,
} from "@/types/domain";

export class WorkEntryAccessError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 403 | 404,
  ) {
    super(message);
    this.name = "WorkEntryAccessError";
  }
}

const boundedRequiredString = (max: number) =>
  z.string().trim().min(1).max(max);
const boundedOptionalString = (max: number) => z.string().max(max);
const entityIdSchema = boundedRequiredString(256);
const sourceRefSchema = boundedRequiredString(500);
const validDateSchema = z
  .date()
  .refine((value) => Number.isFinite(value.getTime()), "Invalid date");
const httpUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .url()
  .refine(
    (value) => value.startsWith("http://") || value.startsWith("https://"),
    "URL must use http or https",
  );
const urlListSchema = z.array(httpUrlSchema).max(12);
const narrativeSchema = z
  .object({
    shipped: boundedOptionalString(4000),
    learned: boundedOptionalString(4000),
    next: boundedOptionalString(4000),
  })
  .strict();
const metricSchema = z
  .object({
    label: boundedRequiredString(120),
    value: z.number().finite(),
    unit: z.enum(["usd", "count", "percent"]),
  })
  .strict();
const githubDataSchema = z
  .object({
    sha: boundedRequiredString(128).optional(),
    repoName: boundedRequiredString(256),
    repoUrl: httpUrlSchema,
    message: boundedOptionalString(4000).optional(),
    releaseTag: boundedRequiredString(256).optional(),
    releaseName: boundedOptionalString(500).optional(),
  })
  .strict();

const PROJECT_VISIBILITY_NEEDS_PROJECT = {
  message: "Project visibility needs a linked Project",
  path: ["visibility"],
};

const workEntryCreateFields = {
  projectId: entityIdSchema.optional(),
  extractionConfidence: workEntryExtractionConfidenceSchema.optional(),
  source: workEntrySourceSchema,
  githubData: githubDataSchema.optional(),
  annotation: boundedOptionalString(4000).optional(),
  title: boundedRequiredString(200),
  visibility: workEntryVisibilitySchema,
  narrative: narrativeSchema.optional(),
  metric: metricSchema.optional(),
  evidenceLinks: urlListSchema.optional(),
  photoUrls: urlListSchema.optional(),
  sourceRef: sourceRefSchema.optional(),
  agentDrafted: z.boolean().optional(),
  editDiffPct: z.number().finite().optional(),
  occurredAt: validDateSchema.optional(),
} as const;

/** Strict storage-boundary contract for deterministic integration writes. */
export const workEntryIdempotentWriteSchema = z
  .object({
    ...workEntryCreateFields,
    source: workEntrySourceSchema,
    visibility: workEntryVisibilitySchema,
  })
  .strict()
  .refine(
    (value) => value.visibility !== "project" || Boolean(value.projectId),
    PROJECT_VISIBILITY_NEEDS_PROJECT,
  );

/** Strict storage-boundary contract for manual and attributed integration writes. */
export const manualWorkEntryWriteSchema = z
  .object({
    ...workEntryCreateFields,
    source: workEntrySourceSchema.optional(),
    visibility: workEntryVisibilitySchema.optional(),
  })
  .strict()
  .refine(
    (value) => value.visibility !== "project" || Boolean(value.projectId),
    PROJECT_VISIBILITY_NEEDS_PROJECT,
  );

/** The stored link and visibility an update decides against. */
const storedLinkSchema = z.object({
  projectId: z.string().optional().catch(undefined),
  visibility: workEntryVisibilitySchema.optional().catch(undefined),
});

/** Strict storage-boundary contract for owner-editable WorkEntry fields. */
export const workEntryUpdateWriteSchema = z
  .object({
    title: boundedRequiredString(200).optional(),
    annotation: boundedOptionalString(4000).optional(),
    visibility: workEntryVisibilitySchema.optional(),
    projectId: entityIdSchema.nullable().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one update field is required",
  });

/** Raw HTTP shape. Authentication determines the persisted source. */
export const manualWorkEntryRequestSchema = z
  .object({
    title: boundedRequiredString(200),
    projectId: entityIdSchema.optional(),
    annotation: boundedOptionalString(4000).optional(),
    source: boundedRequiredString(64).optional(),
    visibility: workEntryVisibilitySchema.optional(),
    operationId: sourceRefSchema.optional(),
    sourceUrl: httpUrlSchema.optional(),
    narrative: z
      .object({
        shipped: boundedOptionalString(4000).optional(),
        learned: boundedOptionalString(4000).optional(),
        next: boundedOptionalString(4000).optional(),
      })
      .strict()
      .optional(),
    metric: metricSchema.optional(),
    evidenceLinks: urlListSchema.optional(),
    photoUrls: urlListSchema.optional(),
  })
  .strict();

/** Raw HTTP update shape, including the legacy empty-string unlink command. */
export const workEntryUpdateRequestSchema = z
  .object({
    title: boundedRequiredString(200).optional(),
    annotation: boundedOptionalString(4000).optional(),
    visibility: workEntryVisibilitySchema.optional(),
    projectId: z.union([entityIdSchema, z.literal(""), z.null()]).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one update field is required",
  });

// ── Public-visibility chokepoint (the ONE place that knows the rule) ──
//
// "A public reader sees a work entry iff the entry is itself public AND its
// linked project is visible to this reader." The project-visibility half of
// that rule was once reimplemented in four places (the record page, the JSON
// twin, proofVisibilityService, and the old workLogService). It now lives
// here, once, in `resolveVisibleProjectIds`. Every public reader of a
// builder's timeline MUST go through `getPublicWorkLog`, and every caller that
// needs the visible-project set (including the public-builders list and
// proofVisibilityService) MUST source it from `resolveVisibleProjectIds`
// rather than re-checking `privacy`/`shareToken`/`ownerPageHidden` itself.

/**
 * Resolve which of a builder's projects are visible to a public reader holding
 * an optional share `token`. A project shows if it is public, or it is
 * link-only and its `shareToken` matches the supplied token; a project the
 * owner has hidden from THEIR own record is always dropped. This is the single
 * project-visibility predicate the public surfaces share.
 */
export { resolveVisibleProjectIds } from "@/projects/visibility";

export interface WorkEntryServiceDependencies {
  readonly database: Firestore;
  readonly resolveEditableProject: typeof defaultResolveEditableProject;
  readonly resolveReadableProject: typeof defaultResolveReadableProject;
}

export function createWorkEntryService(
  dependencies: WorkEntryServiceDependencies = {
    database: defaultDatabase,
    resolveEditableProject: defaultResolveEditableProject,
    resolveReadableProject: defaultResolveReadableProject,
  },
) {
  const adminDb = dependencies.database;
  const resolveEditableProject = dependencies.resolveEditableProject;
  const resolveReadableProject = dependencies.resolveReadableProject;

  function workEntriesRef(builderId: string) {
    return adminDb
      .collection("builders")
      .doc(builderId)
      .collection("workEntries");
  }

  function builderRef(builderId: string) {
    return adminDb.collection("builders").doc(builderId);
  }

  function projectRef(storageOwnerId: string, projectId: string) {
    return adminDb
      .collection("builders")
      .doc(storageOwnerId)
      .collection("projects")
      .doc(projectId);
  }

  /**
   * Project links are owner-controlled references, not free-form labels. Keep
   * the check at the service boundary so API, webhook, and adapter writers all
   * share the same authorization rule: owners and co-owners may link any
   * entry; a collaborator may link only entries that stay off public surfaces
   * ("project" or "private"). `visibility` undefined means the caller does not
   * know the final visibility yet; the transaction rechecks it.
   */
  async function requireAttachableProject(
    builderId: string,
    projectId: string,
    visibility: WorkEntryVisibility | undefined,
  ): Promise<{ storageOwnerId: string; asCollaborator: boolean }> {
    const editable = await resolveEditableProject(projectId, builderId);
    if (editable) {
      return { storageOwnerId: editable.storageOwnerId, asCollaborator: false };
    }
    if (visibility !== "public") {
      const readable = await resolveReadableProject(projectId, builderId);
      if (readable?.access === "collaborator") {
        return {
          storageOwnerId: readable.storageOwnerId,
          asCollaborator: true,
        };
      }
    }
    throw new WorkEntryAccessError(
      "Project not found or caller lacks edit authority",
      404,
    );
  }

  /**
   * Recheck Project authority in the same transaction that links the WorkEntry.
   * The initial resolver finds the inherited storage-home path; this read makes
   * a concurrent co-owner removal conflict and retry before either aggregate is
   * mutated.
   */
  async function requireTransactionalProjectAuthority(
    transaction: Transaction,
    builderId: string,
    projectId: string,
    storageOwnerId: string,
    allowCollaborator = false,
  ) {
    const ref = projectRef(storageOwnerId, projectId);
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists) {
      throw new WorkEntryAccessError(
        "Project not found or caller lacks edit authority",
        404,
      );
    }
    const project = projectFromSnapshot(snapshot, storageOwnerId);
    if (
      builderId !== storageOwnerId &&
      !(project.coOwnerIds ?? []).includes(builderId) &&
      !(
        allowCollaborator && (project.collaboratorIds ?? []).includes(builderId)
      )
    ) {
      throw new WorkEntryAccessError(
        "Project not found or caller lacks edit authority",
        404,
      );
    }
    return ref;
  }

  /** Prevent an auth check racing account suspension or deletion cleanup. */
  async function requireTransactionalActiveBuilder(
    transaction: Transaction,
    builderId: string,
  ): Promise<void> {
    const snapshot = await transaction.get(builderRef(builderId));
    if (!snapshot.exists || isBuilderAccountDisabled(snapshot.data() ?? {})) {
      throw new WorkEntryAccessError(
        "Builder not found or account is disabled",
        403,
      );
    }
  }

  function toDateKey(d: Date): string {
    return d.toISOString().slice(0, 10);
  }

  // Normalize a repo URL for matching: strip protocol, www, .git, trailing slash,
  // and case — so "github.com/x/y" and "https://github.com/x/y/" are equal.
  function hydrateWorkEntry(
    builderId: string,
    id: string,
    raw: Record<string, unknown>,
  ): WorkEntry {
    const record = `WorkEntry ${builderId}/${id}`;
    const occurredAt = requirePersistedDate(
      raw["occurredAt"],
      record,
      "occurredAt",
    );
    const createdAt = requirePersistedDate(
      raw["createdAt"],
      record,
      "createdAt",
    );
    const canonicalRaw = { ...raw };
    // These keys belonged to the retired contribution/external-project model.
    // Ignore them explicitly so legacy documents remain readable without
    // allowing the old concepts back into the canonical WorkEntry contract.
    delete canonicalRaw["externalProjectRefId"];
    delete canonicalRaw["contributionRequestId"];
    delete canonicalRaw["contributionStatus"];
    const parsed = workEntrySchema.safeParse({
      ...canonicalRaw,
      // Firestore path identity is authoritative over denormalized document data.
      id,
      builderId,
      occurredAt,
      createdAt,
    });
    if (!parsed.success) {
      throw new PersistedRecordError(
        record,
        "record",
        parsed.error.issues
          .map(
            (issue) => `${issue.path.join(".") || "value"}: ${issue.message}`,
          )
          .join("; "),
      );
    }
    return parsed.data;
  }

  function safeHydrateWorkEntry(
    builderId: string,
    id: string,
    raw: Record<string, unknown>,
  ): WorkEntry | null {
    try {
      return hydrateWorkEntry(builderId, id, raw);
    } catch (error) {
      if (!(error instanceof PersistedRecordError)) {
        throw error;
      }
      console.error(
        "[work-entries] quarantined malformed persisted WorkEntry",
        {
          entryId: id,
          field: error.field,
        },
      );
      return null;
    }
  }

  // ── Idempotent creation (canonical for v1 evidence ingestion) ────

  /**
   * Create a WorkEntry at a deterministic id derived from (builderId, source,
   * sourceRef). Uses Firestore `create()` so duplicate events are a safe noop —
   * returns `{ created: false }` without overwriting existing fields.
   */
  async function createWorkEntryIdempotent(
    builderId: string,
    sourceRef: string,
    data: z.input<typeof workEntryIdempotentWriteSchema>,
  ): Promise<{ id: string; created: boolean }> {
    const validatedBuilderId = entityIdSchema.parse(builderId);
    const validatedSourceRef = sourceRefSchema.parse(sourceRef);
    const validated = workEntryIdempotentWriteSchema.parse(data);
    const projectResolution = validated.projectId
      ? await requireAttachableProject(
          validatedBuilderId,
          validated.projectId,
          validated.visibility,
        )
      : undefined;
    const id = workEntryId(
      validatedBuilderId,
      validated.source,
      validatedSourceRef,
    );
    const occurredAt = validated.occurredAt ?? new Date();
    const entry: Omit<WorkEntry, "id"> = {
      builderId: validatedBuilderId,
      ...validated,
      dateKey: toDateKey(occurredAt),
      occurredAt,
      createdAt: new Date(),
    };
    const payload: Record<string, unknown> = {
      ...entry,
      occurredAt,
      createdAt: FieldValue.serverTimestamp(),
    };
    Object.keys(payload).forEach((key) => {
      if (payload[key] === undefined) {
        delete payload[key];
      }
    });
    try {
      await adminDb.runTransaction(async (transaction) => {
        await requireTransactionalActiveBuilder(
          transaction,
          validatedBuilderId,
        );
        const linkedProjectRef = validated.projectId
          ? await requireTransactionalProjectAuthority(
              transaction,
              validatedBuilderId,
              validated.projectId,
              projectResolution?.storageOwnerId ?? validatedBuilderId,
              projectResolution?.asCollaborator ?? false,
            )
          : undefined;
        transaction.create(
          workEntriesRef(validatedBuilderId).doc(id),
          payload as WithFieldValue<DocumentData>,
        );
        if (linkedProjectRef) {
          transaction.update(linkedProjectRef, {
            lastActiveAt: FieldValue.serverTimestamp(),
          } as UpdateData<DocumentData>);
        }
      });
      return { id, created: true };
    } catch (err) {
      const code = (err as { code?: number | string }).code;
      if (code === 6 || code === "already-exists") {
        return { id, created: false };
      }
      throw err;
    }
  }

  /**
   * The public work-log read-model — the ONE authoritative public reader.
   * Returns the builder's timeline as a single `WorkEntry[]`, newest first,
   * already filtered to (a) public entries and (b) entries whose linked project
   * is visible to this reader (unlinked entries always show). Milestone-grade
   * entries carry a `narrative`; there is no separate milestone store to union
   * since WorkEntry became the sole live work ledger (ADR 0002).
   *
   * Pass either the resolved `visibleProjectIds` set, or the raw `projects` +
   * `token` and let the chokepoint resolve visibility. Either way the rule is
   * applied here and nowhere else.
   *
   * Degrades gracefully: a failed read (e.g. a Firestore index still building)
   * returns an empty log rather than throwing, matching the public surfaces'
   * existing tolerance.
   */
  async function getPublicWorkLog(
    builderId: string,
    opts: {
      visibleProjectIds: Set<string>;
      limit?: number;
    },
  ): Promise<WorkEntry[]> {
    const { visibleProjectIds } = opts;
    const entries = await getWorkEntries(builderId, {
      publicOnly: true,
      ...(opts.limit ? { limit: opts.limit } : {}),
    });

    return entries
      .filter((e) => !e.projectId || visibleProjectIds.has(e.projectId))
      .sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime());
  }

  // ── Query work entries ────────────────────────────────────────────

  async function getWorkEntries(
    builderId: string,
    opts?: {
      limit?: number;
      projectId?: string;
      /** Only entries a public reader may see. */
      publicOnly?: boolean;
      /** Only entries another member of `projectId` may see. */
      memberVisible?: boolean;
    },
  ): Promise<WorkEntry[]> {
    let q = workEntriesRef(builderId).orderBy("createdAt", "desc");

    if (opts?.publicOnly) {
      q = q.where("visibility", "==", "public");
    } else if (opts?.memberVisible) {
      if (!opts.projectId) {
        throw new Error("Member-visible reads require a Project");
      }
      q = q.where("visibility", "in", ["public", "project"]);
    }
    if (opts?.projectId) {
      q = q.where("projectId", "==", opts.projectId);
    }
    if (opts?.limit !== undefined) {
      q = q.limit(boundedHistoryLimit(opts.limit));
    }

    const snap = await q.get();
    return snap.docs.flatMap((document) => {
      const entry = safeHydrateWorkEntry(
        builderId,
        document.id,
        document.data(),
      );
      return entry ? [entry] : [];
    });
  }

  /** Cursor read of this builder's own log for integrations and summaries. */
  async function getOwnWorkEntriesPage(
    builderId: string,
    opts: {
      limit: number;
      cursor?: string;
      projectId?: string;
      source?: "manual" | "github" | "mcp" | "cli" | "agent";
    },
  ): Promise<{ entries: WorkEntry[]; nextCursor: string | null }> {
    const limit = boundedHistoryLimit(opts.limit);
    const collection = workEntriesRef(builderId);
    let query = collection.orderBy("createdAt", "desc");
    if (opts.projectId) {
      query = query.where("projectId", "==", opts.projectId);
    }
    let cursor = opts.cursor ? await collection.doc(opts.cursor).get() : null;
    if (cursor && !cursor.exists) {
      throw new Error("Invalid work entry cursor.");
    }
    const entries: WorkEntry[] = [];
    while (entries.length < limit) {
      const page = await (cursor ? query.startAfter(cursor) : query)
        .limit(100)
        .get();
      for (const document of page.docs) {
        cursor = document;
        const entry = safeHydrateWorkEntry(
          builderId,
          document.id,
          document.data(),
        );
        if (!entry) {
          continue;
        }
        const bucket =
          entry.source === "github_commit" || entry.source === "github_release"
            ? "github"
            : entry.source;
        if (!opts.source || bucket === opts.source) {
          entries.push(entry);
        }
        if (entries.length === limit) {
          break;
        }
      }
      if (entries.length === limit) {
        return { entries, nextCursor: cursor?.id ?? null };
      }
      if (page.size < 100) {
        return { entries, nextCursor: null };
      }
    }
    return { entries, nextCursor: cursor?.id ?? null };
  }

  /**
   * Read one authorized co-owned Project history without moving existing data.
   *
   * Work entries remain stored under the builder who logged them. A project
   * query against only the viewer's subcollection therefore hides work logged
   * by the storage owner, co-owners, and collaborators. This read model first
   * authorizes the viewer against the canonical Project, then unions every
   * authorized contributor partition. Private entries remain visible only to
   * the builder who logged them; another participant's entries join the shared
   * history only when that participant marked the entry "project" (members
   * only) or "public".
   * Reads are always bounded to protect the participant fan-out.
   */
  function boundedHistoryLimit(value: number | undefined): number {
    if (value === undefined || !Number.isFinite(value)) {
      return 50;
    }
    return Math.min(100, Math.max(1, Math.trunc(value)));
  }

  async function getAuthorizedProjectWorkEntries(
    viewerUid: string,
    projectId: string,
    opts?: { limit?: number },
  ): Promise<WorkEntry[]> {
    const resolution = await resolveReadableProject(projectId, viewerUid);
    if (!resolution) {
      throw new Error("Project not found or caller lacks view authority");
    }
    return getMemberProjectWorkEntries(viewerUid, resolution, opts);
  }

  /**
   * The shared history for a Project the caller already resolved through
   * `resolveReadableProject`. Callers must pass that resolution, never a
   * Project the viewer was not authorized for.
   */
  async function getMemberProjectWorkEntries(
    viewerUid: string,
    resolution: {
      readonly storageOwnerId: string;
      readonly project: Pick<
        WorkEntryProjectMembers,
        "id" | "coOwnerIds" | "collaboratorIds"
      >;
    },
    opts?: { limit?: number },
  ): Promise<WorkEntry[]> {
    const limit = boundedHistoryLimit(opts?.limit);
    const projectId = resolution.project.id;
    const contributorIds = Array.from(
      new Set([
        resolution.storageOwnerId,
        ...(resolution.project.coOwnerIds ?? []),
        ...(resolution.project.collaboratorIds ?? []),
      ]),
    );
    const partitions = await Promise.all(
      contributorIds.map((contributorId) =>
        getWorkEntries(contributorId, {
          projectId,
          limit,
          memberVisible: contributorId !== viewerUid,
        }),
      ),
    );

    const seen = new Set<string>();
    const history = partitions.flat().filter((entry) => {
      const canonicalRef = `${entry.builderId}/${entry.id}`;
      if (seen.has(canonicalRef)) {
        return false;
      }
      seen.add(canonicalRef);
      return true;
    });
    history.sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime());
    return history.slice(0, limit);
  }

  // ── Update / delete ───────────────────────────────────────────────

  async function updateWorkEntry(
    builderId: string,
    entryId: string,
    data: z.input<typeof workEntryUpdateWriteSchema>,
  ): Promise<void> {
    const validatedBuilderId = entityIdSchema.parse(builderId);
    const validatedEntryId = entityIdSchema.parse(entryId);
    const validated = workEntryUpdateWriteSchema.parse(data);
    const updates: Record<string, unknown> = { ...validated };
    if (validated.projectId === null) {
      updates["projectId"] = FieldValue.delete();
    }

    const projectResolution = validated.projectId
      ? await requireAttachableProject(
          validatedBuilderId,
          validated.projectId,
          validated.visibility,
        )
      : undefined;
    // Relinking, publishing or narrowing to "project" depends on the stored
    // link and visibility, so those updates read the entry first.
    const needsStoredEntry =
      validated.projectId !== undefined ||
      validated.visibility === "public" ||
      validated.visibility === "project";

    await adminDb.runTransaction(async (transaction) => {
      await requireTransactionalActiveBuilder(transaction, validatedBuilderId);
      const entryRef = workEntriesRef(validatedBuilderId).doc(validatedEntryId);
      const stored = storedLinkSchema.parse(
        needsStoredEntry
          ? ((await transaction.get(entryRef)).data() ?? {})
          : {},
      );
      const finalProjectId =
        validated.projectId === undefined
          ? (stored.projectId ?? null)
          : validated.projectId;
      const finalVisibility =
        validated.visibility ?? stored.visibility ?? "private";
      if (finalVisibility === "project" && !finalProjectId) {
        if (validated.visibility === "project") {
          throw new WorkEntryAccessError(
            "Project visibility needs a linked Project",
            400,
          );
        }
        // Unlinking members-only work keeps it off every other reader.
        updates["visibility"] = "private";
      }

      let linkedProjectRef: DocumentReference | undefined;
      if (validated.projectId) {
        if (projectResolution?.asCollaborator && finalVisibility === "public") {
          throw new WorkEntryAccessError(
            "Project not found or caller lacks edit authority",
            404,
          );
        }
        linkedProjectRef = await requireTransactionalProjectAuthority(
          transaction,
          validatedBuilderId,
          validated.projectId,
          projectResolution?.storageOwnerId ?? validatedBuilderId,
          projectResolution?.asCollaborator ?? false,
        );
      } else if (validated.visibility === "public" && finalProjectId) {
        // Publishing work linked to a Project needs edit authority on it, so a
        // collaborator cannot publish members-only work about the Project.
        const editable = await resolveEditableProject(
          finalProjectId,
          validatedBuilderId,
        );
        if (!editable) {
          throw new WorkEntryAccessError(
            "Project not found or caller lacks edit authority",
            404,
          );
        }
        await requireTransactionalProjectAuthority(
          transaction,
          validatedBuilderId,
          finalProjectId,
          editable.storageOwnerId,
        );
      }
      transaction.update(entryRef, updates as UpdateData<DocumentData>);
      if (linkedProjectRef) {
        transaction.update(linkedProjectRef, {
          lastActiveAt: FieldValue.serverTimestamp(),
        } as UpdateData<DocumentData>);
      }
    });
  }

  async function deleteWorkEntry(
    builderId: string,
    entryId: string,
  ): Promise<void> {
    const validatedBuilderId = entityIdSchema.parse(builderId);
    const validatedEntryId = entityIdSchema.parse(entryId);
    await adminDb.runTransaction(async (transaction) => {
      await requireTransactionalActiveBuilder(transaction, validatedBuilderId);
      transaction.delete(
        workEntriesRef(validatedBuilderId).doc(validatedEntryId),
      );
    });
  }

  // ── Create manual work entry ──────────────────────────────────────

  async function createManualWorkEntry(
    builderId: string,
    data: z.input<typeof manualWorkEntryWriteSchema>,
  ): Promise<WorkEntry> {
    const validatedBuilderId = entityIdSchema.parse(builderId);
    const validated = manualWorkEntryWriteSchema.parse(data);
    const held = await workEntriesRef(validatedBuilderId).count().get();
    if (held.data().count >= MAX_WORK_ENTRIES_PER_BUILDER) {
      throw new BuilderCapError("work entries", MAX_WORK_ENTRIES_PER_BUILDER);
    }
    const now = new Date();
    const occurredAt = validated.occurredAt ?? now;
    const source = validated.source ?? "manual";
    const sourceRef = validated.sourceRef;
    // Write-trust by source (single policy, src/lib/writeTrust.ts): high-trust
    // sources (own GitHub / own agent / cli / mcp / hand-typed) keep their
    // requested visibility; future noisy nets (calendar/rss/webhook) fail closed
    // to a private, agent-drafted review draft. No schema change — trust rides on
    // visibility + agentDrafted, the existing draft→kept|discarded affordance.
    const trust = applyWriteTrust(
      source,
      validated.visibility,
      validated.agentDrafted,
    );
    const projectResolution = validated.projectId
      ? await requireAttachableProject(
          validatedBuilderId,
          validated.projectId,
          trust.visibility,
        )
      : undefined;
    const entryData: Omit<
      WorkEntry,
      "id" | "builderId" | "dateKey" | "createdAt"
    > = {
      source,
      projectId: validated.projectId,
      extractionConfidence: validated.extractionConfidence ?? "medium",
      githubData: validated.githubData,
      title: validated.title,
      annotation: validated.annotation,
      visibility: trust.visibility,
      narrative: validated.narrative,
      metric: validated.metric,
      evidenceLinks: validated.evidenceLinks,
      photoUrls: validated.photoUrls,
      sourceRef,
      agentDrafted: trust.agentDrafted,
      editDiffPct: validated.editDiffPct,
      occurredAt,
    };

    const entry: Omit<WorkEntry, "id"> = {
      builderId: validatedBuilderId,
      ...entryData,
      dateKey: toDateKey(occurredAt),
      createdAt: now,
    };

    let entryId: string;
    if (sourceRef) {
      const result = await createWorkEntryIdempotent(
        validatedBuilderId,
        sourceRef,
        entryData,
      );
      entryId = result.id;
      if (!result.created) {
        const existing = await workEntriesRef(validatedBuilderId)
          .doc(entryId)
          .get();
        if (!existing.exists) {
          throw new Error("Idempotent WorkEntry was not found after duplicate");
        }
        return hydrateWorkEntry(
          validatedBuilderId,
          entryId,
          existing.data() as Record<string, unknown>,
        );
      }
    } else {
      // Hand-entered updates without a provider operation id are intentional
      // distinct records, even when their text happens to match.
      const payload: Record<string, unknown> = {
        ...entry,
        occurredAt,
        createdAt: FieldValue.serverTimestamp(),
      };
      Object.keys(payload).forEach((key) => {
        if (payload[key] === undefined) {
          delete payload[key];
        }
      });
      const ref = workEntriesRef(validatedBuilderId).doc();
      await adminDb.runTransaction(async (transaction) => {
        await requireTransactionalActiveBuilder(
          transaction,
          validatedBuilderId,
        );
        const linkedProjectRef = validated.projectId
          ? await requireTransactionalProjectAuthority(
              transaction,
              validatedBuilderId,
              validated.projectId,
              projectResolution?.storageOwnerId ?? validatedBuilderId,
              projectResolution?.asCollaborator ?? false,
            )
          : undefined;
        transaction.set(ref, payload as WithFieldValue<DocumentData>);
        if (linkedProjectRef) {
          transaction.update(linkedProjectRef, {
            lastActiveAt: FieldValue.serverTimestamp(),
          } as UpdateData<DocumentData>);
        }
      });
      entryId = ref.id;
    }

    return { id: entryId, ...entry };
  }
  return {
    createWorkEntryIdempotent,
    getPublicWorkLog,
    getWorkEntries,
    getOwnWorkEntriesPage,
    getAuthorizedProjectWorkEntries,
    getMemberProjectWorkEntries,
    updateWorkEntry,
    deleteWorkEntry,
    createManualWorkEntry,
  };
}

const defaultWorkEntryService = createWorkEntryService();
export const createWorkEntryIdempotent =
  defaultWorkEntryService.createWorkEntryIdempotent;
export const getPublicWorkLog = defaultWorkEntryService.getPublicWorkLog;
export const getWorkEntries = defaultWorkEntryService.getWorkEntries;
export const getOwnWorkEntriesPage =
  defaultWorkEntryService.getOwnWorkEntriesPage;
export const getAuthorizedProjectWorkEntries =
  defaultWorkEntryService.getAuthorizedProjectWorkEntries;
export const getMemberProjectWorkEntries =
  defaultWorkEntryService.getMemberProjectWorkEntries;
export const updateWorkEntry = defaultWorkEntryService.updateWorkEntry;
export const deleteWorkEntry = defaultWorkEntryService.deleteWorkEntry;
export const createManualWorkEntry =
  defaultWorkEntryService.createManualWorkEntry;

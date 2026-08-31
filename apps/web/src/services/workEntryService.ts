// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// WORK ENTRY SERVICE
// CRUD for auto-logged (GitHub) and manual work entries.
// Storage: builders/{uid}/workEntries/{entryId}
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { workEntrySchema } from "@buffalo/schema";
import { FieldValue } from "firebase-admin/firestore";

import { applyWriteTrust } from "@/lib/writeTrust";
import {
  PersistedRecordError,
  requirePersistedDate,
} from "@/projects/persistence";
import { resolveVisibleProjectIds } from "@/projects/visibility";
import { adminDb } from "@/services/firebaseAdmin";
import { workEntryId } from "@/services/normalizers/ids";
import { resolveEditableProject } from "@/services/projectService";
import type {
  Project,
  WorkEntry,
  WorkEntryExtractionConfidence,
  WorkEntrySource,
} from "@/types/domain";

function workEntriesRef(builderId: string) {
  return adminDb
    .collection("builders")
    .doc(builderId)
    .collection("workEntries");
}

/**
 * Project links are owner-controlled references, not free-form labels. Keep
 * the check at the service boundary so API, webhook, and adapter writers all
 * share the same storage-owner/co-owner authorization rule.
 */
async function requireEditableProject(
  builderId: string,
  projectId: string,
): Promise<{ storageOwnerId: string }> {
  const resolution = await resolveEditableProject(projectId, builderId);
  if (!resolution) {
    throw new Error("Project not found or caller lacks edit authority");
  }
  return resolution;
}

function toDateKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

// Normalize a repo URL for matching: strip protocol, www, .git, trailing slash,
// and case — so "github.com/x/y" and "https://github.com/x/y/" are equal.
function normalizeRepoUrl(url: string): string {
  return url
    .trim()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/\.git$/, "")
    .replace(/\/$/, "")
    .toLowerCase();
}

function matchProject(
  repoUrl: string,
  projects: Project[],
): string | undefined {
  const normalized = normalizeRepoUrl(repoUrl);
  return projects.find(
    (p) => p.githubRepoUrl && normalizeRepoUrl(p.githubRepoUrl) === normalized,
  )?.id;
}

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
  const createdAt = requirePersistedDate(raw["createdAt"], record, "createdAt");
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
        .map((issue) => `${issue.path.join(".") || "value"}: ${issue.message}`)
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
    console.error("[work-entries] quarantined malformed persisted WorkEntry", {
      entryId: id,
      field: error.field,
    });
    return null;
  }
}

// ── Idempotent creation (canonical for v1 evidence ingestion) ────

/**
 * Create a WorkEntry at a deterministic id derived from (builderId, source,
 * sourceRef). Uses Firestore `create()` so duplicate events are a safe noop —
 * returns `{ created: false }` without overwriting existing fields.
 */
export async function createWorkEntryIdempotent(
  builderId: string,
  sourceRef: string,
  data: Omit<WorkEntry, "id" | "builderId" | "dateKey" | "createdAt">,
): Promise<{ id: string; created: boolean }> {
  if (data.projectId) {
    await requireEditableProject(builderId, data.projectId);
  }
  const id = workEntryId(builderId, data.source, sourceRef);
  const occurredAt = data.occurredAt ?? new Date();
  const entry: Omit<WorkEntry, "id"> = {
    builderId,
    ...data,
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
    await workEntriesRef(builderId).doc(id).create(payload);
    return { id, created: true };
  } catch (err) {
    const code = (err as { code?: number | string }).code;
    if (code === 6 || code === "already-exists") {
      return { id, created: false };
    }
    throw err;
  }
}

// ── Create from GitHub commits ────────────────────────────────────

export async function createWorkEntriesFromCommits(
  builderId: string,
  commits: Array<{
    message: string;
    date: string;
    repo: string;
    sha: string;
    repoUrl?: string;
  }>,
  projects: Project[],
): Promise<number> {
  if (commits.length === 0) {
    return 0;
  }

  const ref = workEntriesRef(builderId);
  let created = 0;

  for (const commit of commits) {
    if (!commit.sha) {
      continue;
    }

    // Compatibility with entries created before deterministic document ids.
    const existing = await ref
      .where("githubData.sha", "==", commit.sha.slice(0, 7))
      .limit(1)
      .get();
    if (!existing.empty) {
      continue;
    }

    const repoUrl = commit.repoUrl || `https://github.com/${commit.repo}`;
    const occurredAt = new Date(commit.date);
    if (Number.isNaN(occurredAt.getTime())) {
      continue;
    }
    const title = (commit.message || "").split("\n")[0]!.slice(0, 120);
    const result = await createWorkEntryIdempotent(builderId, commit.sha, {
      source: "github_commit",
      projectId: matchProject(repoUrl, projects),
      githubData: {
        sha: commit.sha.slice(0, 7),
        repoName: commit.repo,
        repoUrl,
        message: title,
      },
      title,
      visibility: "private",
      sourceRef: commit.sha,
      occurredAt,
    });
    if (result.created) {
      created++;
    }
  }

  return created;
}

// ── Create from GitHub releases ───────────────────────────────────

export async function createWorkEntriesFromReleases(
  builderId: string,
  releases: Array<{
    tag: string;
    name: string;
    date: string;
    repo: string;
    repoUrl?: string;
  }>,
  projects: Project[],
): Promise<number> {
  if (releases.length === 0) {
    return 0;
  }

  const ref = workEntriesRef(builderId);
  let created = 0;

  for (const release of releases) {
    // Compatibility with entries created before deterministic document ids.
    const existing = await ref
      .where("githubData.releaseTag", "==", release.tag)
      .where("githubData.repoName", "==", release.repo)
      .limit(1)
      .get();
    if (!existing.empty) {
      continue;
    }

    const repoUrl = release.repoUrl || `https://github.com/${release.repo}`;
    const occurredAt = new Date(release.date);
    if (Number.isNaN(occurredAt.getTime())) {
      continue;
    }
    const title = release.name || `Release ${release.tag}`;
    const sourceRef = `${release.repo}:${release.tag}`;
    const result = await createWorkEntryIdempotent(builderId, sourceRef, {
      source: "github_release",
      projectId: matchProject(repoUrl, projects),
      githubData: {
        repoName: release.repo,
        repoUrl,
        releaseTag: release.tag,
        releaseName: release.name,
      },
      title,
      visibility: "private",
      sourceRef,
      occurredAt,
    });
    if (result.created) {
      created++;
    }
  }

  return created;
}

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
 * an optional share `token`. A project shows if it is public, or its
 * `shareToken` matches the supplied token; a project the owner has hidden from
 * THEIR own record is always dropped. This is the single project-visibility
 * predicate the public surfaces share.
 */
export { resolveVisibleProjectIds } from "@/projects/visibility";

/**
 * The public work-log read-model — the ONE authoritative public reader.
 * Returns the builder's timeline as a single `WorkEntry[]`, newest first,
 * already filtered to (a) public entries and (b) entries whose linked project
 * is visible to this reader (unlinked entries always show). Milestone-grade
 * entries carry a `narrative`; there is no separate milestone store to union
 * since the storage convergence (WORK-SPEC §2.1).
 *
 * Pass either the resolved `visibleProjectIds` set, or the raw `projects` +
 * `token` and let the chokepoint resolve visibility. Either way the rule is
 * applied here and nowhere else.
 *
 * Degrades gracefully: a failed read (e.g. a Firestore index still building)
 * returns an empty log rather than throwing, matching the public surfaces'
 * existing tolerance.
 */
export async function getPublicWorkLog(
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
  }).catch(() => [] as WorkEntry[]);

  return entries
    .filter((e) => !e.projectId || visibleProjectIds.has(e.projectId))
    .sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime());
}

// ── Query work entries ────────────────────────────────────────────

export async function getWorkEntries(
  builderId: string,
  opts?: { limit?: number; projectId?: string; publicOnly?: boolean },
): Promise<WorkEntry[]> {
  let q = workEntriesRef(builderId).orderBy("createdAt", "desc");

  if (opts?.publicOnly) {
    q = q.where("visibility", "==", "public");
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
      document.data() as Record<string, unknown>,
    );
    return entry ? [entry] : [];
  });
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
 * history only when that participant deliberately marked the entry public.
 * Reads are always bounded to protect the participant fan-out.
 */
function boundedHistoryLimit(value: number | undefined): number {
  if (value === undefined || !Number.isFinite(value)) {
    return 50;
  }
  return Math.min(100, Math.max(1, Math.trunc(value)));
}

export async function getAuthorizedProjectWorkEntries(
  viewerUid: string,
  projectId: string,
  opts?: { limit?: number },
): Promise<WorkEntry[]> {
  const limit = boundedHistoryLimit(opts?.limit);
  const resolution = await resolveEditableProject(projectId, viewerUid);
  if (!resolution) {
    throw new Error("Project not found or caller lacks view authority");
  }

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
        ...(contributorId === viewerUid ? {} : { publicOnly: true }),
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

export async function updateWorkEntry(
  builderId: string,
  entryId: string,
  data: {
    title?: string;
    annotation?: string;
    visibility?: "public" | "private";
    projectId?: string | null;
  },
): Promise<void> {
  const updates: Record<string, unknown> = { ...data };
  if (data.projectId === null) {
    updates["projectId"] = FieldValue.delete();
  }

  const projectResolution = data.projectId
    ? await requireEditableProject(builderId, data.projectId)
    : undefined;

  await workEntriesRef(builderId).doc(entryId).update(updates);

  if (data.projectId) {
    await adminDb
      .collection("builders")
      .doc(projectResolution?.storageOwnerId ?? builderId)
      .collection("projects")
      .doc(data.projectId)
      .update({ lastActiveAt: FieldValue.serverTimestamp() });
  }
}

export async function deleteWorkEntry(
  builderId: string,
  entryId: string,
): Promise<void> {
  await workEntriesRef(builderId).doc(entryId).delete();
}

// ── Create manual work entry ──────────────────────────────────────

export async function createManualWorkEntry(
  builderId: string,
  data: {
    title: string;
    projectId?: string;
    annotation?: string;
    /** Who logged it. Defaults to a hand-typed entry; integrations pass their own. */
    source?: WorkEntrySource;
    visibility?: "public" | "private";
    sourceRef?: string;
    extractionConfidence?: WorkEntryExtractionConfidence;
    // Milestone-grade narrative + evidence (storage convergence): a work entry
    // MAY carry a shipped/learned/next reflection, a headline metric, and
    // evidence/photo links. When narrative is present it renders as a rich card.
    narrative?: { shipped: string; learned: string; next: string };
    metric?: {
      label: string;
      value: number;
      unit: "usd" | "count" | "percent";
    };
    evidenceLinks?: string[];
    photoUrls?: string[];
    agentDrafted?: boolean;
    /** Provider event time. Integrations must preserve this rather than ingest time. */
    occurredAt?: Date;
  },
): Promise<WorkEntry> {
  const projectResolution = data.projectId
    ? await requireEditableProject(builderId, data.projectId)
    : undefined;
  const now = new Date();
  const occurredAt = data.occurredAt ?? now;
  const source = data.source ?? "manual";
  const sourceRef = data.sourceRef?.trim() || undefined;
  // Write-trust by source (single policy, src/lib/writeTrust.ts): high-trust
  // sources (own GitHub / own agent / cli / mcp / hand-typed) keep their
  // requested visibility; future noisy nets (calendar/rss/webhook) fail closed
  // to a private, agent-drafted review draft. No schema change — trust rides on
  // visibility + agentDrafted, the existing draft→kept|discarded affordance.
  const trust = applyWriteTrust(source, data.visibility, data.agentDrafted);
  const entryData: Omit<
    WorkEntry,
    "id" | "builderId" | "dateKey" | "createdAt"
  > = {
    source,
    projectId: data.projectId,
    extractionConfidence: data.extractionConfidence ?? "medium",
    title: data.title,
    annotation: data.annotation,
    visibility: trust.visibility,
    narrative: data.narrative,
    metric: data.metric,
    evidenceLinks: data.evidenceLinks,
    photoUrls: data.photoUrls,
    sourceRef,
    agentDrafted: trust.agentDrafted,
    occurredAt,
  };

  const entry: Omit<WorkEntry, "id"> = {
    builderId,
    ...entryData,
    dateKey: toDateKey(occurredAt),
    createdAt: now,
  };

  let entryId: string;
  if (sourceRef) {
    const result = await createWorkEntryIdempotent(
      builderId,
      sourceRef,
      entryData,
    );
    entryId = result.id;
    if (!result.created) {
      const existing = await workEntriesRef(builderId).doc(entryId).get();
      if (!existing.exists) {
        throw new Error("Idempotent WorkEntry was not found after duplicate");
      }
      return hydrateWorkEntry(
        builderId,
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
    const ref = await workEntriesRef(builderId).add(payload);
    entryId = ref.id;
  }

  // Update project lastActiveAt when entry is linked to a project
  if (data.projectId) {
    const projectRef = adminDb
      .collection("builders")
      .doc(projectResolution?.storageOwnerId ?? builderId)
      .collection("projects")
      .doc(data.projectId);
    await projectRef.update({ lastActiveAt: FieldValue.serverTimestamp() });
  }

  return { id: entryId, ...entry };
}

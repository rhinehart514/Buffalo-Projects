// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// WORK ENTRY SERVICE
// CRUD for auto-logged (GitHub) and manual work entries.
// Storage: builders/{uid}/workEntries/{entryId}
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { FieldValue } from "firebase-admin/firestore";

import { publishAgentWrite } from "@/lib/presenceBus";
import { applyWriteTrust, isAgentSourced } from "@/lib/writeTrust";
import { adminDb } from "@/services/firebaseAdmin";
import { workEntryId } from "@/services/normalizers/ids";
import { resolveEditableProject } from "@/services/projectService";
import { createRawWorkEventIdempotent } from "@/services/rawWorkEventService";
import type {
  Project,
  RawWorkEventSource,
  WorkEntry,
  WorkEntryContributionStatus,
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

function rawSourceForWorkEntry(source: WorkEntrySource): RawWorkEventSource {
  if (source === "github_commit") {
    return "github_commit";
  }
  if (source === "github_release") {
    return "github_release";
  }
  if (source === "cli") {
    return "cli_push";
  }
  if (source === "mcp" || source === "agent") {
    return "mcp_call";
  }
  return "manual";
}

function rawSourceRefForManualEntry(
  source: WorkEntrySource,
  data: { title: string; projectId?: string; sourceRef?: string },
  now: Date,
): string {
  if (data.sourceRef?.trim()) {
    return data.sourceRef.trim();
  }
  const minute = Math.floor(now.getTime() / 60_000);
  return `${source}:${data.projectId ?? "unlinked"}:${data.title.trim()}:${minute}`;
}

function hydrateWorkEntry(id: string, raw: Record<string, unknown>): WorkEntry {
  const occurredAt = raw["occurredAt"] as { toDate?: () => Date } | undefined;
  const createdAt = raw["createdAt"] as { toDate?: () => Date } | undefined;
  return {
    id,
    ...raw,
    occurredAt: occurredAt?.toDate?.() ?? new Date(),
    createdAt: createdAt?.toDate?.() ?? new Date(),
  } as WorkEntry;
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
  // Ownership invariant (see createManualWorkEntry): Project XOR
  // ExternalProjectRef, never both.
  if (data.projectId && data.externalProjectRefId) {
    throw new Error(
      "A work entry cannot set both projectId and externalProjectRefId — it is owned to a Project XOR contributed to an ExternalProjectRef.",
    );
  }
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
    const rawEvent = await createRawWorkEventIdempotent(builderId, {
      source: "github_commit",
      sourceRef: commit.sha,
      projectId: matchProject(repoUrl, projects),
      rawTitle: title,
      rawSummary: commit.message,
      rawUrl: repoUrl,
      occurredAt,
      extractionStatus: "extracted",
      providerData: {
        repo: commit.repo,
        repoUrl,
        sha: commit.sha,
        message: commit.message,
      },
    });

    const result = await createWorkEntryIdempotent(builderId, commit.sha, {
      source: "github_commit",
      projectId: matchProject(repoUrl, projects),
      rawEventIds: [rawEvent.id],
      githubData: {
        sha: commit.sha.slice(0, 7),
        repoName: commit.repo,
        repoUrl,
        message: title,
      },
      title,
      visibility: "private",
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
    const rawEvent = await createRawWorkEventIdempotent(builderId, {
      source: "github_release",
      sourceRef: `${release.repo}:${release.tag}`,
      projectId: matchProject(repoUrl, projects),
      rawTitle: title,
      rawUrl: repoUrl,
      occurredAt,
      extractionStatus: "extracted",
      providerData: {
        repo: release.repo,
        repoUrl,
        tag: release.tag,
        name: release.name,
      },
    });

    const sourceRef = `${release.repo}:${release.tag}`;
    const result = await createWorkEntryIdempotent(builderId, sourceRef, {
      source: "github_release",
      projectId: matchProject(repoUrl, projects),
      rawEventIds: [rawEvent.id],
      githubData: {
        repoName: release.repo,
        repoUrl,
        releaseTag: release.tag,
        releaseName: release.name,
      },
      title,
      visibility: "private",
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
export function resolveVisibleProjectIds(
  builderId: string,
  projects: Project[],
  token?: string,
): Set<string> {
  return new Set(
    projects
      .filter((p) => {
        const visible =
          p.privacy === "public" || Boolean(token && p.shareToken === token);
        const hiddenByOwner = (p.ownerPageHidden ?? []).includes(builderId);
        return visible && !hiddenByOwner;
      })
      .map((p) => p.id),
  );
}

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
  if (opts?.limit) {
    q = q.limit(opts.limit);
  }

  const snap = await q.get();
  return snap.docs.map((d) =>
    hydrateWorkEntry(d.id, d.data() as Record<string, unknown>),
  );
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
    rawEventSource?: RawWorkEventSource;
    rawTitle?: string;
    rawSummary?: string;
    rawUrl?: string;
    providerData?: Record<string, unknown>;
    externalProjectRefId?: string;
    contributionRequestId?: string;
    contributionStatus?: WorkEntryContributionStatus;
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
  // Ownership invariant (mirrors the schema's superRefine, enforced here as
  // defense in depth at the write path): an entry is EITHER owned to one of the
  // builder's own Projects (`projectId`) XOR contributed to an
  // ExternalProjectRef (`externalProjectRefId`) — never both.
  if (data.projectId && data.externalProjectRefId) {
    throw new Error(
      "A work entry cannot set both projectId and externalProjectRefId — it is owned to a Project XOR contributed to an ExternalProjectRef.",
    );
  }
  const projectResolution = data.projectId
    ? await requireEditableProject(builderId, data.projectId)
    : undefined;
  const now = new Date();
  const occurredAt = data.occurredAt ?? now;
  const source = data.source ?? "manual";
  // Write-trust by source (single policy, src/lib/writeTrust.ts): high-trust
  // sources (own GitHub / own agent / cli / mcp / hand-typed) keep their
  // requested visibility; future noisy nets (calendar/rss/webhook) fail closed
  // to a private, agent-drafted review draft. No schema change — trust rides on
  // visibility + agentDrafted, the existing draft→kept|discarded affordance.
  const trust = applyWriteTrust(source, data.visibility, data.agentDrafted);
  const rawEvent = await createRawWorkEventIdempotent(builderId, {
    source: data.rawEventSource ?? rawSourceForWorkEntry(source),
    sourceRef: rawSourceRefForManualEntry(source, data, now),
    projectId: data.projectId,
    externalProjectRefId: data.externalProjectRefId,
    contributionRequestId: data.contributionRequestId,
    rawTitle: data.rawTitle ?? data.title,
    rawSummary: data.rawSummary ?? data.annotation,
    rawUrl: data.rawUrl,
    providerData: data.providerData,
    occurredAt,
    extractionStatus: "extracted",
  });

  if (!rawEvent.created) {
    const existing = await workEntriesRef(builderId)
      .where("rawEventIds", "array-contains", rawEvent.id)
      .limit(1)
      .get();
    if (!existing.empty) {
      const doc = existing.docs[0]!;
      return hydrateWorkEntry(doc.id, doc.data() as Record<string, unknown>);
    }
  }

  const entry: Omit<WorkEntry, "id"> = {
    builderId,
    source,
    projectId: data.projectId,
    rawEventIds: [rawEvent.id],
    externalProjectRefId: data.externalProjectRefId,
    contributionRequestId: data.contributionRequestId,
    contributionStatus: data.contributionStatus ?? "owned",
    extractionConfidence: data.extractionConfidence ?? "medium",
    title: data.title,
    annotation: data.annotation,
    visibility: trust.visibility,
    dateKey: toDateKey(occurredAt),
    narrative: data.narrative,
    metric: data.metric,
    evidenceLinks: data.evidenceLinks,
    photoUrls: data.photoUrls,
    sourceRef: data.sourceRef,
    agentDrafted: trust.agentDrafted,
    occurredAt,
    createdAt: now,
  };

  // Strip undefined fields — Firestore rejects them.
  const payload: Record<string, unknown> = {
    ...entry,
    occurredAt,
    createdAt: FieldValue.serverTimestamp(),
  };
  Object.keys(payload).forEach((k) => {
    if (payload[k] === undefined) {
      delete payload[k];
    }
  });
  const ref = await workEntriesRef(builderId).add(payload);

  // Update project lastActiveAt when entry is linked to a project
  if (data.projectId) {
    const projectRef = adminDb
      .collection("builders")
      .doc(projectResolution?.storageOwnerId ?? builderId)
      .collection("projects")
      .doc(data.projectId);
    await projectRef.update({ lastActiveAt: FieldValue.serverTimestamp() });
  }

  // Ambient agent presence (the moat surface): publish ONLY on a real, brand-new
  // agent-sourced write. This point is past the idempotent no-op early return
  // above (a duplicate `rawEvent` returns the existing entry and never reaches
  // here), so we never fire on a no-op. We also gate on `isAgentSourced` so a
  // human "manual" edit publishes nothing — presence means an agent really
  // wrote, never a person hand-editing. Honest: no event = no agent activity.
  if (isAgentSourced(source, trust.agentDrafted)) {
    await publishAgentWrite(builderId, {
      ...(data.projectId ? { projectId: data.projectId } : {}),
      entryId: ref.id,
      title: data.title,
      source,
      at: now.getTime(),
    });
  }

  return { id: ref.id, ...entry };
}

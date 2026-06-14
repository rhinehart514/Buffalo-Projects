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

    // Dedup by SHA
    const existing = await ref
      .where("githubData.sha", "==", commit.sha.slice(0, 7))
      .limit(1)
      .get();
    if (!existing.empty) {
      continue;
    }

    const repoUrl = commit.repoUrl || `https://github.com/${commit.repo}`;
    const occurredAt = new Date(commit.date);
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

    const entry: Omit<WorkEntry, "id"> = {
      builderId,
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
      visibility: "public",
      dateKey: toDateKey(occurredAt),
      occurredAt,
      createdAt: new Date(),
    };

    await ref.add({
      ...entry,
      occurredAt: FieldValue.serverTimestamp(),
      createdAt: FieldValue.serverTimestamp(),
    });
    created++;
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
    // Dedup by tag + repo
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

    const entry: Omit<WorkEntry, "id"> = {
      builderId,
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
      visibility: "public",
      dateKey: toDateKey(occurredAt),
      occurredAt,
      createdAt: new Date(),
    };

    await ref.add({
      ...entry,
      occurredAt: FieldValue.serverTimestamp(),
      createdAt: FieldValue.serverTimestamp(),
    });
    created++;
  }

  return created;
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

  await workEntriesRef(builderId).doc(entryId).update(updates);

  if (data.projectId) {
    await adminDb
      .collection("builders")
      .doc(builderId)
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
  },
): Promise<WorkEntry> {
  const now = new Date();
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
    occurredAt: now,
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
    dateKey: toDateKey(now),
    narrative: data.narrative,
    metric: data.metric,
    evidenceLinks: data.evidenceLinks,
    photoUrls: data.photoUrls,
    sourceRef: data.sourceRef,
    agentDrafted: trust.agentDrafted,
    occurredAt: now,
    createdAt: now,
  };

  // Strip undefined fields — Firestore rejects them.
  const payload: Record<string, unknown> = {
    ...entry,
    occurredAt: FieldValue.serverTimestamp(),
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
      .doc(builderId)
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

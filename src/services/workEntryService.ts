// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// WORK ENTRY SERVICE
// CRUD for auto-logged (GitHub, GBP, LinkedIn) and manual work entries
// Storage: builders/{uid}/workEntries/{entryId}
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { FieldValue } from "firebase-admin/firestore";

import { adminDb } from "@/services/firebaseAdmin";
import { workEntryId } from "@/services/normalizers/ids";
import type { Project, WorkEntry } from "@/types/accelerator";

function workEntriesRef(builderId: string) {
  return adminDb
    .collection("builders")
    .doc(builderId)
    .collection("workEntries");
}

function toDateKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function matchProject(
  repoUrl: string,
  projects: Project[],
): string | undefined {
  const normalized = repoUrl.replace(/\/$/, "").toLowerCase();
  return projects.find(
    (p) => p.githubRepoUrl?.replace(/\/$/, "").toLowerCase() === normalized,
  )?.id;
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

    const entry: Omit<WorkEntry, "id"> = {
      builderId,
      source: "github_commit",
      projectId: matchProject(repoUrl, projects),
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

    const entry: Omit<WorkEntry, "id"> = {
      builderId,
      source: "github_release",
      projectId: matchProject(repoUrl, projects),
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

// ── Create from GBP reviews ──────────────────────────────────────

export async function createWorkEntriesFromReviews(
  builderId: string,
  reviews: Array<{
    reviewId: string;
    reviewerName: string;
    starRating: number;
    comment: string;
    createTime: string;
  }>,
): Promise<number> {
  if (reviews.length === 0) {
    return 0;
  }

  const ref = workEntriesRef(builderId);
  let created = 0;

  for (const review of reviews) {
    if (!review.reviewId) {
      continue;
    }

    // Dedup by reviewId
    const existing = await ref
      .where("gbpData.reviewId", "==", review.reviewId)
      .limit(1)
      .get();
    if (!existing.empty) {
      continue;
    }

    const occurredAt = new Date(review.createTime);
    const stars = "\u2605".repeat(review.starRating);
    const title = `${stars} Review from ${review.reviewerName}`;

    const entry: Omit<WorkEntry, "id"> = {
      builderId,
      source: "gbp_review",
      gbpData: {
        reviewId: review.reviewId,
        reviewerName: review.reviewerName,
        starRating: review.starRating,
      },
      title: title.slice(0, 120),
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

// ── Create GBP milestone entry ──────────────────────────────────

export async function createGBPMilestoneEntry(
  builderId: string,
  milestoneType: "review_count" | "rating_change" | "performance",
  milestoneValue: string,
  title: string,
): Promise<WorkEntry> {
  const now = new Date();
  const entry: Omit<WorkEntry, "id"> = {
    builderId,
    source: "gbp_milestone",
    gbpData: {
      milestoneType,
      milestoneValue,
    },
    title,
    visibility: "public",
    dateKey: toDateKey(now),
    occurredAt: now,
    createdAt: now,
  };

  const ref = await workEntriesRef(builderId).add({
    ...entry,
    occurredAt: FieldValue.serverTimestamp(),
    createdAt: FieldValue.serverTimestamp(),
  });

  return { id: ref.id, ...entry };
}

// ── Create from LinkedIn import ─────────────────────────────────

export async function createWorkEntriesFromLinkedInPositions(
  builderId: string,
  positions: Array<{
    title: string;
    company: string;
    startDate?: string;
    endDate?: string;
    description?: string;
  }>,
): Promise<number> {
  if (positions.length === 0) {
    return 0;
  }

  const ref = workEntriesRef(builderId);
  let created = 0;

  for (const position of positions) {
    // Dedup by title + company combination
    const existing = await ref
      .where("source", "==", "linkedin_import")
      .where("title", "==", `${position.title} at ${position.company}`)
      .limit(1)
      .get();
    if (!existing.empty) {
      continue;
    }

    const occurredAt = position.startDate
      ? new Date(position.startDate)
      : new Date();
    const title = `${position.title} at ${position.company}`;

    const entry: Omit<WorkEntry, "id"> = {
      builderId,
      source: "linkedin_import",
      linkedinData: {
        importSource: "zip",
      },
      title: title.slice(0, 120),
      annotation: position.description?.slice(0, 500),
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

// ── Create LinkedIn post entry ──────────────────────────────────

export async function createLinkedInPostEntry(
  builderId: string,
  postUrl: string,
  postText: string,
): Promise<WorkEntry> {
  const now = new Date();
  const title = postText.slice(0, 120);

  const entry: Omit<WorkEntry, "id"> = {
    builderId,
    source: "linkedin_post",
    linkedinData: {
      postUrl,
    },
    title: `Shared on LinkedIn: ${title}`,
    visibility: "public",
    dateKey: toDateKey(now),
    occurredAt: now,
    createdAt: now,
  };

  const ref = await workEntriesRef(builderId).add({
    ...entry,
    occurredAt: FieldValue.serverTimestamp(),
    createdAt: FieldValue.serverTimestamp(),
  });

  return { id: ref.id, ...entry };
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
  return snap.docs.map((d) => {
    const raw = d.data() as Record<string, unknown>;
    const occurredAt = raw["occurredAt"] as { toDate?: () => Date } | undefined;
    const createdAt = raw["createdAt"] as { toDate?: () => Date } | undefined;
    return {
      id: d.id,
      ...raw,
      occurredAt: occurredAt?.toDate?.() ?? new Date(),
      createdAt: createdAt?.toDate?.() ?? new Date(),
    } as WorkEntry;
  });
}

// ── Update work entry ─────────────────────────────────────────────

export async function updateWorkEntry(
  builderId: string,
  entryId: string,
  data: { annotation?: string; visibility?: "public" | "private" },
): Promise<void> {
  await workEntriesRef(builderId).doc(entryId).update(data);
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
  data: { title: string; projectId?: string; annotation?: string },
): Promise<WorkEntry> {
  const now = new Date();
  const entry: Omit<WorkEntry, "id"> = {
    builderId,
    source: "manual",
    projectId: data.projectId,
    title: data.title,
    annotation: data.annotation,
    visibility: "public",
    dateKey: toDateKey(now),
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

  return { id: ref.id, ...entry };
}

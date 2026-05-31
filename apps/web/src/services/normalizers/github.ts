// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// GITHUB NORMALIZER
// Consumes raw GitHub webhook payloads from the `evidence.normalize` queue
// and produces WorkEntry rows + optional Coach draft triggers.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { getBuilderProjects, updateBuilder } from "@/services/domainService";
import { adminDb } from "@/services/firebaseAdmin";
import { createMilestoneIdempotent } from "@/services/milestoneService";
import { externalMilestoneId } from "@/services/normalizers/ids";
import { enqueue } from "@/services/queue";
import { createRawWorkEventIdempotent } from "@/services/rawWorkEventService";
import { createWorkEntryIdempotent } from "@/services/workEntryService";
import type { Project } from "@/types/domain";
import { logger } from "@/utils/logger";

export interface GitHubNormalizePayload {
  event: string;
  deliveryId: string;
  body: GitHubWebhookBody;
}

export interface GitHubWebhookBody {
  sender?: { login?: string };
  repository?: { html_url?: string; name?: string };
  deployment_status?: { state?: string };
  release?: {
    id?: number;
    tag_name?: string;
    name?: string;
    html_url?: string;
    created_at?: string;
    published_at?: string;
  };
  commits?: Array<{
    id?: string;
    message?: string;
    timestamp?: string;
    url?: string;
  }>;
}

export interface NormalizeResult {
  status: "ok" | "skipped";
  skipReason?: string;
  workEntryIds: string[];
  milestoneIds: string[];
}

const MILESTONE_TAG_RE = /\[(log|ship|launch|shipped|launched)\]/i;

export async function normalizeGitHub(
  payload: GitHubNormalizePayload,
): Promise<NormalizeResult> {
  const { event, body } = payload;
  const senderLogin = body.sender?.login;
  if (!senderLogin) {
    return {
      status: "skipped",
      skipReason: "no-sender",
      workEntryIds: [],
      milestoneIds: [],
    };
  }

  const builderSnap = await adminDb
    .collection("builders")
    .where("githubUsername", "==", senderLogin)
    .limit(1)
    .get();

  if (builderSnap.empty) {
    return {
      status: "skipped",
      skipReason: "builder-not-found",
      workEntryIds: [],
      milestoneIds: [],
    };
  }
  const builderId = builderSnap.docs[0]!.id;
  const projects = await getBuilderProjects(builderId);

  if (event === "push") {
    return handlePush(builderId, payload.deliveryId, body, projects);
  }
  if (event === "release") {
    return handleRelease(builderId, payload.deliveryId, body, projects);
  }
  if (event === "deployment_status") {
    return handleDeploymentStatus(builderId, body);
  }
  return {
    status: "skipped",
    skipReason: `unhandled-event:${event}`,
    workEntryIds: [],
    milestoneIds: [],
  };
}

async function handlePush(
  builderId: string,
  deliveryId: string,
  body: GitHubWebhookBody,
  projects: Project[],
): Promise<NormalizeResult> {
  const commits = body.commits ?? [];
  const repoUrl = body.repository?.html_url ?? "";
  const repoName = body.repository?.name ?? "";
  const projectId = matchProject(repoUrl, projects);

  // lastActiveAt + repo URL update (best-effort).
  await updateBuilder(builderId, {
    ...(repoUrl ? { githubRepoUrl: repoUrl } : {}),
  }).catch(() => {
    /* non-fatal */
  });
  await createRawWorkEventIdempotent(builderId, {
    source: "github_push",
    sourceRef: `delivery:${deliveryId}`,
    rawTitle: repoName ? `Push to ${repoName}` : "GitHub push",
    rawUrl: repoUrl,
    extractionStatus: "extracted",
    providerData: {
      deliveryId,
      repoName,
      repoUrl,
      sender: body.sender?.login,
      commitCount: commits.length,
    },
  });

  const workEntryIds: string[] = [];
  const milestoneIds: string[] = [];
  const coachTargets: Array<{ workEntryId: string; reason: string }> = [];
  const milestoneCandidates: Array<{
    commitId: string;
    rawMessage: string;
    occurredAt: Date;
  }> = [];

  for (const commit of commits) {
    if (!commit.id) {
      continue;
    }
    const message = (commit.message ?? "").split("\n")[0]!.slice(0, 120);
    const occurredAt = commit.timestamp
      ? new Date(commit.timestamp)
      : new Date();
    const rawEvent = await createRawWorkEventIdempotent(builderId, {
      source: "github_commit",
      sourceRef: commit.id,
      ...(projectId ? { projectId } : {}),
      rawTitle: message,
      rawSummary: commit.message ?? "",
      rawUrl: commit.url ?? repoUrl,
      occurredAt,
      extractionStatus: "extracted",
      providerData: {
        deliveryId,
        repoName,
        repoUrl,
        sha: commit.id,
        message: commit.message ?? "",
      },
    });
    const result = await createWorkEntryIdempotent(builderId, commit.id, {
      source: "github_commit",
      ...(projectId ? { projectId } : {}),
      rawEventIds: [rawEvent.id],
      githubData: {
        sha: commit.id.slice(0, 7),
        repoName,
        repoUrl,
        message,
      },
      title: message,
      visibility: "public",
      occurredAt,
    });
    if (result.created) {
      workEntryIds.push(result.id);
      if (MILESTONE_TAG_RE.test(commit.message ?? "")) {
        coachTargets.push({ workEntryId: result.id, reason: "tagged-commit" });
        milestoneCandidates.push({
          commitId: commit.id,
          rawMessage: commit.message ?? "",
          occurredAt,
        });
      }
    }
  }

  for (const target of coachTargets) {
    await enqueue("agent.coach.draft", {
      builderId,
      source: "github_commit",
      workEntryId: target.workEntryId,
      reason: target.reason,
    });
  }

  // Auto-publish a milestone for the matched project so the public
  // work record (/b/[handle]) reflects the [ship]/[log]/[launch] commit
  // without the builder ever opening a tab. Deterministic id keeps this
  // safe under webhook re-delivery.
  if (projectId && milestoneCandidates.length > 0) {
    for (const candidate of milestoneCandidates) {
      const id = externalMilestoneId(builderId, "github", candidate.commitId);
      try {
        const result = await createMilestoneIdempotent(builderId, id, {
          shipped: milestoneTitleFromCommit(candidate.rawMessage),
          learned: "",
          next: "",
          projectId,
          source: "github",
          sourceRef: candidate.commitId,
        });
        if (result.created) {
          milestoneIds.push(result.id);
        }
      } catch (error) {
        logger.error("Failed to create commit-tagged milestone", {
          builderId,
          projectId,
          commitId: candidate.commitId,
          error,
        });
      }
    }
  }

  return { status: "ok", workEntryIds, milestoneIds };
}

async function handleRelease(
  builderId: string,
  deliveryId: string,
  body: GitHubWebhookBody,
  projects: Project[],
): Promise<NormalizeResult> {
  const release = body.release;
  if (!release?.id || !release.tag_name) {
    return {
      status: "skipped",
      skipReason: "malformed-release",
      workEntryIds: [],
      milestoneIds: [],
    };
  }
  const repoUrl = body.repository?.html_url ?? "";
  const repoName = body.repository?.name ?? "";
  const projectId = matchProject(repoUrl, projects);
  const occurredAt = release.published_at
    ? new Date(release.published_at)
    : release.created_at
      ? new Date(release.created_at)
      : new Date();
  const title = release.name || `Release ${release.tag_name}`;
  const rawEvent = await createRawWorkEventIdempotent(builderId, {
    source: "github_release",
    sourceRef: `release:${release.id}`,
    ...(projectId ? { projectId } : {}),
    rawTitle: title,
    rawUrl: release.html_url ?? repoUrl,
    occurredAt,
    extractionStatus: "extracted",
    providerData: {
      deliveryId,
      repoName,
      repoUrl,
      releaseId: release.id,
      tag: release.tag_name,
      name: release.name ?? release.tag_name,
    },
  });

  const result = await createWorkEntryIdempotent(
    builderId,
    `release:${release.id}`,
    {
      source: "github_release",
      ...(projectId ? { projectId } : {}),
      rawEventIds: [rawEvent.id],
      githubData: {
        repoName,
        repoUrl,
        releaseTag: release.tag_name,
        releaseName: release.name ?? release.tag_name,
      },
      title: title.slice(0, 120),
      visibility: "public",
      occurredAt,
    },
  );

  if (result.created) {
    // Releases always promote — they're explicit ships.
    await enqueue("agent.coach.draft", {
      builderId,
      source: "github_release",
      workEntryId: result.id,
      reason: "release",
    });
    return {
      status: "ok",
      workEntryIds: [result.id],
      milestoneIds: [],
    };
  }
  return {
    status: "skipped",
    skipReason: "duplicate-release",
    workEntryIds: [],
    milestoneIds: [],
  };
}

async function handleDeploymentStatus(
  builderId: string,
  body: GitHubWebhookBody,
): Promise<NormalizeResult> {
  const state = body.deployment_status?.state;
  if (state === "success") {
    await updateBuilder(builderId, {
      projectUrlStatus: "live" as const,
      projectUrlLastChecked: new Date(),
    });
  } else if (state === "failure" || state === "error") {
    await updateBuilder(builderId, {
      projectUrlStatus: "down" as const,
      projectUrlLastChecked: new Date(),
    });
  }
  return { status: "ok", workEntryIds: [], milestoneIds: [] };
}

function matchProject(
  repoUrl: string,
  projects: Project[],
): string | undefined {
  if (!repoUrl) {
    return undefined;
  }
  const normalized = repoUrl.replace(/\/$/, "").toLowerCase();
  return projects.find(
    (p) => p.githubRepoUrl?.replace(/\/$/, "").toLowerCase() === normalized,
  )?.id;
}

function milestoneTitleFromCommit(message: string): string {
  const firstLine = message.split("\n")[0] ?? "";
  const stripped = firstLine.replace(MILESTONE_TAG_RE, "").trim();
  return (stripped || firstLine.trim() || "Shipped").slice(0, 120);
}

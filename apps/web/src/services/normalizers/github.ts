// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// GITHUB NORMALIZER
// Consumes raw GitHub webhook payloads from the `evidence.normalize` queue
// and produces WorkEntry rows + optional Coach draft triggers.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { getBuilderProjects, updateBuilder } from "@/services/domainService";
import { adminDb } from "@/services/firebaseAdmin";
import {
  mapIssueToEntry,
  mapPullRequestToEntry,
  repoFullNameFromRepository,
  type RichIssue,
  type RichPullRequest,
} from "@/services/githubRichnessService";
import { enqueue } from "@/services/queue";
import { createRawWorkEventIdempotent } from "@/services/rawWorkEventService";
import { createWorkEntryIdempotent } from "@/services/workEntryService";
import type { Project } from "@/types/domain";

export interface GitHubNormalizePayload {
  event: string;
  deliveryId: string;
  body: GitHubWebhookBody;
}

export interface GitHubWebhookBody {
  sender?: { login?: string };
  repository?: { html_url?: string; name?: string; full_name?: string };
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
  // pull_request event
  action?: string;
  pull_request?: {
    number?: number;
    title?: string;
    html_url?: string;
    merged?: boolean;
    merged_at?: string | null;
  };
  // issues event
  issue?: {
    number?: number;
    title?: string;
    html_url?: string;
    state?: string;
    created_at?: string;
    closed_at?: string | null;
    // present on PRs surfaced through the issues API; lets us skip them
    pull_request?: unknown;
  };
}

export interface NormalizeResult {
  status: "ok" | "skipped";
  skipReason?: string;
  workEntryIds: string[];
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
    };
  }
  const builderDoc = builderSnap.docs[0]!;
  const builderId = builderDoc.id;
  const builder = builderDoc.data() as {
    githubAutoLog?: boolean;
    githubSyncRepos?: string[];
  };

  // Webhook installation alone is not publication consent. Entry-producing
  // events require the existing auto-log opt-in and selected-repo policy.
  if (event !== "deployment_status") {
    if (builder.githubAutoLog !== true) {
      return {
        status: "skipped",
        skipReason: "auto-log-disabled",
        workEntryIds: [],
      };
    }
    const repoUrl =
      body.repository?.html_url ?? body.repository?.full_name ?? "";
    if (!repoAllowed(repoUrl, builder.githubSyncRepos)) {
      return {
        status: "skipped",
        skipReason: "repo-not-selected",
        workEntryIds: [],
      };
    }
  }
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
  if (event === "pull_request") {
    return handlePullRequest(builderId, body, projects);
  }
  if (event === "issues") {
    return handleIssues(builderId, body, projects);
  }
  return {
    status: "skipped",
    skipReason: `unhandled-event:${event}`,
    workEntryIds: [],
  };
}

/**
 * pull_request event. We record only MERGED PRs (action "closed" with
 * pull_request.merged true) — a merged PR is shipped work; an opened or
 * abandoned one is not. Faithful: title = PR title, occurredAt = merged_at.
 * Idempotent on the PR ref so re-delivery is a noop.
 */
async function handlePullRequest(
  builderId: string,
  body: GitHubWebhookBody,
  projects: Project[],
): Promise<NormalizeResult> {
  const pr = body.pull_request;
  const repoFullName = repoFullNameFromRepository(body.repository);
  if (!pr || pr.number == null || !repoFullName) {
    return { status: "skipped", skipReason: "malformed-pr", workEntryIds: [] };
  }
  // Only act on the merge. Opened/edited/synchronize carry no shipped signal.
  if (body.action !== "closed" || !pr.merged || !pr.merged_at) {
    return { status: "skipped", skipReason: "pr-not-merged", workEntryIds: [] };
  }

  const rich: RichPullRequest = {
    number: pr.number,
    title: pr.title ?? "",
    repoFullName,
    repoName: repoFullName.split("/").pop() ?? repoFullName,
    repoUrl: `https://github.com/${repoFullName}`,
    htmlUrl: pr.html_url ?? `https://github.com/${repoFullName}`,
    mergedAt: pr.merged_at,
  };
  const mapped = mapPullRequestToEntry(rich, projects);
  if (!mapped) {
    return { status: "skipped", skipReason: "malformed-pr", workEntryIds: [] };
  }

  const rawEvent = await createRawWorkEventIdempotent(builderId, {
    // RawWorkEventSource has no pr/issue value yet (owned by domain.ts); use
    // the github_commit ledger bucket so PR activity still groups under
    // "github" telemetry without inventing an enum value here.
    source: "github_commit",
    sourceRef: mapped.sourceRef,
    ...(mapped.input.projectId ? { projectId: mapped.input.projectId } : {}),
    rawTitle: mapped.input.title,
    rawUrl: rich.htmlUrl,
    occurredAt: mapped.input.occurredAt,
    extractionStatus: "extracted",
    providerData: {
      repoName: rich.repoName,
      repoUrl: rich.repoUrl,
      prNumber: rich.number,
      htmlUrl: rich.htmlUrl,
    },
  });

  const result = await createWorkEntryIdempotent(builderId, mapped.sourceRef, {
    ...mapped.input,
    rawEventIds: [rawEvent.id],
  });
  return result.created
    ? { status: "ok", workEntryIds: [result.id] }
    : { status: "skipped", skipReason: "duplicate-pr", workEntryIds: [] };
}

/**
 * issues event. Records the open and the close as distinct shipped signals
 * (opened = scoped work, closed = resolved work). Faithful: title = issue
 * title, occurredAt = created_at (opened) / closed_at (closed). Idempotent on a
 * per-action ref so the open and the close don't collide.
 */
async function handleIssues(
  builderId: string,
  body: GitHubWebhookBody,
  projects: Project[],
): Promise<NormalizeResult> {
  const issue = body.issue;
  const repoFullName = repoFullNameFromRepository(body.repository);
  if (!issue || issue.number == null || !repoFullName) {
    return {
      status: "skipped",
      skipReason: "malformed-issue",
      workEntryIds: [],
    };
  }
  // Issues API can surface PRs; skip those — PRs flow through pull_request.
  if (issue.pull_request) {
    return { status: "skipped", skipReason: "issue-is-pr", workEntryIds: [] };
  }
  if (body.action !== "opened" && body.action !== "closed") {
    return {
      status: "skipped",
      skipReason: `issue-action:${body.action}`,
      workEntryIds: [],
    };
  }

  const state: "opened" | "closed" =
    body.action === "closed" ? "closed" : "opened";
  const occurredAt =
    state === "closed"
      ? (issue.closed_at ?? issue.created_at)
      : issue.created_at;
  if (!occurredAt) {
    return {
      status: "skipped",
      skipReason: "malformed-issue",
      workEntryIds: [],
    };
  }

  const rich: RichIssue = {
    number: issue.number,
    title: issue.title ?? "",
    repoFullName,
    repoName: repoFullName.split("/").pop() ?? repoFullName,
    repoUrl: `https://github.com/${repoFullName}`,
    htmlUrl: issue.html_url ?? `https://github.com/${repoFullName}`,
    state,
    occurredAt,
  };
  const mapped = mapIssueToEntry(rich, projects);
  if (!mapped) {
    return {
      status: "skipped",
      skipReason: "malformed-issue",
      workEntryIds: [],
    };
  }
  // The open and the close are distinct events on the same issue; key the ref
  // by action so both can land without one clobbering the other.
  const sourceRef = `${mapped.sourceRef}:${state}`;

  const rawEvent = await createRawWorkEventIdempotent(builderId, {
    source: "github_commit",
    sourceRef,
    ...(mapped.input.projectId ? { projectId: mapped.input.projectId } : {}),
    rawTitle: mapped.input.title,
    rawUrl: rich.htmlUrl,
    occurredAt: mapped.input.occurredAt,
    extractionStatus: "extracted",
    providerData: {
      repoName: rich.repoName,
      repoUrl: rich.repoUrl,
      issueNumber: rich.number,
      state,
      htmlUrl: rich.htmlUrl,
    },
  });

  const result = await createWorkEntryIdempotent(builderId, sourceRef, {
    ...mapped.input,
    sourceRef,
    rawEventIds: [rawEvent.id],
  });
  return result.created
    ? { status: "ok", workEntryIds: [result.id] }
    : { status: "skipped", skipReason: "duplicate-issue", workEntryIds: [] };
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
  const coachTargets: Array<{ workEntryId: string; reason: string }> = [];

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
    const isMilestone = MILESTONE_TAG_RE.test(commit.message ?? "");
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
      visibility: "private",
      // A [ship]/[log]/[launch] commit is a milestone-grade entry: the shipped
      // narrative rides on the work entry itself (storage convergence) rather
      // than creating a separate milestone record. The deterministic work-entry
      // id (from the commit sha) keeps this safe under webhook re-delivery.
      ...(isMilestone
        ? {
            narrative: {
              shipped: milestoneTitleFromCommit(commit.message ?? ""),
              learned: "",
              next: "",
            },
            sourceRef: commit.id,
          }
        : {}),
      occurredAt,
    });
    if (result.created) {
      workEntryIds.push(result.id);
      if (isMilestone) {
        coachTargets.push({ workEntryId: result.id, reason: "tagged-commit" });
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

  return { status: "ok", workEntryIds };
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
      visibility: "private",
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
    };
  }
  return {
    status: "skipped",
    skipReason: "duplicate-release",
    workEntryIds: [],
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
  return { status: "ok", workEntryIds: [] };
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

function repoAllowed(
  repoRef: string,
  selectedRepos: string[] | undefined,
): boolean {
  if (selectedRepos === undefined) {
    return true;
  }
  const normalize = (value: string) =>
    value
      .trim()
      .replace(/^https?:\/\/(?:www\.)?github\.com\//i, "")
      .replace(/\.git$/i, "")
      .replace(/\/$/, "")
      .toLowerCase();
  const candidate = normalize(repoRef);
  return selectedRepos.some((selected) => normalize(selected) === candidate);
}

function milestoneTitleFromCommit(message: string): string {
  const firstLine = message.split("\n")[0] ?? "";
  const stripped = firstLine.replace(MILESTONE_TAG_RE, "").trim();
  return (stripped || firstLine.trim() || "Shipped").slice(0, 120);
}

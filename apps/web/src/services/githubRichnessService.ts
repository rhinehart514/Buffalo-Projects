// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// GITHUB RICHNESS SERVICE
//
// Phase 2 — GitHub richness. Goes beyond commits/releases (the daily-cron
// surface in githubStatsService.ts) to pull the *other* shipped signals a
// builder produces on GitHub: merged pull requests and opened/closed issues.
//
// Two consumers:
//  1. The webhook normalizer (real-time) — see normalizers/github.ts, which
//     calls mapPrEvent / mapIssueEvent to turn a live `pull_request` / `issues`
//     webhook payload into a faithful WorkEntry shape.
//  2. The daily cron backfill — fetchRecentPullRequests / fetchRecentIssues
//     pull the builder's recent merged PRs and opened/closed issues so builders
//     WITHOUT a webhook configured still self-fill (slower, but complete).
//
// Both paths converge on createWorkEntryIdempotent (owned by workEntryService),
// keyed on a stable provider ref so re-delivery and re-backfill are safe noops:
//   PR    → sourceRef `pr:<repoFullName>#<number>`, source "github_pr"
//   issue → sourceRef `issue:<repoFullName>#<number>`, source "github_issue"
//
// FAITHFUL MAPPING: a PR entry's title is the PR title; an issue entry's title
// is the issue title; occurredAt is the merged-at (PR) / closed-or-opened-at
// (issue). We never fabricate a title or a date.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { Octokit } from "@octokit/rest";

import { createRawWorkEventIdempotent } from "@/services/rawWorkEventService";
import { createWorkEntryIdempotent } from "@/services/workEntryService";
import type { Project, WorkEntry } from "@/types/domain";

// Cap how much we pull per builder per backfill run — the daily cron has a
// ~50s budget shared across every connected builder.
const PR_SEARCH_LIMIT = 20;
const ISSUE_SEARCH_LIMIT = 20;

/** A merged PR reduced to the fields a work entry needs. */
export interface RichPullRequest {
  number: number;
  title: string;
  /** "owner/repo" */
  repoFullName: string;
  repoName: string;
  repoUrl: string;
  htmlUrl: string;
  /** ISO; the merge time, which is the entry's occurredAt. */
  mergedAt: string;
}

/** An opened or closed issue reduced to the fields a work entry needs. */
export interface RichIssue {
  number: number;
  title: string;
  repoFullName: string;
  repoName: string;
  repoUrl: string;
  htmlUrl: string;
  /** "opened" | "closed" — drives which timestamp is the entry's occurredAt. */
  state: "opened" | "closed";
  /** ISO; closed-at when closed, else opened/created-at. */
  occurredAt: string;
}

/** The faithful WorkEntry payload (sans builderId/id/createdAt/dateKey). */
export type RichWorkEntryInput = Omit<
  WorkEntry,
  "id" | "builderId" | "dateKey" | "createdAt"
>;

// ── Repo → URL helpers ────────────────────────────────────────────

function repoUrlFromFullName(fullName: string): string {
  return `https://github.com/${fullName}`;
}

function repoNameFromFullName(fullName: string): string {
  const parts = fullName.split("/");
  return parts[parts.length - 1] ?? fullName;
}

/**
 * Normalize a GitHub repo reference (URL or "owner/repo") to a comparable key:
 * lowercased "owner/repo", protocol/host/.git/trailing-slash stripped. Lets us
 * match a webhook's `repository.full_name` against a Project's stored
 * `githubRepoUrl` (a full URL) OR `evidenceBindings.githubRepo` ("owner/repo").
 */
export function normalizeRepoKey(ref: string): string {
  return ref
    .trim()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .replace(/^github\.com\//, "")
    .replace(/\.git$/, "")
    .replace(/\/$/, "")
    .toLowerCase();
}

/**
 * Match a repo (by full URL or "owner/repo") to one of the builder's projects.
 * Mirrors how commits match today (Project.githubRepoUrl) and ALSO honours
 * Project.evidenceBindings.githubRepo, so a project that bound a repo via the
 * import hub (without a top-level githubRepoUrl) still collects its PRs/issues.
 */
export function matchProjectByRepo(
  repoRef: string,
  projects: Project[],
): string | undefined {
  if (!repoRef) {
    return undefined;
  }
  const key = normalizeRepoKey(repoRef);
  return projects.find((p) => {
    if (p.githubRepoUrl && normalizeRepoKey(p.githubRepoUrl) === key) {
      return true;
    }
    if (
      p.evidenceBindings?.githubRepo &&
      normalizeRepoKey(p.evidenceBindings.githubRepo) === key
    ) {
      return true;
    }
    return false;
  })?.id;
}

// ── Faithful event → WorkEntry input mappers (pure, used by webhook + cron) ──

/** Stable idempotency ref for a PR. */
export function prSourceRef(repoFullName: string, number: number): string {
  return `pr:${repoFullName.toLowerCase()}#${number}`;
}

/** Stable idempotency ref for an issue. */
export function issueSourceRef(repoFullName: string, number: number): string {
  return `issue:${repoFullName.toLowerCase()}#${number}`;
}

/**
 * Map a merged PR to the WorkEntry input. Title = PR title (verbatim, capped),
 * occurredAt = merge time. Returns null when the PR is not actually merged
 * (we only record shipped PRs, never opened-and-abandoned ones).
 */
export function mapPullRequestToEntry(
  pr: RichPullRequest,
  projects: Project[],
): { sourceRef: string; input: RichWorkEntryInput } | null {
  if (!pr.mergedAt || !Number.isFinite(pr.number)) {
    return null;
  }
  const title = (pr.title || `Pull request #${pr.number}`).slice(0, 120);
  const occurredAt = new Date(pr.mergedAt);
  return {
    sourceRef: prSourceRef(pr.repoFullName, pr.number),
    input: {
      source: "github_pr",
      ...(matchProjectByRepo(pr.repoFullName, projects)
        ? { projectId: matchProjectByRepo(pr.repoFullName, projects) }
        : {}),
      githubData: {
        repoName: pr.repoName,
        repoUrl: pr.repoUrl,
        message: title,
      },
      title,
      visibility: "private",
      sourceRef: prSourceRef(pr.repoFullName, pr.number),
      occurredAt,
    },
  };
}

/**
 * Map an opened/closed issue to the WorkEntry input. Title = issue title
 * (verbatim, capped), occurredAt = closed-at (closed) or opened-at (opened).
 */
export function mapIssueToEntry(
  issue: RichIssue,
  projects: Project[],
): { sourceRef: string; input: RichWorkEntryInput } | null {
  if (!Number.isFinite(issue.number) || !issue.occurredAt) {
    return null;
  }
  const verb = issue.state === "closed" ? "Closed" : "Opened";
  const rawTitle = issue.title || `Issue #${issue.number}`;
  const title = `${verb} issue: ${rawTitle}`.slice(0, 120);
  const occurredAt = new Date(issue.occurredAt);
  return {
    sourceRef: issueSourceRef(issue.repoFullName, issue.number),
    input: {
      source: "github_issue",
      ...(matchProjectByRepo(issue.repoFullName, projects)
        ? { projectId: matchProjectByRepo(issue.repoFullName, projects) }
        : {}),
      githubData: {
        repoName: issue.repoName,
        repoUrl: issue.repoUrl,
        message: title,
      },
      title,
      visibility: "private",
      sourceRef: issueSourceRef(issue.repoFullName, issue.number),
      occurredAt,
    },
  };
}

// ── Backfill fetchers (cron path; reuse the builder's own access token) ──────

/**
 * Fetch recent MERGED pull requests authored by `username`, across all repos.
 * Uses GitHub search (`is:pr is:merged author:<user>`) so we don't have to
 * page every repo — one query covers the builder's whole footprint.
 *
 * `accessToken` is the SAME token the sync path already resolves (the builder's
 * decrypted OAuth token; the cron never uses a shared env PAT). Failures (rate
 * limit, revoked token) bubble up so the cron can count the builder as failed.
 */
export async function fetchRecentPullRequests(
  accessToken: string,
  username: string,
  opts?: { limit?: number; octokit?: Octokit },
): Promise<RichPullRequest[]> {
  const octokit = opts?.octokit ?? new Octokit({ auth: accessToken });
  const limit = opts?.limit ?? PR_SEARCH_LIMIT;

  const { data } = await octokit.search.issuesAndPullRequests({
    q: `is:pr is:merged author:${username}`,
    sort: "updated",
    order: "desc",
    per_page: limit,
  });

  const out: RichPullRequest[] = [];
  for (const item of data.items) {
    // search returns html_url like https://github.com/owner/repo/pull/N;
    // repository_url is the API url .../repos/owner/repo.
    const fullName = repoFullNameFromApiUrl(item.repository_url);
    if (!fullName) {
      continue;
    }
    // `pull_request.merged_at` is present on merged PRs returned by search.
    const mergedAt = item.pull_request?.merged_at;
    if (!mergedAt) {
      continue;
    }
    out.push({
      number: item.number,
      title: item.title,
      repoFullName: fullName,
      repoName: repoNameFromFullName(fullName),
      repoUrl: repoUrlFromFullName(fullName),
      htmlUrl: item.html_url,
      mergedAt,
    });
  }
  return out;
}

/**
 * Fetch recent issues authored by `username` (opened OR closed), across all
 * repos, excluding PRs (search lumps them together; we filter on the absence of
 * a `pull_request` field). State derives from the issue's `state`.
 */
export async function fetchRecentIssues(
  accessToken: string,
  username: string,
  opts?: { limit?: number; octokit?: Octokit },
): Promise<RichIssue[]> {
  const octokit = opts?.octokit ?? new Octokit({ auth: accessToken });
  const limit = opts?.limit ?? ISSUE_SEARCH_LIMIT;

  const { data } = await octokit.search.issuesAndPullRequests({
    q: `is:issue author:${username}`,
    sort: "updated",
    order: "desc",
    per_page: limit,
  });

  const out: RichIssue[] = [];
  for (const item of data.items) {
    // Defensive: search can include PRs; skip anything carrying pull_request.
    if (item.pull_request) {
      continue;
    }
    const fullName = repoFullNameFromApiUrl(item.repository_url);
    if (!fullName) {
      continue;
    }
    const state: "opened" | "closed" =
      item.state === "closed" ? "closed" : "opened";
    const occurredAt =
      state === "closed"
        ? (item.closed_at ?? item.updated_at ?? item.created_at)
        : item.created_at;
    if (!occurredAt) {
      continue;
    }
    out.push({
      number: item.number,
      title: item.title,
      repoFullName: fullName,
      repoName: repoNameFromFullName(fullName),
      repoUrl: repoUrlFromFullName(fullName),
      htmlUrl: item.html_url,
      state,
      occurredAt,
    });
  }
  return out;
}

// ── Backfill orchestration (cron path) ───────────────────────────────────────

export interface RichnessBackfillResult {
  prsCreated: number;
  issuesCreated: number;
}

/**
 * Backfill a builder's recent merged PRs + opened/closed issues into work
 * entries. For builders WITHOUT a webhook configured, this is how PR/issue
 * richness self-fills (slower than real-time, but complete). Idempotent: a PR
 * or issue already turned into an entry by the webhook (or a prior run) is a
 * safe noop via createWorkEntryIdempotent's deterministic id.
 *
 * Best-effort per source: a PR-fetch failure (e.g. search rate limit) does not
 * block the issue backfill, and vice versa. Returns counts of NEW entries.
 */
export async function backfillGitHubRichness(
  builderId: string,
  accessToken: string,
  username: string,
  projects: Project[],
  opts?: { octokit?: Octokit; selectedRepos?: ReadonlySet<string> },
): Promise<RichnessBackfillResult> {
  const octokit = opts?.octokit ?? new Octokit({ auth: accessToken });
  let prsCreated = 0;
  let issuesCreated = 0;

  try {
    const prs = await fetchRecentPullRequests(accessToken, username, {
      octokit,
    });
    for (const pr of prs) {
      if (
        opts?.selectedRepos &&
        !repoMatchesSelection(pr.repoFullName, opts.selectedRepos)
      ) {
        continue;
      }
      const mapped = mapPullRequestToEntry(pr, projects);
      if (!mapped) {
        continue;
      }
      const created = await persistRichEntry(builderId, mapped, pr.htmlUrl, {
        repoName: pr.repoName,
        repoUrl: pr.repoUrl,
        prNumber: pr.number,
        htmlUrl: pr.htmlUrl,
      });
      if (created) {
        prsCreated++;
      }
    }
  } catch {
    // Non-fatal: PR search failed (rate limit / token). Issues still try below.
  }

  try {
    const issues = await fetchRecentIssues(accessToken, username, { octokit });
    for (const issue of issues) {
      if (
        opts?.selectedRepos &&
        !repoMatchesSelection(issue.repoFullName, opts.selectedRepos)
      ) {
        continue;
      }
      const mapped = mapIssueToEntry(issue, projects);
      if (!mapped) {
        continue;
      }
      // Match the webhook's per-action ref so the cron and webhook agree on the
      // doc id (no duplicate open/close entries across the two paths).
      const sourceRef = `${mapped.sourceRef}:${issue.state}`;
      const created = await persistRichEntry(
        builderId,
        { sourceRef, input: { ...mapped.input, sourceRef } },
        issue.htmlUrl,
        {
          repoName: issue.repoName,
          repoUrl: issue.repoUrl,
          issueNumber: issue.number,
          state: issue.state,
          htmlUrl: issue.htmlUrl,
        },
      );
      if (created) {
        issuesCreated++;
      }
    }
  } catch {
    // Non-fatal: issue search failed.
  }

  return { prsCreated, issuesCreated };
}

function repoMatchesSelection(
  repoFullName: string,
  selectedRepos: ReadonlySet<string>,
): boolean {
  const key = normalizeRepoKey(repoFullName);
  const name = key.split("/").at(-1) ?? key;
  return selectedRepos.has(key) || selectedRepos.has(name);
}

/**
 * Create the raw event + work entry for one rich item. Returns true if a NEW
 * work entry was created (idempotent: returns false on a re-run/duplicate).
 */
async function persistRichEntry(
  builderId: string,
  mapped: { sourceRef: string; input: RichWorkEntryInput },
  rawUrl: string,
  providerData: Record<string, unknown>,
): Promise<boolean> {
  const rawEvent = await createRawWorkEventIdempotent(builderId, {
    // RawWorkEventSource has no pr/issue value (owned by domain.ts); the
    // github_commit ledger bucket keeps this grouped under "github" telemetry.
    source: "github_commit",
    sourceRef: mapped.sourceRef,
    ...(mapped.input.projectId ? { projectId: mapped.input.projectId } : {}),
    rawTitle: mapped.input.title,
    rawUrl,
    occurredAt: mapped.input.occurredAt,
    extractionStatus: "extracted",
    providerData,
  });
  const result = await createWorkEntryIdempotent(builderId, mapped.sourceRef, {
    ...mapped.input,
    rawEventIds: [rawEvent.id],
  });
  return result.created;
}

/** Extract "owner/repo" from a GitHub API repository_url. */
function repoFullNameFromApiUrl(apiUrl?: string): string | undefined {
  if (!apiUrl) {
    return undefined;
  }
  const m = apiUrl.match(/\/repos\/([^/]+\/[^/]+)$/);
  return m?.[1];
}

/**
 * Extract "owner/repo" from a webhook `repository` object. Prefers full_name;
 * falls back to parsing html_url. Used by the webhook normalizer for
 * pull_request / issues events.
 */
export function repoFullNameFromRepository(repo?: {
  full_name?: string;
  html_url?: string;
}): string | undefined {
  if (repo?.full_name) {
    return repo.full_name;
  }
  if (repo?.html_url) {
    const m = repo.html_url.match(/github\.com\/([^/]+\/[^/]+)/);
    return m?.[1]?.replace(/\.git$/, "");
  }
  return undefined;
}

import type {
  PublicBuilderClient,
  PublicGitHubActivity,
  PublicGitHubStats,
  PublicProjectClient,
  PublicVouchClient,
  PublicWorkEntryClient,
} from "./publicTypes";

import type {
  getBuilderByHandle,
  getBuilderProjects,
  getVouchesForBuilder,
} from "@/services/domainService";
import type { GitHubStats, WorkEntry } from "@/types/domain";

type BuilderRecord = NonNullable<
  Awaited<ReturnType<typeof getBuilderByHandle>>
>;
type ProjectRecord = Awaited<ReturnType<typeof getBuilderProjects>>[number];
type VouchRecord = Awaited<ReturnType<typeof getVouchesForBuilder>>[number];

// ── Serialization ───────────────────────────────────────────────────

type FirestoreDateLike = Date | string | { toDate: () => Date };

function serializeDate(
  value: FirestoreDateLike | null | undefined,
): string | null | undefined {
  if (value === null) {
    return null;
  }
  if (value === undefined) {
    return undefined;
  }
  if (typeof value === "string") {
    return value;
  }
  const date = value instanceof Date ? value : value.toDate();
  return date.toISOString();
}

function toPublicClientGitHubStats(stats: GitHubStats): PublicGitHubStats {
  return {
    commitActivity: [...stats.commitActivity],
    languages: { ...stats.languages },
    totalStars: stats.totalStars,
    totalForks: stats.totalForks,
    repoCount: stats.repoCount,
    topRepos: stats.topRepos.map((repo) => ({
      name: repo.name,
      url: repo.url,
      stars: repo.stars,
      forks: repo.forks,
      language: repo.language,
      description: repo.description,
      updatedAt: repo.updatedAt,
    })),
    recentCommits: stats.recentCommits.map((commit) => ({
      message: commit.message,
      date: commit.date,
      repo: commit.repo,
      sha: commit.sha,
    })),
    releases: stats.releases.map((release) => ({
      tag: release.tag,
      name: release.name,
      date: release.date,
      repo: release.repo,
    })),
    syncedAt: stats.syncedAt,
  };
}

export function toPublicClientBuilder(
  builder: BuilderRecord,
  options?: { githubStats?: GitHubStats | null },
): PublicBuilderClient {
  const stats =
    options && "githubStats" in options
      ? options.githubStats
      : builder.githubStats;
  const clientBuilder: PublicBuilderClient = {
    name: builder.name,
    handle: builder.handle,
    track: builder.track,
    tags: [...(builder.tags ?? [])],
  };

  if (builder.oneLiner !== undefined) {
    clientBuilder.oneLiner = builder.oneLiner;
  }
  if (builder.bio !== undefined) {
    clientBuilder.bio = builder.bio;
  }
  if (builder.avatarUrl !== undefined) {
    clientBuilder.avatarUrl = builder.avatarUrl;
  }
  if (builder.projectUrl !== undefined) {
    clientBuilder.projectUrl = builder.projectUrl;
  }
  const lastActiveAt = serializeDate(builder.lastActiveAt);
  if (lastActiveAt !== undefined && lastActiveAt !== null) {
    clientBuilder.lastActiveAt = lastActiveAt;
  }
  if (builder.socialLinks) {
    clientBuilder.socialLinks = {
      ...(builder.socialLinks.twitter !== undefined
        ? { twitter: builder.socialLinks.twitter }
        : {}),
      ...(builder.socialLinks.linkedin !== undefined
        ? { linkedin: builder.socialLinks.linkedin }
        : {}),
      ...(builder.socialLinks.github !== undefined
        ? { github: builder.socialLinks.github }
        : {}),
      ...(builder.socialLinks.website !== undefined
        ? { website: builder.socialLinks.website }
        : {}),
    };
  }
  if (builder.evidenceTrack !== undefined) {
    clientBuilder.evidenceTrack = builder.evidenceTrack;
  }
  if (builder.githubUsername !== undefined) {
    clientBuilder.githubUsername = builder.githubUsername;
  }
  if (stats) {
    clientBuilder.githubStats = toPublicClientGitHubStats(stats);
  }

  return clientBuilder;
}

export function toPublicClientProject(
  project: ProjectRecord,
): PublicProjectClient {
  if (project.privacy !== "public" && project.privacy !== "link") {
    throw new Error("Cannot serialize a private project for a public client.");
  }

  const clientProject: PublicProjectClient = {
    id: project.id,
    title: project.title,
    description: project.description,
    privacy: project.privacy,
    order: project.order,
  };

  if (project.slug !== undefined) {
    clientProject.slug = project.slug;
  }
  if (project.primarySkills !== undefined) {
    clientProject.primarySkills = [...project.primarySkills];
  }
  if (project.currentAsk !== undefined) {
    clientProject.currentAsk = project.currentAsk;
  }
  if (project.proofStatements !== undefined) {
    clientProject.proofStatements = [...project.proofStatements];
  }
  if (project.projectUrl !== undefined) {
    clientProject.projectUrl = project.projectUrl;
  }
  if (project.githubRepoUrl !== undefined) {
    clientProject.githubRepoUrl = project.githubRepoUrl;
  }
  if (project.projectUrlStatus !== undefined) {
    clientProject.projectUrlStatus = project.projectUrlStatus;
  }
  if (project.coverImageUrl !== undefined) {
    clientProject.coverImageUrl = project.coverImageUrl;
  }
  if (project.metricLabel !== undefined) {
    clientProject.metricLabel = project.metricLabel;
  }
  if (project.metricValue !== undefined) {
    clientProject.metricValue = project.metricValue;
  }
  if (project.evidenceBindings) {
    clientProject.evidenceBindings = {
      ...(project.evidenceBindings.githubRepo !== undefined
        ? { githubRepo: project.evidenceBindings.githubRepo }
        : {}),
      ...(project.evidenceBindings.customUrls !== undefined
        ? { customUrls: [...project.evidenceBindings.customUrls] }
        : {}),
    };
  }
  if (project.curation !== undefined) {
    clientProject.curation = project.curation;
  }
  const lastActiveAt = serializeDate(project.lastActiveAt);
  if (lastActiveAt !== undefined && lastActiveAt !== null) {
    clientProject.lastActiveAt = lastActiveAt;
  }

  return clientProject;
}

export function toPublicClientProjects(
  projects: ProjectRecord[],
): PublicProjectClient[] {
  return projects.map(toPublicClientProject);
}

export function toPublicClientVouches(
  vouches: VouchRecord[],
): PublicVouchClient[] {
  return vouches.map((vouch) => ({
    id: vouch.id,
    ...(vouch.projectId !== undefined ? { projectId: vouch.projectId } : {}),
    authorName: vouch.authorName,
    authorRole: vouch.authorRole,
    ...(vouch.relationship !== undefined
      ? { relationship: vouch.relationship }
      : {}),
    text: vouch.text,
    ...(vouch.contribution !== undefined
      ? { contribution: vouch.contribution }
      : {}),
    ...(vouch.outcome !== undefined ? { outcome: vouch.outcome } : {}),
    completedAt: serializeDate(vouch.completedAt) ?? null,
  }));
}

export function toPublicClientWorkEntries(
  entries: WorkEntry[],
): PublicWorkEntryClient[] {
  return entries.map((entry) => ({
    id: entry.id,
    ...(entry.projectId !== undefined ? { projectId: entry.projectId } : {}),
    source: entry.source,
    title: entry.title,
    ...(entry.annotation !== undefined ? { annotation: entry.annotation } : {}),
    occurredAt: serializeDate(entry.occurredAt) ?? "",
  }));
}

export function toPublicClientGithubActivity(
  activity: {
    commits: GitHubStats["recentCommits"];
    releases: GitHubStats["releases"];
    language: string | null;
  } | null,
): PublicGitHubActivity | null {
  if (!activity) {
    return null;
  }
  return {
    commits: activity.commits.map((commit) => ({
      message: commit.message,
      date: commit.date,
      repo: commit.repo,
      sha: commit.sha,
    })),
    releases: activity.releases.map((release) => ({
      tag: release.tag,
      name: release.name,
      date: release.date,
      repo: release.repo,
    })),
    language: activity.language,
  };
}

// ── Visibility / token helpers ──────────────────────────────────────

export function hasVisibleProjectScope(
  projectId: string | undefined,
  visibleProjectIds: Set<string>,
) {
  return !projectId || visibleProjectIds.has(projectId);
}

export function isProfileShareToken(builder: BuilderRecord, token?: string) {
  return Boolean(
    token && builder.privacy === "link" && builder.shareToken === token,
  );
}

export function getProfileUrl(
  siteUrl: string,
  handle: string,
  includeToken?: string,
) {
  return `${siteUrl}/b/${handle}${
    includeToken ? `?token=${encodeURIComponent(includeToken)}` : ""
  }`;
}

export function getProfileJsonUrl(
  siteUrl: string,
  handle: string,
  includeToken?: string,
) {
  return `${siteUrl}/b/${handle}/json${
    includeToken ? `?token=${encodeURIComponent(includeToken)}` : ""
  }`;
}

// ── Lookup timeout ──────────────────────────────────────────────────

export async function withPublicLookupTimeout<T>(
  promise: Promise<T>,
  timeoutMs = 5000,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error("Public builder lookup timed out"));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}

// ── Display-name formatting ─────────────────────────────────────────

/**
 * Formats a builder's stored name for display. The work record is the link
 * people send, so the heading must never read as a fake person.
 *
 * - A single all-lowercase token with no whitespace ("averyshiplog") is a
 *   handle-derived fallback, not a real name. Title-casing it ("Averyshiplog")
 *   manufactures a pseudo-person, so we render it verbatim as "@handle" —
 *   clearly an identifier, not a name someone typed.
 * - A real multi-word lowercase name ("jane doe") is Title-cased to "Jane Doe":
 *   people expect that, not "jane doe".
 * - Intentionally-cased names ("iOS Builder Inc", "Jane O'Connell") and names
 *   that already carry uppercase pass through untouched.
 */
export function formatDisplayName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) {
    return trimmed;
  }
  const alpha = trimmed.replace(/[^A-Za-z]/g, "");
  if (alpha.length === 0 || alpha !== alpha.toLowerCase()) {
    return trimmed;
  }
  // All-lowercase. A single token with no whitespace is handle-shaped — never
  // a name a human typed. Surface it as a handle instead of a faked name.
  if (!/\s/.test(trimmed)) {
    return trimmed.startsWith("@") ? trimmed : `@${trimmed}`;
  }
  // A real multi-word lowercase name — Title-case it.
  return trimmed.replace(/\b\p{L}/gu, (ch) => ch.toUpperCase());
}

// ── Content helpers ─────────────────────────────────────────────────

export function getContactLink(builder: BuilderRecord) {
  const links = builder.socialLinks;
  if (links?.linkedin) {
    return { href: links.linkedin, label: "Contact on LinkedIn" };
  }
  if (links?.website) {
    return { href: links.website, label: "Contact / collaborate" };
  }
  if (links?.github) {
    return { href: links.github, label: "View GitHub" };
  }
  if (links?.twitter) {
    return { href: links.twitter, label: "Contact on X" };
  }
  if (builder.projectUrl) {
    return { href: builder.projectUrl, label: "Open live work" };
  }
  return null;
}

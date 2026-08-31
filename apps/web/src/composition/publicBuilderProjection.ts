import type {
  PublicBuilderClient,
  PublicGitHubActivity,
  PublicGitHubStats,
  PublicProjectClient,
  PublicVouchClient,
  PublicWorkEntryClient,
} from "@/composition/publicBuilderTypes";
import type {
  BuilderReadModel,
  GitHubStats,
  Project,
  Vouch,
  WorkEntry,
} from "@/types/domain";

type FirestoreDateLike = Date | string | { toDate: () => Date };

export function serializePublicDate(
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
  try {
    const date = value instanceof Date ? value : value.toDate();
    return date.toISOString();
  } catch {
    return null;
  }
}

export function toPublicClientGitHubStats(
  stats: GitHubStats,
): PublicGitHubStats {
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
  builder: BuilderReadModel,
  options?: { githubStats?: GitHubStats | null },
): PublicBuilderClient {
  const stats =
    options && "githubStats" in options
      ? options.githubStats
      : builder.githubStats;
  const projection: PublicBuilderClient = {
    name: builder.name,
    handle: builder.handle,
    track: builder.track,
    tags: [...(builder.tags ?? [])],
  };
  if (builder.oneLiner !== undefined) {
    projection.oneLiner = builder.oneLiner;
  }
  if (builder.bio !== undefined) {
    projection.bio = builder.bio;
  }
  if (builder.avatarUrl !== undefined) {
    projection.avatarUrl = builder.avatarUrl;
  }
  if (builder.projectUrl !== undefined) {
    projection.projectUrl = builder.projectUrl;
  }
  if (builder.evidenceTrack !== undefined) {
    projection.evidenceTrack = builder.evidenceTrack;
  }
  if (builder.githubUsername !== undefined) {
    projection.githubUsername = builder.githubUsername;
  }
  if (builder.linkedinProfile?.profileUrl) {
    projection.linkedinProfile = {
      profileUrl: builder.linkedinProfile.profileUrl,
    };
  }
  const lastActiveAt = serializePublicDate(builder.lastActiveAt);
  if (lastActiveAt) {
    projection.lastActiveAt = lastActiveAt;
  }
  if (builder.socialLinks) {
    const socialLinks: NonNullable<PublicBuilderClient["socialLinks"]> = {};
    if (builder.socialLinks.twitter !== undefined) {
      socialLinks.twitter = builder.socialLinks.twitter;
    }
    if (builder.socialLinks.linkedin !== undefined) {
      socialLinks.linkedin = builder.socialLinks.linkedin;
    }
    if (builder.socialLinks.github !== undefined) {
      socialLinks.github = builder.socialLinks.github;
    }
    if (builder.socialLinks.website !== undefined) {
      socialLinks.website = builder.socialLinks.website;
    }
    projection.socialLinks = socialLinks;
  }
  if (stats) {
    projection.githubStats = toPublicClientGitHubStats(stats);
  }
  return projection;
}

export function toPublicClientProject(project: Project): PublicProjectClient {
  if (project.privacy !== "public" && project.privacy !== "link") {
    throw new Error("Cannot serialize a private project for a public client.");
  }
  const projection: PublicProjectClient = {
    id: project.id,
    title: project.title,
    description: project.description,
    privacy: project.privacy,
    order: project.order,
    ...(project.slug !== undefined ? { slug: project.slug } : {}),
    ...(project.primarySkills !== undefined
      ? { primarySkills: [...project.primarySkills] }
      : {}),
    ...(project.currentAsk !== undefined
      ? { currentAsk: project.currentAsk }
      : {}),
    ...(project.proofStatements !== undefined
      ? { proofStatements: [...project.proofStatements] }
      : {}),
    ...(project.projectUrl !== undefined
      ? { projectUrl: project.projectUrl }
      : {}),
    ...(project.githubRepoUrl !== undefined
      ? { githubRepoUrl: project.githubRepoUrl }
      : {}),
    ...(project.projectUrlStatus !== undefined
      ? { projectUrlStatus: project.projectUrlStatus }
      : {}),
    ...(project.coverImageUrl !== undefined
      ? { coverImageUrl: project.coverImageUrl }
      : {}),
    ...(project.metricLabel !== undefined
      ? { metricLabel: project.metricLabel }
      : {}),
    ...(project.metricValue !== undefined
      ? { metricValue: project.metricValue }
      : {}),
    ...(project.evidenceBindings
      ? {
          evidenceBindings: {
            ...(project.evidenceBindings.githubRepo !== undefined
              ? { githubRepo: project.evidenceBindings.githubRepo }
              : {}),
            ...(project.evidenceBindings.customUrls !== undefined
              ? { customUrls: [...project.evidenceBindings.customUrls] }
              : {}),
          },
        }
      : {}),
    ...(project.curation !== undefined ? { curation: project.curation } : {}),
    ...(project.stage !== undefined ? { stage: project.stage } : {}),
    ...(project.category !== undefined ? { category: project.category } : {}),
  };
  const lastActiveAt = serializePublicDate(project.lastActiveAt);
  if (lastActiveAt) {
    projection.lastActiveAt = lastActiveAt;
  }
  return projection;
}

export function toPublicClientProjects(
  projects: readonly Project[],
): PublicProjectClient[] {
  return projects.map(toPublicClientProject);
}

export function toPublicClientVouches(
  vouches: readonly Vouch[],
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
    completedAt: serializePublicDate(vouch.completedAt) ?? null,
  }));
}

export function toPublicClientWorkEntries(
  entries: readonly WorkEntry[],
): PublicWorkEntryClient[] {
  return entries.map((entry) => {
    const createdAt = serializePublicDate(entry.createdAt);
    return {
      id: entry.id,
      ...(entry.projectId !== undefined ? { projectId: entry.projectId } : {}),
      source: entry.source,
      title: entry.title,
      ...(entry.annotation !== undefined
        ? { annotation: entry.annotation }
        : {}),
      ...(entry.narrative !== undefined
        ? {
            narrative: {
              shipped: entry.narrative.shipped,
              learned: entry.narrative.learned,
              next: entry.narrative.next,
            },
          }
        : {}),
      ...(entry.metric !== undefined
        ? {
            metric: {
              label: entry.metric.label,
              value: entry.metric.value,
              unit: entry.metric.unit,
            },
          }
        : {}),
      ...(entry.githubData !== undefined
        ? {
            githubData: {
              repoName: entry.githubData.repoName,
              repoUrl: entry.githubData.repoUrl,
              ...(entry.githubData.sha ? { sha: entry.githubData.sha } : {}),
              ...(entry.githubData.message
                ? { message: entry.githubData.message }
                : {}),
              ...(entry.githubData.releaseTag
                ? { releaseTag: entry.githubData.releaseTag }
                : {}),
              ...(entry.githubData.releaseName
                ? { releaseName: entry.githubData.releaseName }
                : {}),
            },
          }
        : {}),
      occurredAt: serializePublicDate(entry.occurredAt) ?? "",
      ...(createdAt ? { createdAt } : {}),
    };
  });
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

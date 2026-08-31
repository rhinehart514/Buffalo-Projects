import { NextResponse } from "next/server";

import { filterGithubStatsToVisibleProjects } from "@/lib/publicGithubStats";
import {
  hasActiveProjectShareToken,
  resolveVisibleProjectIds,
} from "@/projects/visibility";
import type { ProjectOwnerCredit } from "@/services/domainService";
import type {
  Builder,
  GitHubStats,
  Project,
  Vouch,
  WorkEntry,
} from "@/types/domain";
import { getSiteUrl } from "@/utils/env";

export const dynamic = "force-dynamic";
const SCHEMA_VERSION = "2026-06-01";

interface RouteParams {
  params: Promise<{ handle: string }>;
}

function hasVisibleProjectScope(
  projectId: string | undefined,
  visibleProjectIds: Set<string>,
) {
  return !projectId || visibleProjectIds.has(projectId);
}

function toIso(value: Date | string | undefined | null) {
  if (!value) {
    return null;
  }
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function projectPath(project: Project) {
  return encodeURIComponent(project.slug || project.id);
}

function projectPageUrl(
  siteUrl: string,
  handle: string,
  project: Project,
  token?: string,
) {
  const routeToken =
    project.privacy === "public" || hasActiveProjectShareToken(project, token)
      ? token
      : undefined;
  return `${siteUrl}/b/${handle}/${projectPath(project)}${
    routeToken ? `?token=${encodeURIComponent(routeToken)}` : ""
  }`;
}

function actorForSource(source: WorkEntry["source"]) {
  switch (source) {
    case "github_commit":
    case "github_release":
      return "from GitHub";
    case "mcp":
    case "agent":
      return "logged by AI co-pilot";
    case "cli":
      return "via buffalo push";
    default:
      return "added by builder";
  }
}

function trustForSource(source: WorkEntry["source"]) {
  switch (source) {
    case "github_commit":
    case "github_release":
      return "sourced_from_github";
    case "mcp":
      return "logged_by_mcp";
    case "agent":
      return "logged_by_agent";
    case "cli":
      return "logged_by_cli";
    default:
      return "claimed_by_builder";
  }
}

function safeUrls(urls: string[] | undefined) {
  return (urls ?? [])
    .filter((url): url is string => typeof url === "string")
    .map((url) => url.trim())
    .filter(Boolean)
    .slice(0, 10);
}

function publicSocialLinks(links: Builder["socialLinks"]) {
  if (!links) {
    return {};
  }
  return {
    ...(links.twitter !== undefined ? { twitter: links.twitter } : {}),
    ...(links.linkedin !== undefined ? { linkedin: links.linkedin } : {}),
    ...(links.github !== undefined ? { github: links.github } : {}),
    ...(links.website !== undefined ? { website: links.website } : {}),
  };
}

function publicGithubStats(stats: GitHubStats | null) {
  if (!stats) {
    return null;
  }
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

function evidenceForProject(
  project: Project,
  projectVouches: Vouch[],
  projectWorkEntries: WorkEntry[],
) {
  const supportingUrls = safeUrls(project.evidenceBindings?.customUrls);
  return [
    project.projectUrl
      ? {
          type: "live_artifact",
          label: "Live work",
          url: project.projectUrl,
          status: project.projectUrlStatus ?? "unknown",
          trust: "claimed_by_builder",
        }
      : null,
    project.githubRepoUrl
      ? {
          type: "source_repository",
          label: "Source repository",
          url: project.githubRepoUrl,
          trust: "sourced_from_github",
        }
      : null,
    ...supportingUrls.map((url) => ({
      type: "supporting_link",
      label: "Supporting source",
      url,
      trust: "claimed_by_builder",
    })),
    projectVouches.length > 0
      ? {
          type: "vouch",
          label: `${projectVouches.length} vouch${
            projectVouches.length === 1 ? "" : "es"
          }`,
          trust: "vouched_by_person",
        }
      : null,
    projectWorkEntries.length > 0
      ? {
          type: "work_log",
          label: `${projectWorkEntries.length} public work entr${
            projectWorkEntries.length === 1 ? "y" : "ies"
          }`,
          trust: "logged_work",
        }
      : null,
  ].filter((item): item is NonNullable<typeof item> => Boolean(item));
}

function scoreProject(
  project: Project,
  vouches: Vouch[],
  entries: WorkEntry[],
) {
  return (
    (project.projectUrl ? 2 : 0) +
    (project.githubRepoUrl ? 2 : 0) +
    safeUrls(project.evidenceBindings?.customUrls).length +
    (project.proofStatements?.length ?? 0) +
    vouches.length * 2 +
    entries.length +
    (project.metricLabel && project.metricValue ? 2 : 0)
  );
}

function visibleProjectLabel(project: Project) {
  return project.privacy === "public" ? "public" : "token_visible";
}

function buildProjectPacket({
  project,
  projectVouches,
  projectWorkEntries,
  ownerCredits,
  siteUrl,
  handle,
  token,
}: {
  project: Project;
  projectVouches: Vouch[];
  projectWorkEntries: WorkEntry[];
  /** All owners (storage home + co-owners) when the project is co-owned. */
  ownerCredits?: ProjectOwnerCredit[];
  siteUrl: string;
  handle: string;
  token?: string;
}) {
  return {
    id: project.id,
    slug: project.slug ?? null,
    title: project.title,
    description: project.description,
    pageUrl: projectPageUrl(siteUrl, handle, project, token),
    visibility: visibleProjectLabel(project),
    stage: project.stage ?? null,
    category: project.category ?? null,
    primarySkills: project.primarySkills ?? [],
    currentAsk: project.currentAsk ?? null,
    proofClaims: project.proofStatements ?? [],
    urls: {
      live: project.projectUrl ?? null,
      github: project.githubRepoUrl ?? null,
      supporting: safeUrls(project.evidenceBindings?.customUrls),
    },
    metric:
      project.metricLabel && project.metricValue
        ? { label: project.metricLabel, value: project.metricValue }
        : null,
    evidence: evidenceForProject(project, projectVouches, projectWorkEntries),
    workEntryCount: projectWorkEntries.length,
    vouchCount: projectVouches.filter((vouch) => vouch.completedAt).length,
    lastActiveAt: toIso(project.lastActiveAt),
    // Shared projects expose all owners so an agent can tell co-built work
    // from solo work, and attribute each person's contribution.
    ...(ownerCredits && ownerCredits.length > 1
      ? {
          owners: ownerCredits.map((c) => ({
            handle: c.handle,
            name: c.name,
            role: c.isStorageOwner ? "owner" : "co_owner",
            contribution: c.contribution ?? null,
          })),
        }
      : {}),
  };
}

function buildAgentBrief({
  builder,
  projects,
  workEntries,
  vouches,
  hiddenProjectCount,
  siteUrl,
  handle,
  token,
}: {
  builder: Builder;
  projects: Project[];
  workEntries: WorkEntry[];
  vouches: Vouch[];
  hiddenProjectCount: number;
  siteUrl: string;
  handle: string;
  token?: string;
}) {
  const scoredProjects = [...projects]
    .map((project) => ({
      project,
      score: scoreProject(
        project,
        vouches.filter((vouch) => vouch.projectId === project.id),
        workEntries.filter((entry) => entry.projectId === project.id),
      ),
    }))
    .sort((a, b) => b.score - a.score);
  const strongest = scoredProjects[0]?.project ?? null;
  const latestEntry = workEntries
    .map((entry) => toIso(entry.occurredAt ?? entry.createdAt))
    .filter((date): date is string => Boolean(date))
    .sort()
    .at(-1);
  const sourceTypes = Array.from(
    new Set(workEntries.map((entry) => entry.source)),
  );
  const completedVouches = vouches.filter((vouch) => vouch.completedAt);

  const summary = `${builder.name}'s Buffalo Projects record shows ${
    projects.length
  } visible project${projects.length === 1 ? "" : "s"}, ${
    workEntries.length
  } public work entr${workEntries.length === 1 ? "y" : "ies"}, and ${
    completedVouches.length
  } completed vouch${completedVouches.length === 1 ? "" : "es"}.`;

  const strongestWork = strongest
    ? {
        title: strongest.title,
        pageUrl: projectPageUrl(siteUrl, handle, strongest, token),
        why:
          strongest.projectUrl || strongest.githubRepoUrl
            ? "Has inspectable live work or a source repository."
            : "Has the strongest visible source density in this record.",
        evidenceCount: scoreProject(
          strongest,
          vouches.filter((vouch) => vouch.projectId === strongest.id),
          workEntries.filter((entry) => entry.projectId === strongest.id),
        ),
      }
    : null;

  return {
    summary,
    strongestWork,
    recentVelocity: {
      publicWorkEntries: workEntries.length,
      latestWorkAt: latestEntry ?? toIso(builder.lastActiveAt),
      activeSourceTypes: sourceTypes,
    },
    trustSummary: {
      projectsWithLiveArtifact: projects.filter((project) => project.projectUrl)
        .length,
      projectsWithGithub: projects.filter((project) => project.githubRepoUrl)
        .length,
      completedVouches: completedVouches.length,
      sourceTypes,
    },
    suggestedNextQuestions: [
      strongest
        ? `Inspect ${strongest.title} first and compare the live work against its work signals.`
        : "Ask the builder for one inspectable work source.",
      "Ask what changed most recently and which source proves it.",
      completedVouches.length > 0
        ? "Use vouches to validate role, contribution, and outcome."
        : "Ask for a vouch from someone who saw the work happen.",
    ],
    caveats: [
      "This packet includes only work visible to this URL.",
      hiddenProjectCount > 0
        ? `${hiddenProjectCount} project${
            hiddenProjectCount === 1 ? " is" : "s are"
          } private or require a different share token.`
        : null,
      "Builder work signals should be checked against linked sources, GitHub data, and vouches.",
    ].filter((caveat): caveat is string => Boolean(caveat)),
  };
}

export async function GET(request: Request, { params }: RouteParams) {
  const {
    getBuilderByHandle,
    getBuilderProjects,
    getVouchesForBuilder,
    getProjectOwnerCredits,
    isProjectVisibleOnBuilderPage,
  } = await import("@/services/domainService");
  const { getPublicWorkLog } = await import("@/services/workEntryService");

  const { handle } = await params;
  const url = new URL(request.url);
  const token = url.searchParams.get("token") ?? undefined;

  const builder = await getBuilderByHandle(handle, { shareToken: token });

  if (!builder) {
    return NextResponse.json({ error: "Builder not found" }, { status: 404 });
  }

  // Parallel fetch — same data the HTML page loads. Each enrichment read
  // degrades to empty on failure: the agent contract's only essential read is
  // the builder identity (resolved above). A missing Firestore index or a
  // transient read on projects/vouches must NOT 500 the whole twin — unlike
  // the React page, this Route Handler has no streaming fallback, so an
  // uncaught throw here becomes a hard 500 for every agent and crawler.
  const [projects, vouches] = await Promise.all([
    getBuilderProjects(builder.uid).catch(() => [] as Project[]),
    getVouchesForBuilder(builder.uid).catch(() => [] as Vouch[]),
  ]);

  // Public-visibility rule (single source: resolveVisibleProjectIds) — public
  // projects plus the exact shared-token project, minus owner-hidden ones.
  const visibleProjectIds = new Set(
    [...resolveVisibleProjectIds(builder.uid, projects, token)].filter((id) => {
      const project = projects.find((candidate) => candidate.id === id);
      return project
        ? isProjectVisibleOnBuilderPage(project, builder.uid)
        : false;
    }),
  );
  const visibleProjects = projects.filter((p) => visibleProjectIds.has(p.id));

  // The single public work-log chokepoint: public entries scoped to visible
  // projects, newest-first. The same function the HTML record page reads.
  const visibleWorkEntries = await getPublicWorkLog(builder.uid, {
    visibleProjectIds,
    limit: 50,
  });

  // Resolve owner credits ONLY for co-owned projects (rare) so an agent can
  // see who co-built each shared project; single-owner projects skip the
  // per-builder reads entirely.
  const ownerCreditsById = new Map<string, ProjectOwnerCredit[]>();
  await Promise.all(
    visibleProjects
      .filter((p) => (p.coOwnerIds?.length ?? 0) > 0)
      .map(async (p) => {
        const credits = await getProjectOwnerCredits(p).catch(() => []);
        if (credits.length > 0) {
          ownerCreditsById.set(p.id, credits);
        }
      }),
  );
  const visibleVouches = vouches.filter((vouch) =>
    hasVisibleProjectScope(vouch.projectId, visibleProjectIds),
  );
  const visibleGithubStats = filterGithubStatsToVisibleProjects(
    builder.githubStats,
    visibleProjects,
  );

  const siteUrl = getSiteUrl();
  const profileUrl = `${siteUrl}/b/${handle}${
    token ? `?token=${encodeURIComponent(token)}` : ""
  }`;
  const jsonUrl = `${siteUrl}/b/${handle}/json${
    token ? `?token=${encodeURIComponent(token)}` : ""
  }`;
  const hiddenProjectCount = projects.length - visibleProjects.length;
  const completedVisibleVouches = visibleVouches.filter((v) => v.completedAt);
  const projectPackets = visibleProjects.map((project) =>
    buildProjectPacket({
      project,
      projectVouches: visibleVouches.filter(
        (vouch) => vouch.projectId === project.id,
      ),
      projectWorkEntries: visibleWorkEntries.filter(
        (entry) => entry.projectId === project.id,
      ),
      ownerCredits: ownerCreditsById.get(project.id),
      siteUrl,
      handle,
      token,
    }),
  );
  const projectPacketsById = new Map(
    projectPackets.map((project) => [project.id, project]),
  );
  const sourceCounts = visibleWorkEntries.reduce(
    (counts, entry) => ({
      ...counts,
      [entry.source]: (counts[entry.source] ?? 0) + 1,
    }),
    {} as Record<string, number>,
  );
  const supportingLinkCount = visibleProjects.reduce(
    (count, project) =>
      count + safeUrls(project.evidenceBindings?.customUrls).length,
    0,
  );

  const credential = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    schemaVersion: SCHEMA_VERSION,
    url: profileUrl,
    mainEntity: {
      "@type": "Person",
      "@id": profileUrl,
      name: builder.name,
      url: profileUrl,
      ...(builder.oneLiner && { jobTitle: builder.oneLiner }),
      ...(builder.bio && { description: builder.bio }),
      ...(builder.avatarUrl && { image: builder.avatarUrl }),
    },
    profile: {
      handle: builder.handle,
      name: builder.name,
      oneLiner: builder.oneLiner ?? null,
      bio: builder.bio ?? null,
      track: builder.track,
      tags: builder.tags ?? [],
      seekingTypes: builder.seekingTypes ?? [],
      socialLinks: publicSocialLinks(builder.socialLinks),
      metric:
        builder.metricLabel && builder.metricValue
          ? { label: builder.metricLabel, value: builder.metricValue }
          : null,
      lastActiveAt: toIso(builder.lastActiveAt),
      createdAt: toIso(builder.createdAt),
      links: {
        html: profileUrl,
        json: jsonUrl,
      },
    },
    agentBrief: buildAgentBrief({
      builder,
      projects: visibleProjects,
      workEntries: visibleWorkEntries,
      vouches: visibleVouches,
      hiddenProjectCount,
      siteUrl,
      handle,
      token,
    }),
    trustGraph: {
      claimedByBuilder: visibleProjects.reduce(
        (count, project) => count + (project.proofStatements?.length ?? 0),
        0,
      ),
      sourcedFromGithub:
        (sourceCounts["github_commit"] ?? 0) +
        (sourceCounts["github_release"] ?? 0) +
        visibleProjects.filter((project) => project.githubRepoUrl).length,
      loggedByMcp: sourceCounts["mcp"] ?? 0,
      loggedByAgent: sourceCounts["agent"] ?? 0,
      loggedByCli: sourceCounts["cli"] ?? 0,
      addedManually: sourceCounts["manual"] ?? 0,
      vouchedByPerson: completedVisibleVouches.length,
      visibleEvidenceLinks:
        supportingLinkCount +
        visibleProjects.filter((project) => project.projectUrl).length,
      hiddenProjectCount,
    },
    interfaces: {
      publicJson: {
        url: jsonUrl,
        description: "Public or token-visible builder record.",
      },
      builderMcp: {
        transport: "stdio",
        package: "buffalo-projects-mcp",
        requiresBuilderToken: true,
        purpose: "Builder-authorized agents can scan projects and write work.",
      },
      hostedDiscoveryMcp: {
        url: `${siteUrl}/api/mcp`,
        requiresOrgToken: true,
        purpose: "Authorized org discovery tools; not the builder-write MCP.",
      },
      llms: `${siteUrl}/llms.txt`,
      developerDocs: `${siteUrl}/developers`,
    },

    // ── Identity ──────────────────────────────────────────────────
    handle: builder.handle,
    track: builder.track,
    tags: builder.tags,
    seekingTypes: builder.seekingTypes ?? [],
    socialLinks: publicSocialLinks(builder.socialLinks),
    ...(builder.metricLabel && {
      metric: { label: builder.metricLabel, value: builder.metricValue },
    }),
    lastActiveAt: toIso(builder.lastActiveAt),
    createdAt: toIso(builder.createdAt),

    // ── Verification signals ──────────────────────────────────────
    github: visibleGithubStats
      ? {
          username: builder.githubUsername,
          ...publicGithubStats(visibleGithubStats),
        }
      : null,

    vouches: visibleVouches
      .filter((v) => v.completedAt)
      .map((v) => ({
        authorName: v.authorName,
        authorRole: v.authorRole,
        relationship: v.relationship ?? null,
        text: v.text,
        contribution: v.contribution ?? null,
        outcome: v.outcome ?? null,
        completedAt: toIso(v.completedAt),
      })),

    vouchCount: completedVisibleVouches.length,

    // ── LinkedIn ──────────────────────────────────────────────────
    linkedin: builder.linkedinProfile
      ? {
          profileUrl: builder.linkedinProfile.profileUrl,
        }
      : null,

    // ── Projects ──────────────────────────────────────────────────
    projects: projectPackets.map((p) => ({
      id: p.id,
      slug: p.slug,
      title: p.title,
      description: p.description,
      pageUrl: p.pageUrl,
      visibility: p.visibility,
      stage: p.stage,
      category: p.category,
      primarySkills: p.primarySkills,
      currentAsk: p.currentAsk,
      proofClaims: p.proofClaims,
      projectUrl: p.urls.live,
      githubRepoUrl: p.urls.github,
      projectUrlStatus:
        visibleProjects.find((project) => project.id === p.id)
          ?.projectUrlStatus ?? "unknown",
      supportingUrls: p.urls.supporting,
      metric: p.metric,
      evidence: p.evidence,
      workEntryCount: p.workEntryCount,
      vouchCount: p.vouchCount,
      lastActiveAt: p.lastActiveAt,
    })),

    // ── Work log (recent public entries) ──────────────────────────
    workLog: visibleWorkEntries.map((w) => ({
      title: w.title,
      annotation: w.annotation ?? null,
      source: w.source,
      actor: actorForSource(w.source),
      trust: trustForSource(w.source),
      occurredAt: toIso(w.occurredAt),
      // Milestone-grade entries carry a shipped/learned/next reflection and an
      // optional headline metric — the substance an agent should read, not
      // just the one-line title. Folded in via the converged read-model.
      ...(w.narrative && { narrative: w.narrative }),
      ...(w.metric && { metric: w.metric }),
      project: w.projectId
        ? (() => {
            const project = projectPacketsById.get(w.projectId);
            return project
              ? {
                  title: project.title,
                  pageUrl: project.pageUrl,
                }
              : null;
          })()
        : null,
      ...(w.githubData && {
        github: {
          repoName: w.githubData.repoName,
          repoUrl: w.githubData.repoUrl ?? null,
          sha: w.githubData.sha ?? null,
          message: w.githubData.message ?? null,
          releaseTag: w.githubData.releaseTag ?? null,
          releaseName: w.githubData.releaseName ?? null,
        },
      }),
    })),
    workLogTruncated: visibleWorkEntries.length >= 50,
  };

  return NextResponse.json(credential, {
    headers: {
      "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
    },
  });
}

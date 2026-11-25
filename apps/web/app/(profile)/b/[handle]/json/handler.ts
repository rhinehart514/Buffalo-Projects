import { NextResponse } from "next/server";

import { verifyBuilderSubject } from "@/builders/requestAuth";
import { toPublicClientGitHubStats } from "@/composition/publicBuilderProjection";
import {
  resolvePublicBuilderRecord,
  type PublicBuilderRecordProjection,
  type PublicOwnerCredit,
} from "@/composition/publicBuilderReads";
import type {
  PublicBuilderClient,
  PublicProjectClient,
  PublicVouchClient,
  PublicWorkEntryClient,
} from "@/composition/publicBuilderTypes";
import { toIsoDate as toIso } from "@/lib/toIsoDate";
import { withProfileToken } from "@/profile/public/sharing";
import type { PublicAsk } from "@/projectAsks/core";
import type { PublicEngagementCredit } from "@/projectEngagements/contracts";
import { getSiteUrl } from "@/utils/env";

const SCHEMA_VERSION = "2026-06-01";
// A withdrawn skill or newly private entry must be rechecked on the next read.
const PUBLIC_CACHE_CONTROL = "no-store";
const PRIVATE_CACHE_CONTROL = "private, no-store";

function unavailableResponse(error: string) {
  return NextResponse.json(
    { error },
    {
      status: 503,
      headers: {
        "Cache-Control": PRIVATE_CACHE_CONTROL,
        "Retry-After": "30",
      },
    },
  );
}

interface RouteParams {
  params: Promise<{ handle: string }>;
}

function projectPath(project: PublicProjectClient) {
  return encodeURIComponent(project.slug || project.id);
}

function projectPageUrl(
  siteUrl: string,
  handle: string,
  project: PublicProjectClient,
  token?: string,
) {
  const routeToken = project.privacy === "link" ? token : undefined;
  return withProfileToken(
    `${siteUrl}/b/${handle}/${projectPath(project)}`,
    routeToken,
  );
}

function actorForSource(source: PublicWorkEntryClient["source"]) {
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

function trustForSource(source: PublicWorkEntryClient["source"]) {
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

function publicSocialLinks(links: PublicBuilderClient["socialLinks"]) {
  if (!links) {
    return {};
  }
  return {
    ...(links.twitter !== undefined ? { twitter: links.twitter } : undefined),
    ...(links.linkedin !== undefined
      ? { linkedin: links.linkedin }
      : undefined),
    ...(links.github !== undefined ? { github: links.github } : undefined),
    ...(links.website !== undefined ? { website: links.website } : undefined),
  };
}

function evidenceForProject(
  project: PublicProjectClient,
  projectVouches: readonly PublicVouchClient[],
  projectWorkEntries: readonly PublicWorkEntryClient[],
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

// Orders one person's own projects by inspectable evidence. What other people
// said about a project never weighs in: testimony does not rank.
function scoreProject(
  project: PublicProjectClient,
  entries: readonly PublicWorkEntryClient[],
) {
  return (
    (project.projectUrl ? 2 : 0) +
    (project.githubRepoUrl ? 2 : 0) +
    safeUrls(project.evidenceBindings?.customUrls).length +
    (project.proofStatements?.length ?? 0) +
    entries.length +
    (project.metricLabel && project.metricValue ? 2 : 0)
  );
}

function askPacket(ask: PublicAsk) {
  return {
    id: ask.id,
    kind: ask.kind,
    title: ask.title,
    text: ask.text,
    reach: ask.reach,
    status: ask.status,
    expiresOn: ask.expiresOn,
    resolution: ask.resolution,
    url: ask.url,
    responseUrl: ask.responseUrl,
  };
}

function visibleProjectLabel(project: PublicProjectClient) {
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
  project: PublicProjectClient;
  projectVouches: readonly PublicVouchClient[];
  projectWorkEntries: readonly PublicWorkEntryClient[];
  /** All owners (storage home + co-owners) when the project is co-owned. */
  ownerCredits?: readonly PublicOwnerCredit[];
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
    // Read from the Grid's evidence for the project's public repository;
    // null when there is none. Never typed by anyone.
    stage: project.stage ?? null,
    stageQuiet: project.stageQuiet ?? null,
    category: project.category ?? null,
    primarySkills: project.primarySkills ?? [],
    asks: (project.asks ?? []).map(askPacket),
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
            role: c.role,
            contribution: c.contribution,
          })),
        }
      : undefined),
  };
}

/**
 * Organization credits: the top rung of the proof ladder. A Requester credit
 * means the Organization accepted delivered work; other roles mean it
 * confirmed the relationship. Both sides agreed to show each line.
 */
function organizationCreditPackets(
  credits: readonly PublicEngagementCredit[],
  siteUrl: string,
  profileToken?: string,
) {
  return credits.map((credit) => ({
    id: credit.id,
    role: credit.role,
    label: credit.label,
    trust:
      credit.role === "requester"
        ? "accepted_by_organization"
        : "confirmed_by_organization",
    organization: {
      name: credit.party.name,
      url: credit.party.path ? `${siteUrl}${credit.party.path}` : null,
    },
    project: projectOfCredit(credit, siteUrl, profileToken),
    creditedAt: credit.creditedAt,
  }));
}

function projectOfCredit(
  credit: PublicEngagementCredit,
  siteUrl: string,
  profileToken?: string,
) {
  const tokenQuery = profileToken
    ? `?token=${encodeURIComponent(profileToken)}`
    : "";
  return {
    title: credit.projectTitle,
    pageUrl: credit.projectPath
      ? `${siteUrl}${credit.projectPath}${tokenQuery}`
      : null,
  };
}

/**
 * A sibling of `organizationCredits`, so what agents already read keeps its
 * shape. Credits on this builder's Projects from other people, each signed by
 * both of them.
 */
function personCreditPackets(
  credits: readonly PublicEngagementCredit[],
  siteUrl: string,
  profileToken?: string,
) {
  return credits.map((credit) => ({
    id: credit.id,
    role: credit.role,
    label: credit.label,
    trust:
      credit.role === "requester"
        ? "accepted_by_person"
        : "confirmed_by_person",
    person: {
      name: credit.party.name,
      url: credit.party.path ? `${siteUrl}${credit.party.path}` : null,
    },
    project: projectOfCredit(credit, siteUrl, profileToken),
    creditedAt: credit.creditedAt,
  }));
}

/**
 * What this builder is credited for on other builders' Projects, each line
 * signed by the Project's builder and by this one.
 */
function partyCreditPackets(
  credits: readonly PublicEngagementCredit[],
  siteUrl: string,
) {
  return credits.map((credit) => ({
    id: credit.id,
    role: credit.role,
    label: credit.partyLabel,
    trust: "confirmed_by_project_builder",
    projectBuilder: credit.builderName ?? null,
    project: projectOfCredit(credit, siteUrl),
    creditedAt: credit.creditedAt,
  }));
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
  builder: PublicBuilderClient;
  projects: readonly PublicProjectClient[];
  workEntries: readonly PublicWorkEntryClient[];
  vouches: readonly PublicVouchClient[];
  hiddenProjectCount: number | undefined;
  siteUrl: string;
  handle: string;
  token?: string;
}) {
  const scoredProjects = [...projects]
    .map((project) => ({
      project,
      score: scoreProject(
        project,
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
      hiddenProjectCount !== undefined && hiddenProjectCount > 0
        ? `${hiddenProjectCount} project${
            hiddenProjectCount === 1 ? " is" : "s are"
          } private or require a different share token.`
        : null,
      "Builder work signals should be checked against linked sources, GitHub data, and vouches.",
    ].filter((caveat): caveat is string => Boolean(caveat)),
  };
}

export function createBuilderJsonHandler(
  readRecord: typeof resolvePublicBuilderRecord = resolvePublicBuilderRecord,
) {
  return async function GET(request: Request, { params }: RouteParams) {
    const { handle } = await params;
    const url = new URL(request.url);
    const token = url.searchParams.get("token") ?? undefined;
    const siteUrl = getSiteUrl();
    const viewer = request.headers.has("Authorization")
      ? await verifyBuilderSubject(request, { requireBuilder: true })
      : null;
    const viewerFields = viewer ? { readerUid: viewer.uid } : undefined;
    const readInput = {
      handle,
      ...(token ? { token } : undefined),
      siteUrl,
      mode: "full" as const,
      ...viewerFields,
    };
    const result = await readRecord(readInput);
    if (result.status === "not-found") {
      return NextResponse.json(
        { error: "Builder not found" },
        {
          status: 404,
          headers: { "Cache-Control": PRIVATE_CACHE_CONTROL },
        },
      );
    }
    if (result.status === "unavailable") {
      return unavailableResponse("Public record is temporarily unavailable");
    }
    const projection = result.value as PublicBuilderRecordProjection;
    const {
      builder,
      projects: visibleProjects,
      vouches: visibleVouches,
      workEntries: visibleWorkEntries,
      ownerCreditsByProject,
      hiddenProjectCount,
      profileUrl,
      jsonUrl,
      agentIdentity,
      organizationCredits,
      personCredits,
      partyCredits,
    } = projection;
    const visibleGithubStats = builder.githubStats ?? null;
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
        ownerCredits: ownerCreditsByProject[project.id],
        siteUrl,
        handle,
        token,
      }),
    );
    const projectPacketsById = new Map(
      projectPackets.map((project) => [project.id, project]),
    );
    const sourceCounts = visibleWorkEntries.reduce<Record<string, number>>(
      (counts, entry) => ({
        ...counts,
        [entry.source]: (counts[entry.source] ?? 0) + 1,
      }),
      {},
    );
    const supportingLinkCount = visibleProjects.reduce(
      (count, project) =>
        count + safeUrls(project.evidenceBindings?.customUrls).length,
      0,
    );

    const trustGraphCounts = {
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
      creditedByOrganization: organizationCredits.length,
      creditedByPerson: personCredits.length,
      creditedOnOthersProjects: partyCredits.length,
      visibleEvidenceLinks:
        supportingLinkCount +
        visibleProjects.filter((project) => project.projectUrl).length,
    };
    // The hidden-Project count appears only when the read projection revealed
    // it to this reader (owner preview or a valid share token).
    const trustGraph =
      hiddenProjectCount === undefined
        ? trustGraphCounts
        : { ...trustGraphCounts, hiddenProjectCount };

    const credential = {
      "@context": "https://schema.org",
      "@type": "ProfilePage",
      schemaVersion: SCHEMA_VERSION,
      shownSkills: projection.shownSkills ?? [],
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
        seekingTypes: agentIdentity.seekingTypes,
        socialLinks: publicSocialLinks(builder.socialLinks),
        metric: agentIdentity.metric,
        lastActiveAt: toIso(builder.lastActiveAt),
        createdAt: agentIdentity.createdAt,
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
      trustGraph,
      interfaces: {
        publicJson: {
          url: jsonUrl,
          description: "Public or token-visible builder record.",
        },
        builderMcp: {
          transport: "stdio",
          package: "buffalo-projects-mcp",
          requiresBuilderToken: true,
          purpose:
            "Builder-authorized agents can scan projects and write work.",
        },
        llms: `${siteUrl}/llms.txt`,
        developerDocs: `${siteUrl}/developers`,
      },

      handle: builder.handle,
      track: builder.track,
      tags: builder.tags,
      seekingTypes: agentIdentity.seekingTypes,
      socialLinks: publicSocialLinks(builder.socialLinks),
      ...(agentIdentity.metric ? { metric: agentIdentity.metric } : undefined),
      lastActiveAt: toIso(builder.lastActiveAt),
      createdAt: agentIdentity.createdAt,

      github: visibleGithubStats
        ? {
            username: builder.githubUsername,
            ...toPublicClientGitHubStats(visibleGithubStats),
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

      organizationCredits: organizationCreditPackets(
        organizationCredits,
        siteUrl,
        projection.profileToken,
      ),
      personCredits: personCreditPackets(
        personCredits,
        siteUrl,
        projection.profileToken,
      ),
      creditsOnOthersProjects: partyCreditPackets(partyCredits, siteUrl),

      linkedin: builder.linkedinProfile
        ? {
            profileUrl: builder.linkedinProfile.profileUrl,
          }
        : null,

      projects: projectPackets.map((p) => ({
        id: p.id,
        slug: p.slug,
        title: p.title,
        description: p.description,
        pageUrl: p.pageUrl,
        visibility: p.visibility,
        stage: p.stage,
        stageQuiet: p.stageQuiet,
        category: p.category,
        primarySkills: p.primarySkills,
        asks: p.asks,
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
        "Cache-Control":
          projection.cacheScope === "public" &&
          !request.headers.has("Authorization")
            ? PUBLIC_CACHE_CONTROL
            : PRIVATE_CACHE_CONTROL,
      },
    });
  };
}

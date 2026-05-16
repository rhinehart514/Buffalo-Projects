import { NextResponse } from "next/server";

import { filterGithubStatsToVisibleProjects } from "@/lib/publicGithubStats";
import {
  getBuilderByHandle,
  getBuilderProjects,
  getVouchesForBuilder,
} from "@/services/acceleratorService";
import { getWorkEntries } from "@/services/workEntryService";
import { getSiteUrl } from "@/utils/env";

interface RouteParams {
  params: Promise<{ handle: string }>;
}

function isProjectVisible(
  project: Awaited<ReturnType<typeof getBuilderProjects>>[number],
  token?: string,
) {
  if (project.privacy === "public") {
    return true;
  }
  return Boolean(token && project.shareToken === token);
}

function hasVisibleProjectScope(
  projectId: string | undefined,
  visibleProjectIds: Set<string>,
) {
  return !projectId || visibleProjectIds.has(projectId);
}

export async function GET(request: Request, { params }: RouteParams) {
  const { handle } = await params;
  const url = new URL(request.url);
  const token = url.searchParams.get("token") ?? undefined;

  const builder = await getBuilderByHandle(handle, { shareToken: token });

  if (!builder) {
    return NextResponse.json({ error: "Builder not found" }, { status: 404 });
  }

  // Parallel fetch — same data the HTML page loads
  const [projects, vouches, workEntries] = await Promise.all([
    getBuilderProjects(builder.uid),
    getVouchesForBuilder(builder.uid),
    getWorkEntries(builder.uid, { publicOnly: true, limit: 50 }),
  ]);

  const visibleProjects = projects.filter((p) => isProjectVisible(p, token));
  const visibleProjectIds = new Set(
    visibleProjects.map((project) => project.id),
  );
  const visibleVouches = vouches.filter((vouch) =>
    hasVisibleProjectScope(vouch.projectId, visibleProjectIds),
  );
  const visibleWorkEntries = workEntries.filter((entry) =>
    hasVisibleProjectScope(entry.projectId, visibleProjectIds),
  );
  const visibleGithubStats = filterGithubStatsToVisibleProjects(
    builder.githubStats,
    visibleProjects,
  );

  const siteUrl = getSiteUrl();

  const credential = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    url: `${siteUrl}/b/${handle}`,
    mainEntity: {
      "@type": "Person",
      "@id": `${siteUrl}/b/${handle}`,
      name: builder.name,
      url: `${siteUrl}/b/${handle}`,
      ...(builder.oneLiner && { jobTitle: builder.oneLiner }),
      ...(builder.bio && { description: builder.bio }),
      ...(builder.avatarUrl && { image: builder.avatarUrl }),
    },

    // ── Identity ──────────────────────────────────────────────────
    handle: builder.handle,
    track: builder.track,
    tags: builder.tags,
    seekingTypes: builder.seekingTypes ?? [],
    socialLinks: builder.socialLinks ?? {},
    ...(builder.metricLabel && {
      metric: { label: builder.metricLabel, value: builder.metricValue },
    }),
    lastActiveAt: builder.lastActiveAt,
    createdAt: builder.createdAt,

    // ── Verification signals ──────────────────────────────────────
    github: visibleGithubStats
      ? {
          username: builder.githubUsername,
          commitActivity: visibleGithubStats.commitActivity,
          languages: visibleGithubStats.languages,
          totalStars: visibleGithubStats.totalStars,
          totalForks: visibleGithubStats.totalForks,
          repoCount: visibleGithubStats.repoCount,
          topRepos: visibleGithubStats.topRepos,
          recentCommits: visibleGithubStats.recentCommits,
          releases: visibleGithubStats.releases,
          syncedAt: visibleGithubStats.syncedAt,
        }
      : null,

    vouches: visibleVouches
      .filter((v) => v.completedAt)
      .map((v) => ({
        authorName: v.authorName,
        authorRole: v.authorRole,
        text: v.text,
        completedAt: v.completedAt,
      })),

    vouchCount: visibleVouches.filter((v) => v.completedAt).length,

    // ── LinkedIn ──────────────────────────────────────────────────
    linkedin: builder.linkedinProfile
      ? {
          profileUrl: builder.linkedinProfile.profileUrl,
          ...(builder.linkedinProfile.importedData && {
            headline: builder.linkedinProfile.importedData.headline ?? null,
            positions: builder.linkedinProfile.importedData.positions,
            skills: builder.linkedinProfile.importedData.skills,
            education: builder.linkedinProfile.importedData.education,
          }),
        }
      : null,

    // ── Google Business Profile ───────────────────────────────────
    gbp: builder.gbpStats
      ? {
          businessName: builder.gbpStats.businessName,
          businessCategory: builder.gbpStats.businessCategory,
          averageRating: builder.gbpStats.averageRating,
          totalReviews: builder.gbpStats.totalReviews,
        }
      : null,

    // ── Projects ──────────────────────────────────────────────────
    projects: visibleProjects.map((p) => ({
      title: p.title,
      description: p.description,
      projectUrl: p.projectUrl ?? null,
      githubRepoUrl: p.githubRepoUrl ?? null,
      projectUrlStatus: p.projectUrlStatus ?? "unknown",
      metricLabel: p.metricLabel ?? null,
      metricValue: p.metricValue ?? null,
      lastActiveAt: p.lastActiveAt,
    })),

    // ── Work log (recent public entries) ──────────────────────────
    workLog: visibleWorkEntries.map((w) => ({
      source: w.source,
      occurredAt: w.occurredAt,
      ...(w.githubData && {
        github: {
          repoName: w.githubData.repoName,
          message: w.githubData.message ?? null,
          releaseTag: w.githubData.releaseTag ?? null,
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

import { resolveBuilderPrivacy } from "@/domain/builderPrivacy";
import { publicProfilesOpen } from "@/domain/publicProfiles";
import { rateLimitResponse } from "@/lib/http/limiterVerdict";
import { enforceApiRateLimit } from "@/lib/http/requestRateLimit";
import { jsonResponse } from "@/lib/http/response";
import { filterGithubStatsToVisibleProjects } from "@/lib/publicGithubStats";
import {
  getBuilderProjects,
  isProjectVisibleOnBuilderPage,
} from "@/projects/repository";
import { isProjectPubliclyVisible } from "@/projects/visibility";
import {
  getBuilderByHandle,
  getProjectOwnerCredits,
} from "@/services/domainService";

interface Params {
  params: Promise<{ handle: string }>;
}

function isProjectVisible(
  project: Awaited<ReturnType<typeof getBuilderProjects>>[number],
  token?: string,
) {
  return isProjectPubliclyVisible(project, token);
}

export async function GET(request: Request, { params }: Params) {
  const rateLimit = await enforceApiRateLimit(request);
  const rejected = rateLimitResponse(rateLimit);
  if (rejected) {
    return rejected;
  }

  const { handle } = await params;
  const url = new URL(request.url);
  const shareToken = url.searchParams.get("token") ?? undefined;

  if (!publicProfilesOpen()) {
    return jsonResponse({ error: "Builder not found" }, { status: 404 });
  }
  const builder = await getBuilderByHandle(handle, { shareToken });
  if (!builder) {
    return jsonResponse({ error: "Builder not found" }, { status: 404 });
  }

  const privacy = resolveBuilderPrivacy(
    builder.privacy,
    (builder as unknown as { profilePublic?: boolean }).profilePublic,
  );
  if (privacy === "private") {
    return jsonResponse({ error: "Builder not found" }, { status: 404 });
  }

  if (privacy === "link" && !shareToken) {
    return jsonResponse({ error: "Builder not found" }, { status: 404 });
  }

  const projects = await getBuilderProjects(builder.uid);
  const publicProjects = projects.filter(
    (p) =>
      isProjectVisible(p, shareToken) &&
      isProjectVisibleOnBuilderPage(p, builder.uid),
  );
  const publicGithubStats = filterGithubStatsToVisibleProjects(
    builder.githubStats,
    publicProjects,
  );

  // Co-owner credit for shared projects only (rare) — no reads for solo work.
  const ownerCreditsById = new Map<
    string,
    Awaited<ReturnType<typeof getProjectOwnerCredits>>
  >();
  await Promise.all(
    publicProjects
      .filter((p) => (p.coOwnerIds?.length ?? 0) > 0)
      .map(async (p) => {
        ownerCreditsById.set(
          p.id,
          await getProjectOwnerCredits(p, { pageOwnerUid: builder.uid }),
        );
      }),
  );

  const publicBuilder = {
    handle: builder.handle,
    name: builder.name,
    oneLiner: builder.oneLiner ?? null,
    bio: builder.bio ?? null,
    avatarUrl: builder.avatarUrl ?? null,
    track: builder.track,
    tags: builder.tags,
    socialLinks: builder.socialLinks ?? null,
    mode: builder.mode,
    school: builder.schoolName ?? null,
    schoolSlug: builder.school ?? null,
    gradYear: builder.gradYear ?? null,
    targetRoles: builder.targetRoles ?? [],
    aiTools: builder.aiTools ?? [],
    availability: builder.availability ?? null,
    githubUsername: builder.githubUsername ?? null,
    githubStats: publicGithubStats,
    projectUrl: builder.projectUrl ?? null,
    projectUrlStatus: builder.projectUrlStatus ?? null,
    metricLabel: builder.metricLabel ?? null,
    metricValue: builder.metricValue ?? null,
    evidenceTrack: builder.evidenceTrack ?? null,
    openTo: builder.openTo ?? [],
  };

  return jsonResponse({
    builder: publicBuilder,
    projects: publicProjects.map((p) => {
      const credits = ownerCreditsById.get(p.id);
      return {
        id: p.id,
        title: p.title,
        description: p.description,
        projectUrl: p.projectUrl ?? null,
        githubRepoUrl: p.githubRepoUrl ?? null,
        coverImageUrl: p.coverImageUrl ?? null,
        metricLabel: p.metricLabel ?? null,
        metricValue: p.metricValue ?? null,
        // Other equal owners of this shared project (empty for solo work).
        coOwners:
          credits && credits.length > 1
            ? credits
                .filter((c) => !c.isStorageOwner)
                .map((c) => ({
                  handle: c.handle,
                  name: c.name,
                  contribution: c.contribution ?? null,
                }))
            : [],
      };
    }),
  });
}
